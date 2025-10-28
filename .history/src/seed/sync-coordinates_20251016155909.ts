/**
 * Sync Coordinates from INEC CSV to Database
 * 
 * Downloads polling unit coordinates from:
 * https://raw.githubusercontent.com/mykeels/inec-polling-units/refs/heads/master/polling-units.csv
 * 
 * Matches with existing polling units and updates geom field with PostGIS geometry.
 * 
 * Usage: npm run sync:coordinates
 */

import axios from 'axios';
import { parse } from 'csv-parse/sync';
import { dataSourceOptions } from '../data-source';
import { DataSource } from 'typeorm';
import { PollingUnit } from '../entities/polling-unit.entity';
import * as Levenshtein from 'levenshtein';

// Configuration
const INEC_CSV_URL =
  'https://raw.githubusercontent.com/mykeels/inec-polling-units/refs/heads/master/polling-units.csv';

const COORDINATE_BOUNDS = {
  minLat: 2.0,
  maxLat: 15.0,
  minLon: -2.0,
  maxLon: 16.0,
};

interface INECRecord {
  name: string;
  ward_name: string;
  local_government_name: string;
  state_name: string;
  'location.latitude': string;
  'location.longitude': string;
}

interface SyncStats {
  totalRecords: number;
  matched: number;
  invalidCoordinates: number;
  duplicateCoordinates: number;
  emptyCoordinates: number;
  notMatched: number;
  updated: number;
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
 * Normalize strings for comparison (case-insensitive, remove extra spaces)
 */
function normalize(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[^\w\s]/g, '');
}

/**
 * Calculate string similarity using Levenshtein distance
 * Returns similarity score between 0 and 1
 */
function calculateSimilarity(str1: string, str2: string): number {
  const norm1 = normalize(str1);
  const norm2 = normalize(str2);

  if (norm1 === norm2) return 1.0;

  const maxLen = Math.max(norm1.length, norm2.length);
  if (maxLen === 0) return 1.0;

  const distance = Levenshtein.default(norm1, norm2);
  return 1 - distance / maxLen;
}

/**
 * Find best matching polling unit in database
 * Uses fuzzy matching on name and ward_name
 */
async function findBestMatch(
  record: INECRecord,
  repo: any,
): Promise<{ pu: PollingUnit; similarity: number } | null> {
  // Try exact match first by PU code (if available in name)
  const puCodeMatch = record.name.match(/\b([A-Z0-9]{4,})\b/);
  if (puCodeMatch) {
    const pu = await repo.findOne({
      where: { code: puCodeMatch[1] },
    });
    if (pu) return { pu, similarity: 1.0 };
  }

  // Get polling units from the same ward and LGA
  const candidates = await repo.find({
    relations: ['ward', 'ward.lga'],
    where: {
      ward: {
        code: normalize(record.ward_name),
        lga: {
          name: record.local_government_name,
        },
      },
    },
    take: 10,
  });

  if (candidates.length === 0) return null;

  // Find best match by name similarity
  let bestMatch = null;
  let bestSimilarity = 0.6; // Minimum similarity threshold

  for (const candidate of candidates) {
    const similarity = calculateSimilarity(record.name, candidate.name);
    if (similarity > bestSimilarity) {
      bestSimilarity = similarity;
      bestMatch = candidate;
    }
  }

  return bestMatch ? { pu: bestMatch, similarity: bestSimilarity } : null;
}

/**
 * Convert lat/lon to PostGIS WKT format
 * PostGIS uses: SRID=4326;POINT(longitude latitude)
 */
function toPostGISGeometry(lat: number, lon: number): string {
  return `SRID=4326;POINT(${lon} ${lat})`;
}

/**
 * Main sync function
 */
