/**
 * Fix Kogi Coordinates
 * 
 * Re-import coordinates for Kogi polling units using raw SQL
 * to properly handle PostGIS geometry type
 */

import { readFileSync } from 'fs';
import { parse } from 'csv-parse/sync';
import { dataSourceOptions } from '../data-source';
import { DataSource } from 'typeorm';

const CSV_FILE_PATH = './data/inec-kogi-polling-units.csv';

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

function normalizeName(str: string): string {
  return str.trim().replace(/\s+/g, ' ').toUpperCase();
}

async function fixKogiCoordinates() {
  console.log('🔧 Fixing Kogi polling unit coordinates...\n');

  const AppDataSource = new DataSource(dataSourceOptions);
  await AppDataSource.initialize();

  try {
    // Read CSV
    const csvData = readFileSync(CSV_FILE_PATH, 'utf-8');
    const records = parse(csvData, {
      columns: true,
      skip_empty_lines: true,
    }) as INECRecord[];

    console.log(`📊 Processing ${records.length} records...\n`);

    let updated = 0;
    let skipped = 0;
    let invalid = 0;

    for (let i = 0; i < records.length; i++) {
      const record = records[i];

      // Skip if no coordinates
      if (!record['location.latitude'] || !record['location.longitude']) {
        skipped++;
        continue;
      }

      const lat = parseFloat(record['location.latitude']);
      const lon = parseFloat(record['location.longitude']);

      // Validate coordinates
      if (!isValidCoordinate(lat, lon)) {
        invalid++;
        continue;
      }

      // Find matching polling unit by state, LGA name, ward name, and PU name
      const stateName = normalizeName(record.state_name);
      const lgaName = normalizeName(record.local_government_name);
      const wardName = normalizeName(record.ward_name);
      const puName = normalizeName(record.name);

      // Update using raw SQL with ST_SetSRID and ST_MakePoint
      // Match by name similarity instead of exact code matching
      const result = await AppDataSource.query(
        `
        UPDATE polling_units pu
        SET geom = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
        FROM wards w, lgas l, states s
        WHERE pu.ward_code = w.code
          AND w.lga_code = l.code
          AND l.state_code = s.code
          AND UPPER(TRIM(s.name)) = $3
          AND UPPER(TRIM(l.name)) = $4
          AND UPPER(TRIM(w.name)) = $5
          AND UPPER(TRIM(pu.name)) = $6
        `,
        [lon, lat, stateName, lgaName, wardName, puName]
      );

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

    // Verify
    const verifyResult = await AppDataSource.query(
      `SELECT COUNT(*) as cnt FROM polling_units WHERE state_code = 'KOGI' AND geom IS NOT NULL`
    );
    const withCoords = verifyResult[0]?.cnt || 0;

    console.log(`\n✅ Kogi polling units with coordinates: ${withCoords}`);

    await AppDataSource.destroy();
  } catch (error) {
    console.error('❌ Fix failed:', error);
    process.exit(1);
  }
}

// Run
fixKogiCoordinates().then(() => {
  console.log('\n✨ Done!');
  process.exit(0);
});
