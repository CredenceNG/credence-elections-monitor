/**
 * Fast Batch Seeder for Nigerian Electoral Geographic Data
 * 
 * This script seeds the database with States, LGAs, Wards, and Polling Units
 * using optimized batch inserts with duplicate handling.
 * 
 * Performance: ~2-3 minutes for 118k+ polling units
 * 
 * Usage: npm run seed:fast -- --file ./data/states-and-lgas-and-wards-and-polling-units.json
 * 
 * See docs/SEEDING.md for detailed documentation.
 */

import 'reflect-metadata';
import * as fs from 'fs';
import * as path from 'path';
import { DataSource } from 'typeorm';
import { dataSourceOptions } from '../data-source';
import { State } from '../entities/state.entity';
import { Lga } from '../entities/lga.entity';
import { Ward } from '../entities/ward.entity';
import { PollingUnit } from '../entities/polling-unit.entity';

type AnyJson = any;

/**
 * Convert string to URL-friendly slug
 * Example: "Aba North" -> "aba-north"
 */
function slugify(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

/**
 * Generate hierarchical code from prefix and name
 * Example: codeLike('NG-ABIA', 'Aba North') -> "NG-ABIA-ABA-NORTH"
 */
function codeLike(prefix: string, name: string): string {
  return `${prefix}-${slugify(name)}`.toUpperCase();
}

async function main() {
  const argFileIdx = process.argv.findIndex(a => a === '--file');
  const fileArg = argFileIdx > -1 ? process.argv[argFileIdx + 1] : undefined;
  if (!fileArg) {
    console.error('Usage: ts-node src/seed/loader-fast.ts --file <path-to-json>');
    process.exit(1);
  }
  const jsonPath = path.resolve(process.cwd(), fileArg);
  const raw = fs.readFileSync(jsonPath, 'utf-8');
  const data: AnyJson = JSON.parse(raw);

  const ds: DataSource = new DataSource({ ...dataSourceOptions, synchronize: false });
  await ds.initialize();

  let stateCount = 0, lgaCount = 0, wardCount = 0, puCount = 0;

  const states = Array.isArray(data) ? data : (Array.isArray(data.states) ? data.states : []);

  console.log(`Processing ${states.length} states...`);

  // Phase 1: Collect all entities in memory before inserting
  // This allows us to do batch inserts instead of individual saves
  const stateEntities: any[] = [];
  const lgaEntities: any[] = [];
  const wardEntities: any[] = [];
  const puEntities: any[] = [];

  // Nested loop to traverse the hierarchy: State -> LGA -> Ward -> Polling Unit
  for (const s of states) {
    // Extract state data (supports multiple field name conventions)
    const stateName = s.name || s.state || s.State || 'UNKNOWN';
    const stateCode = s.code || s.state_code || codeLike('NG', stateName);
    
    stateEntities.push({ code: stateCode, name: stateName });
    stateCount++;

    // Process LGAs within this state
    const lgas = s.lgas || s.LGAs || s.local_governments || [];
    for (const l of lgas) {
      const lgaName = l.name || l.lga || l.LGA || 'UNKNOWN';
      const lgaCode = l.code || l.lga_code || codeLike(stateCode, lgaName);
      
      lgaEntities.push({ code: lgaCode, name: lgaName, stateCode });
      lgaCount++;

      // Process wards within this LGA
      const wards = l.wards || l.Wards || [];
      for (const w of wards) {
        const wardName = w.name || w.ward || 'UNKNOWN';
        const wardCode = w.code || w.ward_code || codeLike(lgaCode, wardName);
        
        wardEntities.push({ code: wardCode, name: wardName, lgaCode });
        wardCount++;

        // Process polling units within this ward
        const pus = w.polling_units || w.pollingUnits || w.pus || [];
        for (const p of pus) {
          // Polling units can be strings (name only) or objects (with coordinates)
          const puName = typeof p === 'string' ? p : (p.name || p.polling_unit || p.pu || 'UNKNOWN');
          const puCode = typeof p === 'string' ? codeLike(wardCode, p) : (p.code || p.pu_code || codeLike(wardCode, puName));
          const lat = typeof p === 'object' ? (p.latitude ?? p.lat ?? null) : null;
          const lon = typeof p === 'object' ? (p.longitude ?? p.lon ?? null) : null;

          puEntities.push({
            code: puCode,
            name: puName,
            wardCode,
            lgaCode,
            stateCode,
            // Convert coordinates to PostGIS format: SRID=4326;POINT(longitude latitude)
            geom: (lat != null && lon != null) ? `SRID=4326;POINT(${lon} ${lat})` : null,
            geofenceM: 75 // Default geofence radius in meters
          });
          puCount++;
        }
      }
    }
  }

  console.log(`Collected: ${stateCount} states, ${lgaCount} LGAs, ${wardCount} wards, ${puCount} polling units`);
  console.log('Starting batch inserts (ignoring duplicates)...');

  const BATCH_SIZE = 500;

  // Insert states with conflict handling
  console.log('Inserting states...');
  await ds.createQueryBuilder()
    .insert()
    .into(State)
    .values(stateEntities)
    .orIgnore()
    .execute();

  // Insert LGAs with conflict handling
  console.log('Inserting LGAs...');
  await ds.createQueryBuilder()
    .insert()
    .into(Lga)
    .values(lgaEntities)
    .orIgnore()
    .execute();

  // Insert wards with conflict handling
  console.log('Inserting wards...');
  await ds.createQueryBuilder()
    .insert()
    .into(Ward)
    .values(wardEntities)
    .orIgnore()
    .execute();

  // Insert polling units in batches
  console.log('Inserting polling units in batches (with conflict handling)...');
  const puRepo = ds.getRepository(PollingUnit);
  
  for (let i = 0; i < puEntities.length; i += BATCH_SIZE) {
    const batch = puEntities.slice(i, i + BATCH_SIZE);
    
    // Use insert with onConflict to skip duplicates
    await ds.createQueryBuilder()
      .insert()
      .into(PollingUnit)
      .values(batch)
      .orIgnore() // Skip duplicates
      .execute();
    
    console.log(`  Inserted ${Math.min(i + BATCH_SIZE, puEntities.length)} / ${puEntities.length} polling units`);
  }

  console.log('\n✅ Seed complete!');
  console.log(JSON.stringify({ stateCount, lgaCount, wardCount, puCount }, null, 2));
  await ds.destroy();
}

main().catch(err => {
  console.error('❌ Error:', err);
  process.exit(1);
});
