import { DataSource } from 'typeorm';
import { readFileSync } from 'fs';
import { State } from '../entities/state.entity';
import { Lga } from '../entities/lga.entity';
import { Ward } from '../entities/ward.entity';
import { PollingUnit } from '../entities/polling-unit.entity';

function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-');
}

async function seedSingleState(filePath: string) {
  const ds = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_DATABASE || 'elex',
    entities: [State, LGA, Ward, PollingUnit],
    synchronize: false,
  });

  await ds.initialize();
  console.log('✅ Database connected');

  try {
    const rawData = readFileSync(filePath, 'utf-8');
    const data = JSON.parse(rawData);

    const stateEntities: any[] = [];
    const lgaEntities: any[] = [];
    const wardEntities: any[] = [];
    const puEntities: any[] = [];

    for (const stateData of data) {
      const stateName = stateData.state || stateData.name || stateData.State;
      const stateCode = stateData.state_code || stateData.code || `NG-${slugify(stateName)}`.toUpperCase();

      stateEntities.push({
        code: stateCode,
        name: stateName,
      });

      const lgas = stateData.lgas || stateData.LGAs || stateData.local_governments || [];
      for (const lgaData of lgas) {
        const lgaName = lgaData.lga || lgaData.name || lgaData.LGA;
        const lgaCode = lgaData.lga_code || lgaData.code || `${stateCode}-${slugify(lgaName)}`.toUpperCase();

        lgaEntities.push({
          code: lgaCode,
          name: lgaName,
          stateCode,
        });

        const wards = lgaData.wards || lgaData.Wards || [];
        for (const wardData of wards) {
          const wardName = wardData.ward || wardData.name;
          const wardCode = wardData.ward_code || wardData.code || `${lgaCode}-${slugify(wardName)}`.toUpperCase();

          wardEntities.push({
            code: wardCode,
            name: wardName,
            lgaCode,
            stateCode,
          });

          const pus = wardData.polling_units || wardData.pollingUnits || wardData.pus || [];
          for (const pu of pus) {
            let puName: string;
            let latStr: any;
            let lonStr: any;

            if (typeof pu === 'string') {
              puName = pu;
              latStr = null;
              lonStr = null;
            } else {
              puName = pu.name || pu.polling_unit;
              latStr = pu.latitude ?? pu.lat ?? pu.location?.lat;
              lonStr = pu.longitude ?? pu.lon ?? pu.lng ?? pu.location?.lng;
            }

            const puCode = pu.code || `${wardCode}-${slugify(puName)}`.toUpperCase();

            const lat = latStr != null ? parseFloat(String(latStr)) : NaN;
            const lon = lonStr != null ? parseFloat(String(lonStr)) : NaN;

            const geom = (isFinite(lat) && isFinite(lon))
              ? `SRID=4326;POINT(${lon} ${lat})`
              : null;

            puEntities.push({
              code: puCode,
              name: puName,
              wardCode,
              lgaCode,
              stateCode,
              geom,
              geofenceM: 75,
            });
          }
        }
      }
    }

    console.log(`\nCollected: ${stateEntities.length} states, ${lgaEntities.length} LGAs, ${wardEntities.length} wards, ${puEntities.length} polling units\n`);

    // Insert with conflict handling
    if (stateEntities.length > 0) {
      console.log('Inserting states...');
      await ds.createQueryBuilder()
        .insert()
        .into(State)
        .values(stateEntities)
        .orIgnore()
        .execute();
    }

    if (lgaEntities.length > 0) {
      console.log('Inserting LGAs...');
      await ds.createQueryBuilder()
        .insert()
        .into(LGA)
        .values(lgaEntities)
        .orIgnore()
        .execute();
    }

    if (wardEntities.length > 0) {
      console.log('Inserting wards...');
      await ds.createQueryBuilder()
        .insert()
        .into(Ward)
        .values(wardEntities)
        .orIgnore()
        .execute();
    }

    if (puEntities.length > 0) {
      console.log('Inserting polling units...');
      await ds.createQueryBuilder()
        .insert()
        .into(PollingUnit)
        .values(puEntities)
        .orIgnore()
        .execute();
    }

    console.log('\n✅ Seed complete!');
    console.log(JSON.stringify({
      stateCount: stateEntities.length,
      lgaCount: lgaEntities.length,
      wardCount: wardEntities.length,
      puCount: puEntities.length,
    }, null, 2));

  } catch (error) {
    console.error('❌ Seed failed:', error);
    throw error;
  } finally {
    await ds.destroy();
  }
}

const args = process.argv.slice(2);
const fileIndex = args.indexOf('--file');
const filePath = fileIndex >= 0 ? args[fileIndex + 1] : './data/kogi-state-sample.json';

seedSingleState(filePath).catch(console.error);
