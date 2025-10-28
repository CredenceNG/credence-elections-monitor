/**
 * Import INEC Polling Units Data
 * 
 * Imports polling unit data from the local INEC CSV file:
 * data/inec-polling-units.csv
 * 
 * This script:
 * 1. Reads the CSV file
 * 2. Validates coordinates (filters out invalid data)
 * 3. Creates or updates States, LGAs, Wards, and Polling Units
 * 4. Sets coordinates in PostGIS format
 * 
 * Usage: npm run import:inec
 */

import { readFileSync } from 'fs';
import { parse } from 'csv-parse/sync';
import { dataSourceOptions } from '../data-source';
import { DataSource } from 'typeorm';
import { State } from '../entities/state.entity';
import { Lga } from '../entities/lga.entity';
import { Ward } from '../entities/ward.entity';
import { PollingUnit } from '../entities/polling-unit.entity';

// Configuration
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

interface ImportStats {
  totalRecords: number;
  statesCreated: number;
  lgasCreated: number;
  wardsCreated: number;
  pollingUnitsCreated: number;
  pollingUnitsUpdated: number;
  invalidCoordinates: number;
  emptyCoordinates: number;
  errors: string[];
}

/**
 * Validate if coordinates are within Nigeria bounds
 */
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

/**
 * Normalize string for use as code (uppercase, no special chars)
 */
function normalizeCode(str: string): string {
  return str
    .toUpperCase()
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^\w]/g, '');
}

/**
 * Normalize name (title case, clean spaces)
 */
function normalizeName(str: string): string {
  return str
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase(); // Keep uppercase as per INEC standard
}

/**
 * Convert lat/lon to PostGIS WKT format
 * PostGIS uses: SRID=4326;POINT(longitude latitude)
 */
function toPostGISGeometry(lat: number, lon: number): string {
  return `SRID=4326;POINT(${lon} ${lat})`;
}

/**
 * Generate unique polling unit code
 */
function generatePUCode(
  stateCode: string,
  lgaCode: string,
  wardCode: string,
  index: number,
): string {
  const indexStr = String(index).padStart(4, '0');
  return `${stateCode.substring(0, 3)}_${lgaCode.substring(0, 3)}_${wardCode.substring(0, 3)}_${indexStr}`;
}

/**
 * Main import function
 */
export async function importINECData(stateFilter?: string) {
  const stats: ImportStats = {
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

    // Initialize database connection
    const AppDataSource = new DataSource(dataSourceOptions);
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }

    const stateRepo = AppDataSource.getRepository(State);
    const lgaRepo = AppDataSource.getRepository(Lga);
    const wardRepo = AppDataSource.getRepository(Ward);
    const puRepo = AppDataSource.getRepository(PollingUnit);

    // Read and parse CSV
    console.log(`📥 Reading CSV from: ${CSV_FILE_PATH}`);
    const csvData = readFileSync(CSV_FILE_PATH, 'utf-8');
    const records = parse(csvData, {
      columns: true,
      skip_empty_lines: true,
    }) as INECRecord[];

    stats.totalRecords = records.length;
    console.log(`✅ Loaded ${records.length} records from CSV\n`);

    // Filter by state if specified
    let filteredRecords = records;
    if (stateFilter) {
      filteredRecords = records.filter(
        (r) => normalizeCode(r.state_name) === normalizeCode(stateFilter),
      );
      console.log(`🔍 Filtering for state: ${stateFilter} (${filteredRecords.length} records)\n`);
    }

    // Maps to track entities
    const stateMap = new Map<string, State>();
    const lgaMap = new Map<string, Lga>();
    const wardMap = new Map<string, Ward>();
    const puCountByWard = new Map<string, number>();

    // Process each record
    for (let i = 0; i < filteredRecords.length; i++) {
      const record = filteredRecords[i];

      try {
        // Parse and validate coordinates
        let geom: string | null = null;
        if (record['location.latitude'] && record['location.longitude']) {
          const lat = parseFloat(record['location.latitude']);
          const lon = parseFloat(record['location.longitude']);

          if (isValidCoordinate(lat, lon)) {
            geom = toPostGISGeometry(lat, lon);
          } else {
            stats.invalidCoordinates++;
            console.log(
              `⚠️  Invalid coordinates for "${record.name}": [${lat}, ${lon}]`,
            );
          }
        } else {
          stats.emptyCoordinates++;
        }

        // 1. Create/Get State
        const stateCode = normalizeCode(record.state_name);
        const stateName = normalizeName(record.state_name);
  let state: State | null = stateMap.get(stateCode) ?? null;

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

        // 2. Create/Get LGA
        const lgaCode = `${stateCode}_${normalizeCode(record.local_government_name)}`;
        const lgaName = normalizeName(record.local_government_name);
  let lga: Lga | null = lgaMap.get(lgaCode) ?? null;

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

        // 3. Create/Get Ward
        const wardCode = `${lgaCode}_${normalizeCode(record.ward_name)}`;
        const wardName = normalizeName(record.ward_name);
  let ward: Ward | null = wardMap.get(wardCode) ?? null;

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

        // 4. Create/Update Polling Unit
        // Generate unique code for this polling unit
        const puCount = (puCountByWard.get(wardCode) || 0) + 1;
        puCountByWard.set(wardCode, puCount);
        const puCode = generatePUCode(stateCode, lgaCode, wardCode, puCount);
        const puName = record.name.trim();

        // Check if polling unit exists
        let pollingUnit = await puRepo.findOne({ where: { code: puCode } });

        if (!pollingUnit) {
          // Create new polling unit
          pollingUnit = puRepo.create({
            code: puCode,
            name: puName,
            wardCode: wardCode,
            lgaCode: lgaCode,
            stateCode: stateCode,
            geom: geom,
            geofenceM: 75, // Default geofence radius
          });
          await puRepo.save(pollingUnit);
          stats.pollingUnitsCreated++;
        } else {
          // Update existing polling unit
          pollingUnit.name = puName;
          pollingUnit.geom = geom;
          await puRepo.save(pollingUnit);
          stats.pollingUnitsUpdated++;
        }

        // Progress indicator
        if ((i + 1) % 1000 === 0) {
          console.log(`  📊 Processed ${i + 1}/${filteredRecords.length} records...`);
        }
      } catch (error) {
        stats.errors.push(`Error processing record ${i + 1}: ${error.message}`);
        console.error(`❌ Error processing record ${i + 1}:`, error.message);
      }
    }

    // Summary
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

    // Verify counts
    const stateCount = await stateRepo.count();
    const lgaCount = await lgaRepo.count();
    const wardCount = await wardRepo.count();
    const puCount = await puRepo.count();
    const puWithCoordsResult = await puRepo.query(
      'SELECT COUNT(*) as cnt FROM polling_units WHERE geom IS NOT NULL',
    );
    const puWithCoords = puWithCoordsResult[0]?.cnt || 0;

    console.log('\n📈 Database Totals:');
    console.log(`  States:                      ${stateCount}`);
    console.log(`  LGAs:                        ${lgaCount}`);
    console.log(`  Wards:                       ${wardCount}`);
    console.log(`  Polling Units:               ${puCount}`);
    console.log(`  Polling Units with Coords:   ${puWithCoords} (${((puWithCoords / puCount) * 100).toFixed(1)}%)`);

    await AppDataSource.destroy();
    console.log('\n✅ Import completed successfully!');
  } catch (error) {
    console.error('❌ Import failed:', error.message);
    console.error(error.stack);
    stats.errors.push(error.message);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  const stateArg = process.argv[2]; // Optional state filter
  importINECData(stateArg).then(() => {
    process.exit(0);
  });
}
