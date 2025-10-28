"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.importINECData = importINECData;
const fs_1 = require("fs");
const sync_1 = require("csv-parse/sync");
const data_source_1 = require("../data-source");
const typeorm_1 = require("typeorm");
const state_entity_1 = require("../entities/state.entity");
const lga_entity_1 = require("../entities/lga.entity");
const ward_entity_1 = require("../entities/ward.entity");
const polling_unit_entity_1 = require("../entities/polling-unit.entity");
const CSV_FILE_PATH = './data/inec-polling-units.csv';
const COORDINATE_BOUNDS = {
    minLat: 4.0,
    maxLat: 14.0,
    minLon: 3.0,
    maxLon: 15.0,
};
function isValidCoordinate(lat, lon) {
    return (!isNaN(lat) &&
        !isNaN(lon) &&
        lat >= COORDINATE_BOUNDS.minLat &&
        lat <= COORDINATE_BOUNDS.maxLat &&
        lon >= COORDINATE_BOUNDS.minLon &&
        lon <= COORDINATE_BOUNDS.maxLon);
}
function normalizeCode(str) {
    return str
        .toUpperCase()
        .trim()
        .replace(/\s+/g, '_')
        .replace(/[^\w]/g, '');
}
function normalizeName(str) {
    return str
        .trim()
        .replace(/\s+/g, ' ')
        .toUpperCase();
}
function toPostGISGeometry(lat, lon) {
    return `SRID=4326;POINT(${lon} ${lat})`;
}
function generatePUCode(stateCode, lgaCode, wardCode, index) {
    const indexStr = String(index).padStart(4, '0');
    return `${stateCode.substring(0, 3)}_${lgaCode.substring(0, 3)}_${wardCode.substring(0, 3)}_${indexStr}`;
}
async function importINECData(stateFilter) {
    var _a, _b, _c, _d;
    const stats = {
        totalRecords: 0,
        statesCreated: 0,
        lgasCreated: 0,
        wardsCreated: 0,
        pollingUnitsCreated: 0,
        pollingUnitsUpdated: 0,
        invalidCoordinates: 0,
        emptyCoordinates: 0,
        errors: [],
    };
    try {
        console.log('🚀 Starting INEC data import...\n');
        const AppDataSource = new typeorm_1.DataSource(data_source_1.dataSourceOptions);
        if (!AppDataSource.isInitialized) {
            await AppDataSource.initialize();
        }
        const stateRepo = AppDataSource.getRepository(state_entity_1.State);
        const lgaRepo = AppDataSource.getRepository(lga_entity_1.Lga);
        const wardRepo = AppDataSource.getRepository(ward_entity_1.Ward);
        const puRepo = AppDataSource.getRepository(polling_unit_entity_1.PollingUnit);
        console.log(`📥 Reading CSV from: ${CSV_FILE_PATH}`);
        const csvData = (0, fs_1.readFileSync)(CSV_FILE_PATH, 'utf-8');
        const records = (0, sync_1.parse)(csvData, {
            columns: true,
            skip_empty_lines: true,
        });
        stats.totalRecords = records.length;
        console.log(`✅ Loaded ${records.length} records from CSV\n`);
        let filteredRecords = records;
        if (stateFilter) {
            filteredRecords = records.filter((r) => normalizeCode(r.state_name) === normalizeCode(stateFilter));
            console.log(`🔍 Filtering for state: ${stateFilter} (${filteredRecords.length} records)\n`);
        }
        const stateMap = new Map();
        const lgaMap = new Map();
        const wardMap = new Map();
        const puCountByWard = new Map();
        for (let i = 0; i < filteredRecords.length; i++) {
            const record = filteredRecords[i];
            try {
                let geom = null;
                if (record['location.latitude'] && record['location.longitude']) {
                    const lat = parseFloat(record['location.latitude']);
                    const lon = parseFloat(record['location.longitude']);
                    if (isValidCoordinate(lat, lon)) {
                        geom = toPostGISGeometry(lat, lon);
                    }
                    else {
                        stats.invalidCoordinates++;
                        console.log(`⚠️  Invalid coordinates for "${record.name}": [${lat}, ${lon}]`);
                    }
                }
                else {
                    stats.emptyCoordinates++;
                }
                const stateCode = normalizeCode(record.state_name);
                const stateName = normalizeName(record.state_name);
                let state = (_a = stateMap.get(stateCode)) !== null && _a !== void 0 ? _a : null;
                if (!state) {
                    state = await stateRepo.findOne({ where: { code: stateCode } });
                    if (!state) {
                        state = stateRepo.create({
                            code: stateCode,
                            name: stateName,
                        });
                        await stateRepo.save(state);
                        stats.statesCreated++;
                        console.log(`✨ Created state: ${stateName} (${stateCode})`);
                    }
                    stateMap.set(stateCode, state);
                }
                const lgaCode = `${stateCode}_${normalizeCode(record.local_government_name)}`;
                const lgaName = normalizeName(record.local_government_name);
                let lga = (_b = lgaMap.get(lgaCode)) !== null && _b !== void 0 ? _b : null;
                if (!lga) {
                    lga = await lgaRepo.findOne({ where: { code: lgaCode } });
                    if (!lga) {
                        lga = lgaRepo.create({
                            code: lgaCode,
                            name: lgaName,
                            stateCode: stateCode,
                        });
                        await lgaRepo.save(lga);
                        stats.lgasCreated++;
                        console.log(`  ✨ Created LGA: ${lgaName} (${lgaCode})`);
                    }
                    lgaMap.set(lgaCode, lga);
                }
                const wardCode = `${lgaCode}_${normalizeCode(record.ward_name)}`;
                const wardName = normalizeName(record.ward_name);
                let ward = (_c = wardMap.get(wardCode)) !== null && _c !== void 0 ? _c : null;
                if (!ward) {
                    ward = await wardRepo.findOne({ where: { code: wardCode } });
                    if (!ward) {
                        ward = wardRepo.create({
                            code: wardCode,
                            name: wardName,
                            lgaCode: lgaCode,
                        });
                        await wardRepo.save(ward);
                        stats.wardsCreated++;
                        console.log(`    ✨ Created ward: ${wardName} (${wardCode})`);
                    }
                    wardMap.set(wardCode, ward);
                }
                const puCount = (puCountByWard.get(wardCode) || 0) + 1;
                puCountByWard.set(wardCode, puCount);
                const puCode = generatePUCode(stateCode, lgaCode, wardCode, puCount);
                const puName = record.name.trim();
                let pollingUnit = await puRepo.findOne({ where: { code: puCode } });
                if (!pollingUnit) {
                    pollingUnit = puRepo.create({
                        code: puCode,
                        name: puName,
                        wardCode: wardCode,
                        lgaCode: lgaCode,
                        stateCode: stateCode,
                        geom: geom,
                        geofenceM: 75,
                    });
                    await puRepo.save(pollingUnit);
                    stats.pollingUnitsCreated++;
                }
                else {
                    pollingUnit.name = puName;
                    pollingUnit.geom = geom;
                    await puRepo.save(pollingUnit);
                    stats.pollingUnitsUpdated++;
                }
                if ((i + 1) % 1000 === 0) {
                    console.log(`  📊 Processed ${i + 1}/${filteredRecords.length} records...`);
                }
            }
            catch (error) {
                stats.errors.push(`Error processing record ${i + 1}: ${error.message}`);
                console.error(`❌ Error processing record ${i + 1}:`, error.message);
            }
        }
        console.log('\n' + '='.repeat(60));
        console.log('📊 IMPORT COMPLETE - Summary');
        console.log('='.repeat(60));
        console.log(`Total Records Processed:       ${filteredRecords.length}`);
        console.log(`States Created:                ${stats.statesCreated}`);
        console.log(`LGAs Created:                  ${stats.lgasCreated}`);
        console.log(`Wards Created:                 ${stats.wardsCreated}`);
        console.log(`Polling Units Created:         ${stats.pollingUnitsCreated}`);
        console.log(`Polling Units Updated:         ${stats.pollingUnitsUpdated}`);
        console.log(`Empty Coordinates:             ${stats.emptyCoordinates}`);
        console.log(`Invalid Coordinates:           ${stats.invalidCoordinates}`);
        console.log(`Errors:                        ${stats.errors.length}`);
        console.log('='.repeat(60));
        const stateCount = await stateRepo.count();
        const lgaCount = await lgaRepo.count();
        const wardCount = await wardRepo.count();
        const puCount = await puRepo.count();
        const puWithCoordsResult = await puRepo.query('SELECT COUNT(*) as cnt FROM polling_units WHERE geom IS NOT NULL');
        const puWithCoords = ((_d = puWithCoordsResult[0]) === null || _d === void 0 ? void 0 : _d.cnt) || 0;
        console.log('\n📈 Database Totals:');
        console.log(`  States:                      ${stateCount}`);
        console.log(`  LGAs:                        ${lgaCount}`);
        console.log(`  Wards:                       ${wardCount}`);
        console.log(`  Polling Units:               ${puCount}`);
        console.log(`  Polling Units with Coords:   ${puWithCoords} (${((puWithCoords / puCount) * 100).toFixed(1)}%)`);
        await AppDataSource.destroy();
        console.log('\n✅ Import completed successfully!');
    }
    catch (error) {
        console.error('❌ Import failed:', error.message);
        console.error(error.stack);
        stats.errors.push(error.message);
        process.exit(1);
    }
}
if (require.main === module) {
    const stateArg = process.argv[2];
    importINECData(stateArg).then(() => {
        process.exit(0);
    });
}
