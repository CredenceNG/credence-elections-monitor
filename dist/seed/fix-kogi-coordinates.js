"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = require("fs");
const sync_1 = require("csv-parse/sync");
const data_source_1 = require("../data-source");
const typeorm_1 = require("typeorm");
const CSV_FILE_PATH = './data/inec-kogi-polling-units.csv';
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
    return str.toUpperCase().trim().replace(/\s+/g, '_').replace(/[^\w]/g, '');
}
function normalizeName(str) {
    return str.trim().replace(/\s+/g, ' ').toUpperCase();
}
async function fixKogiCoordinates() {
    var _a;
    console.log('🔧 Fixing Kogi polling unit coordinates...\n');
    const AppDataSource = new typeorm_1.DataSource(data_source_1.dataSourceOptions);
    await AppDataSource.initialize();
    try {
        const csvData = (0, fs_1.readFileSync)(CSV_FILE_PATH, 'utf-8');
        const records = (0, sync_1.parse)(csvData, {
            columns: true,
            skip_empty_lines: true,
        });
        console.log(`📊 Processing ${records.length} records...\n`);
        let updated = 0;
        let skipped = 0;
        let invalid = 0;
        for (let i = 0; i < records.length; i++) {
            const record = records[i];
            if (!record['location.latitude'] || !record['location.longitude']) {
                skipped++;
                continue;
            }
            const lat = parseFloat(record['location.latitude']);
            const lon = parseFloat(record['location.longitude']);
            if (!isValidCoordinate(lat, lon)) {
                invalid++;
                continue;
            }
            const puName = normalizeName(record.name);
            const result = await AppDataSource.query(`
        UPDATE polling_units pu
        SET geom = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
        FROM wards w, lgas l, states s
        WHERE pu.ward_code = w.code
          AND w.lga_code = l.code
          AND l.state_code = s.code
          AND UPPER(TRIM(s.name)) = 'KOGI'
          AND UPPER(TRIM(pu.name)) = $3
          AND pu.geom IS NULL
        `, [lon, lat, puName]);
            if (result[1] > 0) {
                updated++;
                if (updated % 100 === 0) {
                    console.log(`  ✅ Updated ${updated} polling units...`);
                }
            }
        }
        console.log('\n' + '='.repeat(60));
        console.log('📊 COORDINATE FIX COMPLETE');
        console.log('='.repeat(60));
        console.log(`Total Records:             ${records.length}`);
        console.log(`Successfully Updated:      ${updated}`);
        console.log(`Skipped (no coords):       ${skipped}`);
        console.log(`Invalid Coordinates:       ${invalid}`);
        console.log('='.repeat(60));
        const verifyResult = await AppDataSource.query(`SELECT COUNT(*) as cnt FROM polling_units WHERE state_code = 'KOGI' AND geom IS NOT NULL`);
        const withCoords = ((_a = verifyResult[0]) === null || _a === void 0 ? void 0 : _a.cnt) || 0;
        console.log(`\n✅ Kogi polling units with coordinates: ${withCoords}`);
        await AppDataSource.destroy();
    }
    catch (error) {
        console.error('❌ Fix failed:', error);
        process.exit(1);
    }
}
fixKogiCoordinates().then(() => {
    console.log('\n✨ Done!');
    process.exit(0);
});
