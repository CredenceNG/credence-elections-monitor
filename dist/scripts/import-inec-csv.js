#!/usr/bin/env ts-node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const fs = require("fs");
const path = require("path");
const csv = require("csv-parser");
const typeorm_1 = require("typeorm");
const inec_polling_unit_entity_1 = require("../src/entities/inec-polling-unit.entity");
class INECCSVImporter {
    constructor() {
        this.connection = null;
        this.repo = null;
        this.stats = {
            total_rows: 0,
            imported: 0,
            skipped: 0,
            failed: 0,
            duplicates: 0,
            missing_coords: 0,
            invalid_coords: 0,
        };
    }
    async init() {
        console.log('🚀 Initializing INEC CSV Importer...');
        this.connection = await (0, typeorm_1.createConnection)({
            type: 'postgres',
            url: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/elex',
            entities: [inec_polling_unit_entity_1.InecPollingUnit],
            synchronize: false,
        });
        this.repo = this.connection.getRepository(inec_polling_unit_entity_1.InecPollingUnit);
        console.log('✅ Database connected');
    }
    async close() {
        if (this.connection)
            await this.connection.close();
    }
    async import(filePath) {
        console.log(`📄 Reading CSV file: ${filePath}`);
        const batchSize = 1000;
        let batch = [];
        return new Promise((resolve, reject) => {
            fs.createReadStream(filePath)
                .pipe(csv())
                .on('data', async (row) => {
                this.stats.total_rows++;
                try {
                    const lat = parseFloat(row['location.latitude']);
                    const lon = parseFloat(row['location.longitude']);
                    if (!row['location.latitude'] || !row['location.longitude']) {
                        this.stats.missing_coords++;
                        return;
                    }
                    if (!isFinite(lat) || !isFinite(lon)) {
                        this.stats.invalid_coords++;
                        return;
                    }
                    if (lat < 4 || lat > 14 || lon < 3 || lon > 15) {
                        this.stats.invalid_coords++;
                        console.log(`   ⚠️  Invalid coords for ${row.name}: (${lat}, ${lon})`);
                        return;
                    }
                    const inecCode = this.generateCode(row);
                    const existing = await this.repo.findOne({ where: { inecCode } });
                    if (existing) {
                        this.stats.duplicates++;
                        return;
                    }
                    const pu = this.repo.create({
                        inecCode,
                        puName: row.name,
                        state: row.state_name,
                        stateCode: this.getStateCode(row.state_name),
                        lga: row.local_government_name,
                        lgaCode: null,
                        registrationArea: row.ward_name,
                        ward: row.ward_name,
                        latitude: lat,
                        longitude: lon,
                        scrapedAt: new Date(),
                        dataSource: 'INEC_CSV',
                        verified: true,
                    });
                    batch.push(pu);
                    if (batch.length >= batchSize) {
                        await this.saveBatch(batch);
                        batch = [];
                    }
                }
                catch (error) {
                    this.stats.failed++;
                    console.error(`   ❌ Error processing row: ${error.message}`);
                }
            })
                .on('end', async () => {
                if (batch.length > 0) {
                    await this.saveBatch(batch);
                }
                console.log('\n✅ Import complete!');
                console.log('\n📊 Statistics:');
                console.log(JSON.stringify(this.stats, null, 2));
                resolve();
            })
                .on('error', (error) => {
                console.error('❌ CSV read error:', error);
                reject(error);
            });
        });
    }
    async saveBatch(batch) {
        try {
            await this.repo.save(batch);
            this.stats.imported += batch.length;
            if (this.stats.imported % 10000 === 0) {
                const percentage = ((this.stats.imported / this.stats.total_rows) * 100).toFixed(1);
                console.log(`📊 Progress: ${this.stats.imported} imported (${percentage}%)`);
            }
        }
        catch (error) {
            console.error(`❌ Batch save error: ${error.message}`);
            this.stats.failed += batch.length;
        }
    }
    generateCode(row) {
        const parts = [
            row.state_name,
            row.local_government_name,
            row.ward_name,
            row.name,
        ];
        return parts.join('|').substring(0, 255);
    }
    getStateCode(stateName) {
        const stateMap = {
            'ABIA': '01',
            'ADAMAWA': '02',
            'AKWA IBOM': '03',
            'ANAMBRA': '04',
            'BAUCHI': '05',
            'BAYELSA': '06',
            'BENUE': '07',
            'BORNO': '08',
            'CROSS RIVER': '09',
            'DELTA': '10',
            'EBONYI': '11',
            'EDO': '12',
            'EKITI': '13',
            'ENUGU': '14',
            'GOMBE': '15',
            'IMO': '16',
            'JIGAWA': '17',
            'KADUNA': '18',
            'KANO': '19',
            'KATSINA': '20',
            'KEBBI': '21',
            'KOGI': '22',
            'KWARA': '23',
            'LAGOS': '24',
            'NASARAWA': '25',
            'NIGER': '26',
            'OGUN': '27',
            'ONDO': '28',
            'OSUN': '29',
            'OYO': '30',
            'PLATEAU': '31',
            'RIVERS': '32',
            'SOKOTO': '33',
            'TARABA': '34',
            'YOBE': '35',
            'ZAMFARA': '36',
            'FCT': '37',
        };
        return stateMap[stateName.toUpperCase()] || '00';
    }
}
async function main() {
    const csvPath = path.join(process.cwd(), 'data', 'inec-polling-units.csv');
    if (!fs.existsSync(csvPath)) {
        console.error(`❌ CSV file not found: ${csvPath}`);
        process.exit(1);
    }
    const importer = new INECCSVImporter();
    try {
        await importer.init();
        await importer.import(csvPath);
    }
    catch (error) {
        console.error('❌ Fatal error:', error);
    }
    finally {
        await importer.close();
    }
}
main();