export async function syncCoordinates() {
  const stats: SyncStats = {
    totalRecords: 0,
    matched: 0,
    invalidCoordinates: 0,
    duplicateCoordinates: 0,
    emptyCoordinates: 0,
    notMatched: 0,
    updated: 0,
    errors: [],
  };

  try {
    console.log('🔄 Syncing coordinates from INEC CSV...\n');

    // Initialize database connection
    const AppDataSource = new DataSource(dataSourceOptions);
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }

    const puRepo = AppDataSource.getRepository(PollingUnit);

    // Download CSV
    console.log(`📥 Downloading from: ${INEC_CSV_URL}`);
    const response = await axios.get(INEC_CSV_URL, {
      timeout: 30000,
    });

    // Parse CSV
    const records = parse(response.data, {
      columns: true,
      skip_empty_lines: true,
    }) as INECRecord[];

    stats.totalRecords = records.length;
    console.log(`✅ Downloaded ${records.length} records from INEC CSV\n`);

    // Track unique coordinates to detect duplicates
    const coordinateSet = new Set<string>();
    const seenCoordinates = new Map<string, number>();

    // Process each record
    for (let i = 0; i < records.length; i++) {
      const record = records[i];

      // Skip if no coordinates
      if (!record['location.latitude'] || !record['location.longitude']) {
        stats.emptyCoordinates++;
        continue;
      }

      const lat = parseFloat(record['location.latitude']);
      const lon = parseFloat(record['location.longitude']);

      // Validate coordinates
      if (!isValidCoordinate(lat, lon)) {
        stats.invalidCoordinates++;
        console.log(
          `⚠️  Invalid coordinates for "${record.name}": [${lat}, ${lon}]`,
        );
        continue;
      }

      // Check for duplicate coordinates
      const coordKey = `${lat},${lon}`;
      if (coordinateSet.has(coordKey)) {
        stats.duplicateCoordinates++;
        seenCoordinates.set(coordKey, (seenCoordinates.get(coordKey) || 1) + 1);
      }
      coordinateSet.add(coordKey);

      // Find matching polling unit
      const match = await findBestMatch(record, puRepo);

      if (!match) {
        stats.notMatched++;
        if (stats.notMatched <= 5) {
          // Only log first 5 unmatched
          console.log(
            `❌ No match found for: "${record.name}" (${record.ward_name}, ${record.local_government_name})`,
          );
        }
        continue;
      }

      if (match.similarity < 0.75) {
        // Log low-confidence matches
        console.log(
          `⚠️  Low-confidence match (${(match.similarity * 100).toFixed(1)}%) for: "${record.name}" → "${match.pu.name}"`,
        );
      }

      // Update polling unit with geometry
      const geom = toPostGISGeometry(lat, lon);
      match.pu.geom = geom;

      await puRepo.save(match.pu);
      stats.matched++;
      stats.updated++;

      // Progress indicator
      if ((i + 1) % 1000 === 0) {
        console.log(`  Processed ${i + 1}/${records.length} records...`);
      }
    }

    // Summary
    console.log('\n' + '='.repeat(60));
    console.log('📊 SYNC COMPLETE - Summary');
    console.log('='.repeat(60));
    console.log(`Total Records in CSV:          ${stats.totalRecords}`);
    console.log(`Successfully Matched:          ${stats.matched}`);
    console.log(`Updated in Database:           ${stats.updated}`);
    console.log(`Empty Coordinates:             ${stats.emptyCoordinates}`);
    console.log(`Invalid Coordinates:           ${stats.invalidCoordinates}`);
    console.log(`Duplicate Coordinates:         ${stats.duplicateCoordinates}`);
    console.log(`Not Matched:                   ${stats.notMatched}`);
    console.log('='.repeat(60));

    // Duplicate coordinates detail
    if (seenCoordinates.size > 0) {
      console.log(`\n🔍 Duplicate Coordinate Groups:`);
      for (const [coord, count] of Array.from(seenCoordinates.entries()).sort(
        (a, b) => b[1] - a[1],
      )) {
        if (count > 1) {
          console.log(`  [${coord}]: ${count} polling units`);
        }
      }
    }

    // Success rate
    const successRate = ((stats.matched / stats.totalRecords) * 100).toFixed(1);
    console.log(`\n✨ Coverage: ${successRate}% of polling units now have coordinates`);

    // Verify update
    const withCoordinatesResult = await puRepo.query(
      'SELECT COUNT(*) as cnt FROM polling_units WHERE geom IS NOT NULL'
    );
    const withCoordinates = withCoordinatesResult[0]?.cnt || 0;

    console.log(`\n📍 Polling Units with Coordinates in DB: ${withCoordinates}`);
  } catch (error) {
    console.error('❌ Sync failed:', error.message);
    stats.errors.push(error.message);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  syncCoordinates().then(() => {
    console.log('\n✅ Done!');
    process.exit(0);
  });
}
