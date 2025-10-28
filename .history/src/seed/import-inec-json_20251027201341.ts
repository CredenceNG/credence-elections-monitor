/**
 * Import INEC Polling Units from hierarchical JSON structure
 * 
 * Structure: states/{id}-{name}/lgas/{id}-{name}/wards/{id}-{name}/units/index.json
 */

import { DataSource } from 'typeorm';
import { dataSourceOptions } from '../data-source';
import { State } from '../entities/state.entity';
import { Lga } from '../entities/lga.entity';
import { Ward } from '../entities/ward.entity';
import { PollingUnit } from '../entities/polling-unit.entity';
import * as fs from 'fs';
import * as path from 'path';

interface INECPollingUnit {
  id: string;
  name: string;
  registration_area_id: string;
  precise_location: string | null;
  abbreviation: string;
  units: string;
  delimitation: string;
  remark: string;
  ward_id: string;
  ward_name: string;
  local_government_id: string;
  local_government_name: string;
  state_id: string;
  state_name: string;
  location: {
    latitude: number;
    longitude: number;
    viewport: {
      northeast: { lat: number; lng: number };
      southwest: { lat: number; lng: number };
    };
    formatted_address: string;
    google_map_url: string;
    google_place_id: string;
  };
}

function normalizeCode(str: string): string {
  return str.toUpperCase().trim().replace(/\s+/g, '-').replace(/[^\w-]/g, '');
}

