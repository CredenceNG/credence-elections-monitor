#!/usr/bin/env ts-node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.INECBatchScraper = void 0;
const puppeteer = require("puppeteer");
const fs = require("fs");
const path = require("path");
const typeorm_1 = require("typeorm");
const inec_polling_unit_entity_1 = require("../src/entities/inec-polling-unit.entity");
const polling_unit_entity_1 = require("../src/entities/polling-unit.entity");
const state_entity_1 = require("../src/entities/state.entity");
const lga_entity_1 = require("../src/entities/lga.entity");
class INECBatchScraper {
    constructor() {
        this.browser = null;
        this.connection = null;
        this.baseUrl = 'https://cvr.inecnigeria.org/pu';
        this.results = [];
        this.stats = {
            total: 0,
            success: 0,
            failed: 0,
            withCoords: 0,
            saved: 0,
        };
    }
    async init() {
        console.log('🚀 Initializing...');
        this.browser = await puppeteer.launch({
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox'],
        });
        console.log('✅ Browser ready');
        this.connection = await (0, typeorm_1.createConnection)({
            type: 'postgres',
            url: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/elex',
            entities: [inec_polling_unit_entity_1.InecPollingUnit, polling_unit_entity_1.PollingUnit, state_entity_1.State, lga_entity_1.Lga],
            synchronize: false,
            logging: false,
        });
        console.log('✅ Database connected\n');
    }
    async close() {
        if (this.browser) {
            await this.browser.close();
        }
        if (this.connection) {
            await this.connection.close();
        }
    }
    async getPollingUnitsToScrape(state, lga, limit = 50) {
        const repo = this.connection.getRepository(polling_unit_entity_1.PollingUnit);
        let query = repo.createQueryBuilder('pu')
            .select('pu.code')
            .leftJoin('pu.lga', 'l')
            .leftJoin('l.state', 's')
            .where('(pu.geom IS NULL OR ST_X(pu.geom::geometry) < 2 OR ST_X(pu.geom::geometry) > 15)');
        if (state) {
            query = query.andWhere('UPPER(s.name) = UPPER(:state)', { state });
        }
        if (lga) {
            query = query.andWhere('UPPER(l.name) = UPPER(:lga)', { lga });
        }
        query = query.limit(limit);
        const units = await query.getMany();
        return units.map(u => u.code);
    }
    async scrapePU(code) {
        const page = await this.browser.newPage();
        try {
            console.log(`📍 ${code}`);
            const parts = code.split('-');
            if (parts.length < 5) {
                throw new Error('Invalid code format');
            }
            const state = parts[1];
            const lga = parts[2];
            const ward = parts[3];
            await page.goto(this.baseUrl, { waitUntil: 'networkidle2', timeout: 30000 });
            await new Promise(r => setTimeout(r, 1500));
            const stateOpts = await page.$$eval('select#SearchStateId option', (opts, s) => opts.map(o => { var _a; return ({ value: o.getAttribute('value'), text: (_a = o.textContent) === null || _a === void 0 ? void 0 : _a.trim() }); })
                .filter(o => { var _a; return (_a = o.text) === null || _a === void 0 ? void 0 : _a.includes(s); }), state);
            if (stateOpts.length === 0)
                throw new Error(`State not found: ${state}`);
            await page.select('select#SearchStateId', stateOpts[0].value);
            await new Promise(r => setTimeout(r, 2000));
            const lgaOpts = await page.$$eval('select#SearchLocalGovernmentId option', (opts, l) => opts.map(o => { var _a; return ({ value: o.getAttribute('value'), text: (_a = o.textContent) === null || _a === void 0 ? void 0 : _a.trim() }); })
                .filter(o => { var _a; return (_a = o.text) === null || _a === void 0 ? void 0 : _a.toUpperCase().includes(l); }), lga);
            if (lgaOpts.length === 0)
                throw new Error(`LGA not found: ${lga}`);
            await page.select('select#SearchLocalGovernmentId', lgaOpts[0].value);
            await new Promise(r => setTimeout(r, 2000));
            const raOpts = await page.$$eval('select#SearchRegistrationAreaId option', opts => opts.map(o => { var _a; return ({ value: o.getAttribute('value'), text: (_a = o.textContent) === null || _a === void 0 ? void 0 : _a.trim() }); }));
            if (raOpts.length <= 1)
                throw new Error('No registration areas');
            const matchingRA = raOpts.find(o => { var _a; return (_a = o.text) === null || _a === void 0 ? void 0 : _a.toUpperCase().includes(ward); }) || raOpts[1];
            await page.select('select#SearchRegistrationAreaId', matchingRA.value);
            await new Promise(r => setTimeout(r, 2000));
            const puOpts = await page.$$eval('select#SearchPollingUnitId option', opts => opts.slice(1).map(o => {
                var _a;
                return ({
                    value: o.getAttribute('value'),
                    text: (_a = o.textContent) === null || _a === void 0 ? void 0 : _a.trim()
                });
            }));
            if (puOpts.length === 0)
                throw new Error('No polling units found');
            let matchingPU = puOpts.find(o => { var _a; return (_a = o.text) === null || _a === void 0 ? void 0 : _a.includes(code); });
            if (!matchingPU) {
                const codeNum = parts[parts.length - 1];
                matchingPU = puOpts.find(o => { var _a; return (_a = o.text) === null || _a === void 0 ? void 0 : _a.includes(codeNum); });
            }
            if (!matchingPU) {
                console.log(`  ⚠️  Available options: ${puOpts.slice(0, 3).map(o => o.text).join(', ')}...`);
                throw new Error('Polling unit not found in dropdown');
            }
            await page.select('select#SearchPollingUnitId', matchingPU.value);
            await new Promise(r => setTimeout(r, 3000));
            const data = await page.evaluate(() => {
                const text = document.body.innerText;
                const latMatch = text.match(/latitude[:\s]+(-?\d+\.?\d*)/i);
                const lonMatch = text.match(/longitude[:\s]+(-?\d+\.?\d*)/i);
                return {
                    latitude: latMatch ? latMatch[1] : null,
                    longitude: lonMatch ? lonMatch[1] : null,
                    pageText: text,
                };
            });
            const result = {
                code,
                name: matchingPU.text,
                state,
                stateCode: stateOpts[0].value,
                lga,
                lgaCode: lgaOpts[0].value,
                registrationArea: matchingRA.text,
                ward,
                latitude: data.latitude ? parseFloat(data.latitude) : null,
                longitude: data.longitude ? parseFloat(data.longitude) : null,
                address: null,
                success: true,
            };
            if (result.latitude && result.longitude) {
                console.log(`  ✅ ${result.latitude}, ${result.longitude}`);
                this.stats.withCoords++;
            }
            else {
                console.log(`  ⚠️  No coordinates`);
            }
            this.stats.success++;
            this.results.push(result);
            return result;
        }
        catch (error) {
            console.log(`  ❌ ${error.message}`);
            this.stats.failed++;
            const failed = {
                code,
                name: '',
                state: '',
                stateCode: '',
                lga: '',
                lgaCode: '',
                registrationArea: '',
                ward: '',
                latitude: null,
                longitude: null,
                address: null,
                success: false,
                error: error.message,
            };
            this.results.push(failed);
            return failed;
        }
        finally {
            await page.close();
        }
    }
    async saveToDatabase() {
        console.log('\n💾 Saving to database...');
        const repo = this.connection.getRepository(inec_polling_unit_entity_1.InecPollingUnit);
        for (const result of this.results) {
            if (!result.success)
                continue;
            try {
                let inecPU = await repo.findOne({ where: { inecCode: result.code } });
                if (!inecPU) {
                    inecPU = new inec_polling_unit_entity_1.InecPollingUnit();
                    inecPU.inecCode = result.code;
                }
                inecPU.puName = result.name;
                inecPU.state = result.state;
                inecPU.stateCode = result.stateCode;
                inecPU.lga = result.lga;
                inecPU.lgaCode = result.lgaCode;
                inecPU.registrationArea = result.registrationArea;
                inecPU.ward = result.ward;
                inecPU.latitude = result.latitude;
                inecPU.longitude = result.longitude;
                inecPU.scrapedAt = new Date();
                inecPU.dataSource = 'INEC_CVR';
                if (result.latitude && result.longitude) {
                    inecPU.geom = `SRID=4326;POINT(${result.longitude} ${result.latitude})`;
                }
                await repo.save(inecPU);
                this.stats.saved++;
                console.log(`  ✓ ${result.code}`);
            }
            catch (error) {
                console.error(`  ✗ ${result.code}: ${error.message}`);
            }
        }
    }
    async run(codes, delayMs = 3000) {
        this.stats.total = codes.length;
        console.log(`🔄 Scraping ${codes.length} polling units\n`);
        for (let i = 0; i < codes.length; i++) {
            console.log(`[${i + 1}/${codes.length}]`);
            await this.scrapePU(codes[i]);
            if (i < codes.length - 1) {
                await new Promise(r => setTimeout(r, delayMs));
            }
        }
        await this.saveToDatabase();
        console.log('\n' + '='.repeat(50));
        console.log('📊 Summary:');
        console.log(`   Total: ${this.stats.total}`);
        console.log(`   Success: ${this.stats.success}`);
        console.log(`   Failed: ${this.stats.failed}`);
        console.log(`   With coordinates: ${this.stats.withCoords}`);
        console.log(`   Saved to DB: ${this.stats.saved}`);
        console.log('='.repeat(50));
    }
}
exports.INECBatchScraper = INECBatchScraper;
async function main() {
    const args = process.argv.slice(2);
    const params = {};
    args.forEach(arg => {
        const [key, value] = arg.split('=');
        params[key.replace('--', '')] = value;
    });
    const scraper = new INECBatchScraper();
    try {
        await scraper.init();
        let codes = [];
        if (params['codes']) {
            const file = path.join(process.cwd(), params['codes']);
            const content = fs.readFileSync(file, 'utf-8');
            codes = content.split('\n').map(l => l.trim()).filter(Boolean);
        }
        else if (params['state'] || params['lga']) {
            codes = await scraper.getPollingUnitsToScrape(params['state'], params['lga'], parseInt(params['limit'] || '50'));
            console.log(`📋 Found ${codes.length} polling units to scrape\n`);
        }
        else {
            console.log(`
INEC Batch Scraper

Usage:
  npm run scrape:inec:batch -- --state=BAUCHI --lga=GAMAWA --limit=20
  npm run scrape:inec:batch -- --codes=codes.txt --delay=2000

Options:
  --state      State name
  --lga        LGA name
  --limit      Max units to scrape (default: 50)
  --codes      File with polling unit codes (one per line)
  --delay      Delay between requests in ms (default: 3000)
      `);
            process.exit(1);
        }
        if (codes.length === 0) {
            console.log('✅ No polling units need scraping!');
            return;
        }
        await scraper.run(codes, parseInt(params['delay'] || '3000'));
    }
    catch (error) {
        console.error('\n❌ Fatal error:', error);
        process.exit(1);
    }
    finally {
        await scraper.close();
    }
}
if (require.main === module) {
    main().catch(console.error);
}
