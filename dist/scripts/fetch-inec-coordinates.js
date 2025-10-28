#!/usr/bin/env ts-node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const puppeteer = require("puppeteer");
const typeorm_1 = require("typeorm");
const inec_polling_unit_entity_1 = require("../src/entities/inec-polling-unit.entity");
class CoordinateFetcher {
    constructor() {
        this.browser = null;
        this.page = null;
        this.connection = null;
        this.repo = null;
        this.baseUrl = 'https://cvr.inecnigeria.org/pu';
        this.stats = {
            total_pus: 0,
            pus_processed: 0,
            coords_found: 0,
            coords_failed: 0,
            started_at: new Date().toISOString(),
        };
    }
    async init() {
        console.log('🚀 Initializing Coordinate Fetcher...');
        this.browser = await puppeteer.launch({
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox'],
            protocolTimeout: 120000,
        });
        this.page = await this.browser.newPage();
        await this.page.setViewport({ width: 1280, height: 800 });
        await this.page.setDefaultTimeout(60000);
        this.connection = await (0, typeorm_1.createConnection)({
            type: 'postgres',
            url: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/elex',
            entities: [inec_polling_unit_entity_1.InecPollingUnit],
            synchronize: false,
        });
        this.repo = this.connection.getRepository(inec_polling_unit_entity_1.InecPollingUnit);
        console.log('✅ Browser and database initialized');
    }
    async close() {
        if (this.page)
            await this.page.close();
        if (this.browser)
            await this.browser.close();
        if (this.connection)
            await this.connection.close();
        this.stats.completed_at = new Date().toISOString();
        console.log('\n📊 Final Statistics:');
        console.log(JSON.stringify(this.stats, null, 2));
    }
    async loadForm() {
        if (!this.page)
            throw new Error('Page not initialized');
        console.log('📄 Loading INEC form...');
        await this.page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
        await this.sleep(2000);
    }
    async fetchCoordinates(pu, currentState, currentLga) {
        if (!this.page)
            throw new Error('Page not initialized');
        try {
            const needsReload = currentState !== pu.stateCode || currentLga !== pu.lgaCode;
            if (needsReload) {
                await this.loadForm();
                await this.page.select('select#SearchStateId', pu.stateCode);
                await this.sleep(1500);
                await this.page.select('select#SearchLocalGovernmentId', pu.lgaCode || '');
                await this.sleep(1500);
            }
            const raOptions = await this.page.evaluate(() => {
                const select = document.querySelector('select#SearchRegistrationAreaId');
                return Array.from(select.options)
                    .map(opt => { var _a; return ({ value: opt.value, text: ((_a = opt.textContent) === null || _a === void 0 ? void 0 : _a.trim()) || '' }); })
                    .filter(o => o.value !== '');
            });
            const matchingRA = raOptions.find(ra => pu.registrationArea.includes(ra.text) || ra.text.includes(pu.registrationArea));
            if (!matchingRA) {
                console.log(`   ⚠️  ${pu.puName} → RA not found`);
                return false;
            }
            await this.page.select('select#SearchRegistrationAreaId', matchingRA.value);
            await this.sleep(1500);
            const puOptions = await this.page.evaluate(() => {
                const select = document.querySelector('select#SearchPollingUnitId');
                return Array.from(select.options)
                    .map(opt => { var _a; return ({ value: opt.value, text: ((_a = opt.textContent) === null || _a === void 0 ? void 0 : _a.trim()) || '' }); })
                    .filter(o => o.value !== '' && o.value !== '--SELECT--');
            });
            const matchingPU = puOptions.find(opt => opt.value === pu.inecCode);
            if (!matchingPU) {
                console.log(`   ⚠️  ${pu.puName} → PU code not found in dropdown`);
                return false;
            }
            await this.page.select('select#SearchPollingUnitId', matchingPU.value);
            await this.sleep(1500);
            await Promise.all([
                this.page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 30000 }),
                this.page.click('input[type="submit"][value="GET DIRECTIONS"]'),
            ]);
            await this.sleep(2000);
            const data = await this.page.evaluate(() => {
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
                const scripts = Array.from(document.querySelectorAll('script'));
                let scriptLat, scriptLon;
                for (const script of scripts) {
                    const content = script.textContent || '';
                    const latMatch = content.match(/latitude[:\s]*['"]*(-?\d+\.?\d*)/i);
                    const lonMatch = content.match(/longitude[:\s]*['"]*(-?\d+\.?\d*)/i);
                    if (latMatch)
                        scriptLat = latMatch[1];
                    if (lonMatch)
                        scriptLon = lonMatch[1];
                }
                return {
                    latitude: (latMatch === null || latMatch === void 0 ? void 0 : latMatch[1]) || mapLat || scriptLat,
                    longitude: (lonMatch === null || lonMatch === void 0 ? void 0 : lonMatch[1]) || mapLon || scriptLon,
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
                    console.log(`   ✅ ${pu.puName} → (${lat}, ${lon})`);
                    return true;
                }
            }
            console.log(`   ⚠️  ${pu.puName} → No coordinates found`);
            this.stats.coords_failed++;
            return false;
        }
        catch (error) {
            console.error(`   ❌ ${pu.puName} → ${error.message}`);
            this.stats.coords_failed++;
            return false;
        }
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
            const pus = await query.getMany();
            this.stats.total_pus = pus.length;
            console.log(`\n📍 Found ${pus.length} polling units without coordinates\n`);
            let currentState;
            let currentLga;
            for (const pu of pus) {
                await this.fetchCoordinates(pu, currentState, currentLga);
                currentState = pu.stateCode;
                currentLga = pu.lgaCode || undefined;
                this.stats.pus_processed++;
                if (this.stats.pus_processed % 10 === 0) {
                    const percentage = ((this.stats.pus_processed / this.stats.total_pus) * 100).toFixed(1);
                    console.log(`\n📊 Progress: ${this.stats.pus_processed}/${this.stats.total_pus} (${percentage}%) - ${this.stats.coords_found} coordinates found\n`);
                }
                await this.sleep(300);
            }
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
    const options = {};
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
        else if (arg === '--all') {
        }
    }
    const fetcher = new CoordinateFetcher();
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
