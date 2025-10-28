"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const fs_1 = require("fs");
const sync_1 = require("csv-parse/sync");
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
    return str.toUpperCase().trim().replace(/\s+/g, '_').replace(/[^\w]/g, '');
}
async function previewImport(stateFilter) {
    console.log('🔍 Analyzing INEC CSV data...\n');
    const csvData = (0, fs_1.readFileSync)(CSV_FILE_PATH, 'utf-8');
    const records = (0, sync_1.parse)(csvData, {
        columns: true,
        skip_empty_lines: true,
    });
    console.log(`📊 Total records in CSV: ${records.length}\n`);
    let filteredRecords = records;
    if (stateFilter) {
        filteredRecords = records.filter((r) => normalizeCode(r.state_name) === normalizeCode(stateFilter));
        console.log(`🔍 Filtering for state: ${stateFilter}`);
        console.log(`📊 Filtered records: ${filteredRecords.length}\n`);
    }
    const states = new Set();
    const lgas = new Set();
    const wards = new Set();
    let withCoords = 0;
    let withoutCoords = 0;
    let validCoords = 0;
    let invalidCoords = 0;
    const lgasByState = new Map();
    const wardsByLga = new Map();
    const pusByWard = new Map();
    for (const record of filteredRecords) {
        const stateName = record.state_name.toUpperCase();
        const lgaName = record.local_government_name.toUpperCase();
        const wardName = record.ward_name.toUpperCase();
        states.add(stateName);
        lgas.add(`${stateName}::${lgaName}`);
        wards.add(`${stateName}::${lgaName}::${wardName}`);
        if (!lgasByState.has(stateName)) {
            lgasByState.set(stateName, new Set());
        }
        lgasByState.get(stateName).add(lgaName);
        const lgaKey = `${stateName}::${lgaName}`;
        if (!wardsByLga.has(lgaKey)) {
            wardsByLga.set(lgaKey, new Set());
        }
        wardsByLga.get(lgaKey).add(wardName);
        const wardKey = `${stateName}::${lgaName}::${wardName}`;
        pusByWard.set(wardKey, (pusByWard.get(wardKey) || 0) + 1);
        if (record['location.latitude'] && record['location.longitude']) {
            withCoords++;
            const lat = parseFloat(record['location.latitude']);
            const lon = parseFloat(record['location.longitude']);
            if (isValidCoordinate(lat, lon)) {
                validCoords++;
            }
            else {
                invalidCoords++;
            }
        }
        else {
            withoutCoords++;
        }
    }
    console.log('='.repeat(60));
    console.log('📋 IMPORT PREVIEW - What will be created:');
    console.log('='.repeat(60));
    console.log(`States:                        ${states.size}`);
    console.log(`LGAs:                          ${lgas.size}`);
    console.log(`Wards:                         ${wards.size}`);
    console.log(`Polling Units:                 ${filteredRecords.length}`);
    console.log('='.repeat(60));
    console.log(`With Coordinates:              ${withCoords} (${((withCoords / filteredRecords.length) * 100).toFixed(1)}%)`);
    console.log(`  ✅ Valid:                    ${validCoords}`);
    console.log(`  ❌ Invalid (out of bounds):  ${invalidCoords}`);
    console.log(`Without Coordinates:           ${withoutCoords} (${((withoutCoords / filteredRecords.length) * 100).toFixed(1)}%)`);
    console.log('='.repeat(60));
    if (states.size <= 10) {
        console.log('\n📍 State Breakdown:');
        for (const state of Array.from(states).sort()) {
            const stateLgas = lgasByState.get(state).size;
            const stateRecords = filteredRecords.filter((r) => r.state_name.toUpperCase() === state).length;
            console.log(`  ${state}:`);
            console.log(`    LGAs:           ${stateLgas}`);
            console.log(`    Polling Units:  ${stateRecords}`);
        }
    }
    const invalidSamples = filteredRecords
        .filter((r) => {
        if (!r['location.latitude'] || !r['location.longitude'])
            return false;
        const lat = parseFloat(r['location.latitude']);
        const lon = parseFloat(r['location.longitude']);
        return !isValidCoordinate(lat, lon);
    })
        .slice(0, 5);
    if (invalidSamples.length > 0) {
        console.log('\n⚠️  Sample Invalid Coordinates:');
        for (const record of invalidSamples) {
            const lat = parseFloat(record['location.latitude']);
            const lon = parseFloat(record['location.longitude']);
            console.log(`  "${record.name}": [${lat}, ${lon}]`);
        }
    }
    const topWards = Array.from(pusByWard.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);
    console.log('\n🏆 Top 5 Wards by Polling Unit Count:');
    for (const [wardKey, count] of topWards) {
        const [state, lga, ward] = wardKey.split('::');
        console.log(`  ${count} PUs - ${ward} (${lga}, ${state})`);
    }
    console.log('\n✅ Analysis complete!');
    console.log('\n💡 To import this data, run:');
    if (stateFilter) {
        console.log(`   npm run import:inec:${stateFilter.toLowerCase()}`);
    }
    else {
        console.log('   npm run import:inec');
    }
}
const stateArg = process.argv[2];
previewImport(stateArg).then(() => {
    process.exit(0);
});
