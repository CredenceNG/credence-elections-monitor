#!/usr/bin/env ts-node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.INECHarvester = void 0;
const puppeteer = require("puppeteer");
const fs = require("fs");
const path = require("path");
const typeorm_1 = require("typeorm");
const inec_polling_unit_entity_1 = require("../src/entities/inec-polling-unit.entity");
class INECHarvester {
    constructor() {
        this.browser = null;
        this.page = null;
        this.baseUrl = 'https://cvr.inecnigeria.org/pu';
        this.stats = {
            states_processed: 0,
            lgas_processed: 0,
            ras_processed: 0,
            pus_scraped: 0,
            pus_with_coords: 0,
            pus_failed: 0,
            started_at: new Date().toISOString(),
        };
        this.connection = null;
        this.results = [];
    }
    async init() {
        console.log('🚀 Initializing INEC Harvester...');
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
        await this.page.goto(this.baseUrl, { waitUntil: 'networkidle2', timeout: 30000 });
        await this.sleep(1000);
    }
    async getStates() {
        if (!this.page)
            throw new Error('Page not initialized');
        const states = await this.page.$$eval('select#SearchStateId option', options => {
            return options
                .map(opt => {
                var _a;
                return ({
                    value: opt.getAttribute('value') || '',
                    text: ((_a = opt.textContent) === null || _a === void 0 ? void 0 : _a.trim()) || '',
                });
            })
                .filter(o => o.value !== '');
        });
        console.log(`📋 Found ${states.length} states`);
        return states;
    }
    async selectStateAndGetLGAs(stateValue, stateName) {
        if (!this.page)
            throw new Error('Page not initialized');
        console.log(`\n🏛️  STATE: ${stateName}`);
        await this.page.select('select#SearchStateId', stateValue);
        await this.sleep(2000);
        const lgas = await this.page.$$eval('select#SearchLocalGovernmentId option', options => {
            return options
                .map(opt => {
                var _a;
                return ({
                    value: opt.getAttribute('value') || '',
                    text: ((_a = opt.textContent) === null || _a === void 0 ? void 0 : _a.trim()) || '',
                });
            })
                .filter(o => o.value !== '');
        });
        console.log(`   📋 Found ${lgas.length} LGAs`);
        return lgas;
    }
    async selectLGAAndGetRAs(lgaValue, lgaName) {
        if (!this.page)
            throw new Error('Page not initialized');
        console.log(`   🏘️  LGA: ${lgaName}`);
        await this.page.select('select#SearchLocalGovernmentId', lgaValue);
        await this.sleep(2000);
        const ras = await this.page.$$eval('select#SearchRegistrationAreaId option', options => {
            return options
                .map(opt => {
                var _a;
                return ({
                    value: opt.getAttribute('value') || '',
                    text: ((_a = opt.textContent) === null || _a === void 0 ? void 0 : _a.trim()) || '',
                });
            })
                .filter(o => o.value !== '');
        });
        console.log(`      📋 Found ${ras.length} Registration Areas`);
        return ras;
    }
    async selectRAAndGetPUs(raValue, raName) {
        if (!this.page)
            throw new Error('Page not initialized');
        console.log(`      📍 RA: ${raName}`);
        await this.page.select('select#SearchRegistrationAreaId', raValue);
        await this.sleep(2000);
        const pus = await this.page.$$eval('select#SearchPollingUnitId option', options => {
            return options
                .map(opt => {
                var _a;
                return ({
                    value: opt.getAttribute('value') || '',
                    text: ((_a = opt.textContent) === null || _a === void 0 ? void 0 : _a.trim()) || '',
                });
            })
                .filter(o => o.value !== '');
        });
        console.log(`         📋 Found ${pus.length} Polling Units`);
        return pus;
    }
    async scrapePU(puValue, puName, context) {
        if (!this.page)
            throw new Error('Page not initialized');
        try {
            const repo = this.connection.getRepository(inec_polling_unit_entity_1.InecPollingUnit);
            const existing = await repo.findOne({ where: { inecCode: puValue } });
            if (existing) {
                console.log(`         ⏭️  ${puName} → Already exists`);
                this.stats.pus_scraped++;
                return;
            }
            const pu = repo.create({
                inecCode: puValue,
                puName: puName,
                state: context.state,
                stateCode: context.stateCode,
                lga: context.lga,
                lgaCode: context.lgaCode || null,
                registrationArea: context.ra,
                ward: null,
                latitude: null,
                longitude: null,
                scrapedAt: new Date(),
                dataSource: 'INEC_CVR',
                verified: false,
            });
            await repo.save(pu);
            this.stats.pus_scraped++;
            console.log(`         ✅ ${puName} → Saved (coordinates pending)`);
            this.results.push(pu);
        }
        catch (error) {
            console.error(`         ❌ Error scraping ${puName}: ${error.message}`);
            this.stats.pus_failed++;
        }
    }
    async harvest(options = {}) {
        try {
            await this.loadForm();
            const states = await this.getStates();
            let puCount = 0;
            const limitReached = () => options.limit && puCount >= options.limit;
            for (const state of states) {
                if (limitReached())
                    break;
                if (options.stateFilter && !state.text.toUpperCase().includes(options.stateFilter.toUpperCase())) {
                    continue;
                }
                const lgas = await this.selectStateAndGetLGAs(state.value, state.text);
                this.stats.states_processed++;
                for (const lga of lgas) {
                    if (limitReached())
                        break;
                    if (options.lgaFilter && !lga.text.toUpperCase().includes(options.lgaFilter.toUpperCase())) {
                        continue;
                    }
                    const ras = await this.selectLGAAndGetRAs(lga.value, lga.text);
                    this.stats.lgas_processed++;
                    for (const ra of ras) {
                        if (limitReached())
                            break;
                        const pus = await this.selectRAAndGetPUs(ra.value, ra.text);
                        this.stats.ras_processed++;
                        for (const pu of pus) {
                            if (limitReached())
                                break;
                            await this.scrapePU(pu.value, pu.text, {
                                state: state.text,
                                stateCode: state.value,
                                lga: lga.text,
                                lgaCode: lga.value,
                                ra: ra.text,
                            });
                            puCount++;
                            if (puCount % 10 === 0) {
                                console.log(`\n📊 Progress: ${puCount} PUs scraped, ${this.stats.pus_with_coords} with coordinates\n`);
                            }
                        }
                    }
                }
            }
            console.log('\n✅ Harvest complete!');
            this.saveResults();
        }
        catch (error) {
            console.error('❌ Fatal error:', error);
            throw error;
        }
    }
    saveResults() {
        const filename = `inec-harvest-${Date.now()}.json`;
        const filepath = path.join(process.cwd(), 'data', filename);
        fs.writeFileSync(filepath, JSON.stringify({
            stats: this.stats,
            results: this.results,
        }, null, 2));
        console.log(`💾 Results saved to: ${filepath}`);
    }
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}
exports.INECHarvester = INECHarvester;
async function main() {
    const args = process.argv.slice(2);
    const params = {};
    args.forEach(arg => {
        const [key, value] = arg.split('=');
        params[key.replace('--', '')] = value || 'true';
    });
    const harvester = new INECHarvester();
    try {
        await harvester.init();
        const options = {};
        if (params['state']) {
            options.stateFilter = params['state'];
        }
        if (params['lga']) {
            options.lgaFilter = params['lga'];
        }
        if (params['limit']) {
            options.limit = parseInt(params['limit']);
        }
        if (params['all']) {
            console.log('🌍 Harvesting ALL polling units from INEC...');
            console.log('⚠️  This will take several hours!');
        }
        await harvester.harvest(options);
    }
    catch (error) {
        console.error('❌ Fatal error:', error);
        process.exit(1);
    }
    finally {
        await harvester.close();
    }
}
if (require.main === module) {
    main().catch(console.error);
}