async function importINECData(inecBasePath: string) {
  console.log('🚀 Starting INEC data import from:', inecBasePath);

  const AppDataSource = new DataSource(dataSourceOptions);
  await AppDataSource.initialize();

  const stateRepo = AppDataSource.getRepository(State);
  const lgaRepo = AppDataSource.getRepository(Lga);
  const wardRepo = AppDataSource.getRepository(Ward);
  const puRepo = AppDataSource.getRepository(PollingUnit);

  let stats = {
    statesProcessed: 0,
    lgasProcessed: 0,
    wardsProcessed: 0,
    pollingUnitsProcessed: 0,
    errors: 0,
  };

  try {
    // Read states directory
    const statesDir = path.join(inecBasePath, 'states');
    if (!fs.existsSync(statesDir)) {
      throw new Error(`States directory not found: ${statesDir}`);
    }

    const stateDirs = fs.readdirSync(statesDir).filter(f => 
      fs.statSync(path.join(statesDir, f)).isDirectory()
    );

    console.log(`\n📊 Found ${stateDirs.length} states\n`);

    for (const stateDir of stateDirs) {
      try {
        // Extract state ID and name from directory name (e.g., "01-abia")
        const match = stateDir.match(/^(\d+)-(.+)$/);
        if (!match) continue;

        const [, stateId, stateName] = match;
        const stateNameUpper = stateName.toUpperCase();
        const stateCode = `NG-${normalizeCode(stateName)}`;

        console.log(`\n🏛️  Processing state: ${stateNameUpper} (ID: ${stateId})`);

        // Create or update state
        let state = await stateRepo.findOne({ where: { id: stateId } });
        if (!state) {
          state = stateRepo.create({
            id: stateId,
            code: stateCode,
            name: stateNameUpper,
          });
          await stateRepo.save(state);
          console.log(`   ✅ Created state: ${stateNameUpper}`);
        }
        stats.statesProcessed++;

        // Process LGAs
        const lgasDir = path.join(statesDir, stateDir, 'lgas');
        if (!fs.existsSync(lgasDir)) continue;

        const lgaDirs = fs.readdirSync(lgasDir).filter(f =>
          fs.statSync(path.join(lgasDir, f)).isDirectory()
        );

        for (const lgaDir of lgaDirs) {
          try {
            const lgaMatch = lgaDir.match(/^(\d+)-(.+)$/);
            if (!lgaMatch) continue;

            const [, lgaId, lgaName] = lgaMatch;
            const lgaNameUpper = lgaName.toUpperCase().replace(/-/g, ' ');
            const lgaCode = `${stateCode}-${normalizeCode(lgaName)}`;

            console.log(`   📍 Processing LGA: ${lgaNameUpper}`);

            // Create or update LGA
            let lga = await lgaRepo.findOne({ where: { id: lgaId } });
            if (!lga) {
              lga = lgaRepo.create({
                id: lgaId,
                code: lgaCode,
                name: lgaNameUpper,
                stateId: stateId,
              });
              await lgaRepo.save(lga);
            }
            stats.lgasProcessed++;

            // Process Wards
            const wardsDir = path.join(lgasDir, lgaDir, 'wards');
            if (!fs.existsSync(wardsDir)) continue;

            const wardDirs = fs.readdirSync(wardsDir).filter(f =>
              fs.statSync(path.join(wardsDir, f)).isDirectory()
            );

            for (const wardDir of wardDirs) {
              try {
                const wardMatch = wardDir.match(/^(\d+)-(.+)$/);
                if (!wardMatch) continue;

                const [, wardId, wardName] = wardMatch;
                const wardNameUpper = wardName.toUpperCase().replace(/-/g, ' ');
                const wardCode = `${lgaCode}-${normalizeCode(wardName)}`;

                console.log(`      🗳️  Processing Ward: ${wardNameUpper}`);

                // Create or update Ward
                let ward = await wardRepo.findOne({ where: { id: wardId } });
                if (!ward) {
                  ward = wardRepo.create({
                    id: wardId,
                    code: wardCode,
                    name: wardNameUpper,
                    lgaId: lgaId,
                  });
                  await wardRepo.save(ward);
                }
                stats.wardsProcessed++;

                // Process Polling Units
                const unitsFile = path.join(wardsDir, wardDir, 'units', 'index.json');
                if (!fs.existsSync(unitsFile)) continue;

                const unitsData = JSON.parse(fs.readFileSync(unitsFile, 'utf-8')) as INECPollingUnit[];

                for (const unit of unitsData) {
                  try {
                    const puCode = `${wardCode}-${unit.id}`;

                    // Check if already exists
                    let pollingUnit = await puRepo.findOne({ where: { id: unit.id } });

                    if (!pollingUnit) {
                      pollingUnit = puRepo.create({
                        id: unit.id,
                        code: puCode,
                        name: unit.name,
                        abbreviation: unit.abbreviation,
                        units: unit.units,
                        delimitation: unit.delimitation,
                        remark: unit.remark,
                        registrationAreaId: unit.registration_area_id,
                        preciseLocation: unit.precise_location,
                        wardId: wardId,
                        lgaId: lgaId,
                        stateId: stateId,
                        latitude: unit.location?.latitude || null,
                        longitude: unit.location?.longitude || null,
                        googlePlaceId: unit.location?.google_place_id || null,
                        formattedAddress: unit.location?.formatted_address || null,
                        googleMapUrl: unit.location?.google_map_url || null,
                        viewport: unit.location?.viewport || null,
                        geofenceM: 75,
                      });

                      // Set geometry using raw SQL
                      await puRepo.save(pollingUnit);

                      if (unit.location?.latitude && unit.location?.longitude) {
                        await AppDataSource.query(
                          `UPDATE polling_units 
                           SET geom = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography 
                           WHERE id = $3`,
                          [unit.location.longitude, unit.location.latitude, unit.id]
                        );
                      }

                      stats.pollingUnitsProcessed++;

                      if (stats.pollingUnitsProcessed % 100 === 0) {
                        console.log(`         ⏳ Processed ${stats.pollingUnitsProcessed} polling units...`);
                      }
                    }
                  } catch (err) {
                    console.error(`         ❌ Error processing unit ${unit.id}:`, err.message);
                    stats.errors++;
                  }
                }
              } catch (err) {
                console.error(`      ❌ Error processing ward ${wardDir}:`, err.message);
                stats.errors++;
              }
            }
          } catch (err) {
            console.error(`   ❌ Error processing LGA ${lgaDir}:`, err.message);
            stats.errors++;
          }
        }
      } catch (err) {
        console.error(`❌ Error processing state ${stateDir}:`, err.message);
        stats.errors++;
      }
    }

    console.log('\n' + '='.repeat(60));
    console.log('📊 IMPORT SUMMARY');
    console.log('='.repeat(60));
    console.log(`States:          ${stats.statesProcessed}`);
    console.log(`LGAs:            ${stats.lgasProcessed}`);
    console.log(`Wards:           ${stats.wardsProcessed}`);
    console.log(`Polling Units:   ${stats.pollingUnitsProcessed}`);
    console.log(`Errors:          ${stats.errors}`);
    console.log('='.repeat(60));

    // Verify coordinates
    const withCoords = await AppDataSource.query(
      `SELECT COUNT(*) as cnt FROM polling_units WHERE geom IS NOT NULL`
    );
    console.log(`\n✅ Polling units with coordinates: ${withCoords[0]?.cnt || 0}`);

    await AppDataSource.destroy();
  } catch (error) {
    console.error('❌ Import failed:', error);
    process.exit(1);
  }
}

// Run
const inecBasePath = process.argv[2] || './inec-polling-units';
console.log(`Using INEC data path: ${inecBasePath}\n`);

importINECData(inecBasePath).then(() => {
  console.log('\n✨ Import complete!');
  process.exit(0);
});
