"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const typeorm_1 = require("typeorm");
const fs_1 = require("fs");
const state_entity_1 = require("../entities/state.entity");
const lga_entity_1 = require("../entities/lga.entity");
const ward_entity_1 = require("../entities/ward.entity");
const polling_unit_entity_1 = require("../entities/polling-unit.entity");
function slugify(text) {
    return text
        .toString()
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '-')
        .replace(/[^\w\-]+/g, '')
        .replace(/\-\-+/g, '-');
}
async function seedSingleState(filePath) {
    var _a, _b, _c, _d, _e, _f, _g;
    const ds = new typeorm_1.DataSource({
        type: 'postgres',
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '5432'),
        username: process.env.DB_USERNAME || 'postgres',
        password: process.env.DB_PASSWORD || 'postgres',
        database: process.env.DB_DATABASE || 'elex',
        entities: [state_entity_1.State, lga_entity_1.Lga, ward_entity_1.Ward, polling_unit_entity_1.PollingUnit],
        synchronize: false,
    });
    await ds.initialize();
    console.log('✅ Database connected');
    try {
        const rawData = (0, fs_1.readFileSync)(filePath, 'utf-8');
        const data = JSON.parse(rawData);
        const stateEntities = [];
        const lgaEntities = [];
        const wardEntities = [];
        const puEntities = [];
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
                        let puName;
                        let latStr;
                        let lonStr;
                        if (typeof pu === 'string') {
                            puName = pu;
                            latStr = null;
                            lonStr = null;
                        }
                        else {
                            puName = pu.name || pu.polling_unit;
                            latStr = (_b = (_a = pu.latitude) !== null && _a !== void 0 ? _a : pu.lat) !== null && _b !== void 0 ? _b : (_c = pu.location) === null || _c === void 0 ? void 0 : _c.lat;
                            lonStr = (_f = (_e = (_d = pu.longitude) !== null && _d !== void 0 ? _d : pu.lon) !== null && _e !== void 0 ? _e : pu.lng) !== null && _f !== void 0 ? _f : (_g = pu.location) === null || _g === void 0 ? void 0 : _g.lng;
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
        if (stateEntities.length > 0) {
            console.log('Inserting states...');
            await ds.createQueryBuilder()
                .insert()
                .into(state_entity_1.State)
                .values(stateEntities)
                .orIgnore()
                .execute();
        }
        if (lgaEntities.length > 0) {
            console.log('Inserting LGAs...');
            await ds.createQueryBuilder()
                .insert()
                .into(lga_entity_1.Lga)
                .values(lgaEntities)
                .orIgnore()
                .execute();
        }
        if (wardEntities.length > 0) {
            console.log('Inserting wards...');
            await ds.createQueryBuilder()
                .insert()
                .into(ward_entity_1.Ward)
                .values(wardEntities)
                .orIgnore()
                .execute();
        }
        if (puEntities.length > 0) {
            console.log('Inserting polling units...');
            await ds.createQueryBuilder()
                .insert()
                .into(polling_unit_entity_1.PollingUnit)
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
    }
    catch (error) {
        console.error('❌ Seed failed:', error);
        throw error;
    }
    finally {
        await ds.destroy();
    }
}
const args = process.argv.slice(2);
const fileIndex = args.indexOf('--file');
const filePath = fileIndex >= 0 ? args[fileIndex + 1] : './data/kogi-state-sample.json';
seedSingleState(filePath).catch(console.error);
