#!/usr/bin/env ts-node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const puppeteer = require("puppeteer");
const typeorm_1 = require("typeorm");
const inec_polling_unit_entity_1 = require("../src/entities/inec-polling-unit.entity");
class ParallelCoordinateFetcher {
    constructor(workerCount = 5) {
        this.browsers = [];
        this.connection = null;
        this.repo = null;
        this.baseUrl = 'https://cvr.inecnigeria.org/pu';
        this.queue = [];
        this.activeWorkers = 0;
        this.workerCount = workerCount;
        this.stats = {
            total_pus: 0,
            pus_processed: 0,
            coords_found: 0,
            coords_failed: 0,
            started_at: new Date().toISOString(),
            workers: workerCount,
        };
    }
    async init() {
        console.log(`🚀 Initializing ${this.workerCount} parallel workers...`);
        this.connection = await (0, typeorm_1.createConnection)({
            type: 'postgres',
            url: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/elex',
            entities: [inec_polling_unit_entity_1.InecPollingUnit],
            synchronize: false,
        });
        this.repo = this.connection.getRepository(inec_polling_unit_entity_1.InecPollingUnit);
        for (let i = 0; i < this.workerCount; i++) {
            const browser = await puppeteer.launch({
                headless: true,
                args: ['--no-sandbox', '--disable-setuid-sandbox'],
                protocolTimeout: 120000,
            });
            this.browsers.push(browser);
        }
        console.log(`✅ ${this.workerCount} workers initialized`);
    }
    async close() {
        for (const browser of this.browsers) {
            await browser.close();
        }
        if (this.connection)
            await this.connection.close();
        this.stats.completed_at = new Date().toISOString();
        console.log('\n📊 Final Statistics:');
        console.log(JSON.stringify(this.stats, null, 2));
        const duration = new Date(this.stats.completed_at).getTime() - new Date(this.stats.started_at).getTime();
        const hours = duration / (1000 * 60 * 60);
        const rate = this.stats.coords_found / hours;
        console.log(`\n⚡ Rate: ${rate.toFixed(0)} coords/hour`);
        console.log(`📈 Estimated time for 170K: ${(170000 / rate).toFixed(1)} hours`);
    }
    async worker(workerId, browser) {
        const page = await browser.newPage();
        await page.setViewport({ width: 1280, height: 800 });
        await page.setDefaultTimeout(30000);
        let currentState;
        let currentLga;
        let formLoaded = false;
        while (this.queue.length > 0 || this.activeWorkers > 0) {
            const pu = this.queue.shift();
            if (!pu) {
                await this.sleep(100);
                continue;
            }
            this.activeWorkers++;
            try {
                if (!formLoaded) {
                    await page.goto(this.baseUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
                    await this.sleep(1500);
                    formLoaded = true;
                }
                const needsReload = currentState !== pu.stateCode || currentLga !== pu.lgaCode;
                if (needsReload) {
                    if (currentState || currentLga) {
                        await page.goto(this.baseUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
                        await this.sleep(1500);
                    }
                    await page.select('select#SearchStateId', pu.stateCode);
                    await this.sleep(1200);
                    await page.select('select#SearchLocalGovernmentId', pu.lgaCode || '');
                    await this.sleep(1200);
                    currentState = pu.stateCode;
                    currentLga = pu.lgaCode || undefined;
                }
                const raOptions = await page.evaluate(() => {
                    const select = document.querySelector('select#SearchRegistrationAreaId');
                    return Array.from(select.options)
                        .map(opt => { var _a; return ({ value: opt.value, text: ((_a = opt.textContent) === null || _a === void 0 ? void 0 : _a.trim()) || '' }); })
                        .filter(o => o.value !== '');
                });
                const matchingRA = raOptions.find(ra => pu.registrationArea.includes(ra.text) || ra.text.includes(pu.registrationArea));
                if (!matchingRA) {
                    console.log(`   [W${workerId}] ⚠️  ${pu.puName} → RA not found`);
                    this.stats.coords_failed++;
                    this.stats.pus_processed++;
                    this.activeWorkers--;
                    continue;
                }
                await page.select('select#SearchRegistrationAreaId', matchingRA.value);
                await this.sleep(1200);
                const puOptions = await page.evaluate(() => {
                    const select = document.querySelector('select#SearchPollingUnitId');
                    return Array.from(select.options)
                        .map(opt => { var _a; return ({ value: opt.value, text: ((_a = opt.textContent) === null || _a === void 0 ? void 0 : _a.trim()) || '' }); })
                        .filter(o => o.value !== '' && o.value !== '--SELECT--');
                });
                const matchingPU = puOptions.find(opt => opt.value === pu.inecCode);
                if (!matchingPU) {
                    console.log(`   [W${workerId}] ⚠️  ${pu.puName} → PU not in dropdown`);
                    this.stats.coords_failed++;
                    this.stats.pus_processed++;
                    this.activeWorkers--;
                    continue;
                }
                await page.select('select#SearchPollingUnitId', matchingPU.value);
                await this.sleep(1000);
                await Promise.all([
                    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => { }),
                    page.click('input[type="submit"][value="GET DIRECTIONS"]'),
                ]);
                await this.sleep(1500);
                const data = await page.evaluate(() => {
                    const bodyText = document.body.innerText;
                    const latMatch = bodyText.match(/latitude[:\s]+(-?\d+\.?\d*)/i) ||
                        bodyText.match(/lat[:\s]+(-?\d+\.?\d*)/i);
                    const lonMatch = bodyText.match(/longitude[:\s]+(-?\d+\.?\d*)/i) ||
                        bodyText.match(/lon[g]?[:\s]+(-?\d+\.?\d*)/i);
                    const mapIframe = document.querySelector('iframe[src*="google.com/maps"]');
                    let mapLat, mapLon;
                    if (mapIframe) {
                        const src = mapIframe.getAttribute('src');
                        const coordMatch = src === null || src === void 0 ? void 0 : src.match(/q=(-?\d+\.?\d*),(-?\d+\.?\d*)/);
                        if (coordMatch) {
                            mapLat = coordMatch[1];
                            mapLon = coordMatch[2];
                        }
                    }
                    return {
                        latitude: (latMatch === null || latMatch === void 0 ? void 0 : latMatch[1]) || mapLat,
                        longitude: (lonMatch === null || lonMatch === void 0 ? void 0 : lonMatch[1]) || mapLon,
                    };
                });
                if (data.latitude && data.longitude) {
                    const lat = parseFloat(data.latitude);
                    const lon = parseFloat(data.longitude);
                    if (isFinite(lat) && isFinite(lon)) {
                        await this.repo.update(pu.id, {
                            latitude: lat,
                            longitude: lon,
                            verified: true,
                        });
                        this.stats.coords_found++;
                        console.log(`   [W${workerId}] ✅ ${pu.puName.substring(0, 40)} → (${lat.toFixed(6)}, ${lon.toFixed(6)})`);
                    }
                    else {
                        this.stats.coords_failed++;
                    }
                }
                else {
                    console.log(`   [W${workerId}] ⚠️  ${pu.puName} → No coords`);
                    this.stats.coords_failed++;
                }
            }
            catch (error) {
                console.error(`   [W${workerId}] ❌ ${pu.puName} → ${error.message}`);
                this.stats.coords_failed++;
                formLoaded = false;
            }
            this.stats.pus_processed++;
            this.activeWorkers--;
            if (this.stats.pus_processed % 50 === 0) {
                const percentage = ((this.stats.pus_processed / this.stats.total_pus) * 100).toFixed(1);
                const rate = this.stats.coords_found / ((Date.now() - new Date(this.stats.started_at).getTime()) / (1000 * 60 * 60));
                console.log(`\n📊 Progress: ${this.stats.pus_processed}/${this.stats.total_pus} (${percentage}%) - ${this.stats.coords_found} found - ${rate.toFixed(0)} coords/hr\n`);
            }
            await this.sleep(200);
        }
        await page.close();
    }
    async fetchAll(options = {}) {
        try {
            const query = this.repo.createQueryBuilder('pu')
                .where('pu.latitude IS NULL')
                .andWhere('pu.inecCode != :placeholder', { placeholder: '--SELECT--' })
                .orderBy('pu.stateCode', 'ASC')
                .addOrderBy('pu.lgaCode', 'ASC')
                .addOrderBy('pu.registrationArea', 'ASC');
            if (options.stateFilter) {
                query.andWhere('pu.state LIKE :state', { state: `%${options.stateFilter}%` });
            }
            if (options.lgaFilter) {
                query.andWhere('pu.lga LIKE :lga', { lga: `%${options.lgaFilter}%` });
            }
            if (options.limit) {
                query.limit(options.limit);
            }
            this.queue = await query.getMany();
            this.stats.total_pus = this.queue.length;
            console.log(`\n📍 Found ${this.queue.length} polling units without coordinates`);
            console.log(`🔄 Starting ${this.workerCount} parallel workers...\n`);
            const workers = this.browsers.map((browser, i) => this.worker(i + 1, browser));
            await Promise.all(workers);
            console.log('\n✅ Coordinate fetching complete!');
        }
        catch (error) {
            console.error('❌ Fatal error:', error);
            throw error;
        }
    }
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}
async function main() {
    const args = process.argv.slice(2);
    const options = {
        workers: 5,
    };
    for (const arg of args) {
        if (arg.startsWith('--state=')) {
            options.stateFilter = arg.split('=')[1];
        }
        else if (arg.startsWith('--lga=')) {
            options.lgaFilter = arg.split('=')[1];
        }
        else if (arg.startsWith('--limit=')) {
            options.limit = parseInt(arg.split('=')[1]);
        }
        else if (arg.startsWith('--workers=')) {
            options.workers = parseInt(arg.split('=')[1]);
        }
        else if (arg === '--all') {
        }
    }
    const fetcher = new ParallelCoordinateFetcher(options.workers);
    try {
        await fetcher.init();
        await fetcher.fetchAll(options);
    }
    catch (error) {
        console.error('❌ Fatal error:', error);
    }
    finally {
        await fetcher.close();
    }
}
main();
