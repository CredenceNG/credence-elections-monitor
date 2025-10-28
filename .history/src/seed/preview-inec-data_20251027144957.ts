/**
 * Preview INEC Data Import
 * 
 * This script analyzes the INEC CSV file and shows what will be imported
 * without actually importing anything to the database.
 * 
 * Usage: npm run preview:inec [STATE_NAME]
 */

import { readFileSync } from 'fs';
import { parse } from 'csv-parse/sync';

const CSV_FILE_PATH = './data/inec-polling-units.csv';

const COORDINATE_BOUNDS = {
  minLat: 4.0,
  maxLat: 14.0,
  minLon: 3.0,
  maxLon: 15.0,
};

interface INECRecord {
  name: string;
  ward_name: string;
  local_government_name: string;
  state_name: string;
  'location.latitude': string;
  'location.longitude': string;
}

function isValidCoordinate(lat: number, lon: number): boolean {
  return (
    !isNaN(lat) &&
    !isNaN(lon) &&
    lat >= COORDINATE_BOUNDS.minLat &&
    lat <= COORDINATE_BOUNDS.maxLat &&
    lon >= COORDINATE_BOUNDS.minLon &&
    lon <= COORDINATE_BOUNDS.maxLon
  );
}

function normalizeCode(str: string): string {
  return str.toUpperCase().trim().replace(/\s+/g, '_').replace(/[^\w]/g, '');
}

async function previewImport(stateFilter?: string) {
  console.log('🔍 Analyzing INEC CSV data...\n');

  // Read CSV
  const csvData = readFileSync(CSV_FILE_PATH, 'utf-8');
  const records = parse(csvData, {
    columns: true,
    skip_empty_lines: true,
  }) as INECRecord[];

  console.log(`📊 Total records in CSV: ${records.length}\n`);

  // Filter by state if specified
  let filteredRecords = records;
  if (stateFilter) {
    filteredRecords = records.filter(
      (r) => normalizeCode(r.state_name) === normalizeCode(stateFilter),
    );
    console.log(`🔍 Filtering for state: ${stateFilter}`);
    console.log(`📊 Filtered records: ${filteredRecords.length}\n`);
  }

  // Count unique entities
  const states = new Set<string>();
  const lgas = new Set<string>();
  const wards = new Set<string>();
  let withCoords = 0;
  let withoutCoords = 0;
  let validCoords = 0;
  let invalidCoords = 0;

  const lgasByState = new Map<string, Set<string>>();
  const wardsByLga = new Map<string, Set<string>>();
  const pusByWard = new Map<string, number>();

  for (const record of filteredRecords) {
    const stateName = record.state_name.toUpperCase();
    const lgaName = record.local_government_name.toUpperCase();
    const wardName = record.ward_name.toUpperCase();

    states.add(stateName);
    lgas.add(`${stateName}::${lgaName}`);
    wards.add(`${stateName}::${lgaName}::${wardName}`);

    // Track hierarchy
    if (!lgasByState.has(stateName)) {
      lgasByState.set(stateName, new Set());
    }
    lgasByState.get(stateName)!.add(lgaName);

    const lgaKey = `${stateName}::${lgaName}`;
    if (!wardsByLga.has(lgaKey)) {
      wardsByLga.set(lgaKey, new Set());
    }
    wardsByLga.get(lgaKey)!.add(wardName);

    const wardKey = `${stateName}::${lgaName}::${wardName}`;
    pusByWard.set(wardKey, (pusByWard.get(wardKey) || 0) + 1);

    // Check coordinates
    if (record['location.latitude'] && record['location.longitude']) {
      withCoords++;
      const lat = parseFloat(record['location.latitude']);
      const lon = parseFloat(record['location.longitude']);
      if (isValidCoordinate(lat, lon)) {
        validCoords++;
      } else {
        invalidCoords++;
      }
    } else {
      withoutCoords++;
    }
  }

  // Display summary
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

  // Show state breakdown
  if (states.size <= 10) {
    console.log('\n📍 State Breakdown:');
    for (const state of Array.from(states).sort()) {
      const stateLgas = lgasByState.get(state)!.size;
      const stateRecords = filteredRecords.filter(
        (r) => r.state_name.toUpperCase() === state,
      ).length;
      console.log(`  ${state}:`);
      console.log(`    LGAs:           ${stateLgas}`);
      console.log(`    Polling Units:  ${stateRecords}`);
    }
  }

  // Show sample invalid coordinates
  const invalidSamples = filteredRecords
    .filter((r) => {
      if (!r['location.latitude'] || !r['location.longitude']) return false;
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

  // Top wards by polling unit count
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
  } else {
    console.log('   npm run import:inec');
  }
}

// Run
const stateArg = process.argv[2];
previewImport(stateArg).then(() => {
  process.exit(0);
});
