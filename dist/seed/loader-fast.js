"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const fs = require("fs");
const path = require("path");
const typeorm_1 = require("typeorm");
const data_source_1 = require("../data-source");
const state_entity_1 = require("../entities/state.entity");
const lga_entity_1 = require("../entities/lga.entity");
const ward_entity_1 = require("../entities/ward.entity");
const polling_unit_entity_1 = require("../entities/polling-unit.entity");
function slugify(input) {
    return input.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}
function codeLike(prefix, name) {
    return `${prefix}-${slugify(name)}`.toUpperCase();
}
async function main() {
    var _a, _b, _c, _d;
    const argFileIdx = process.argv.findIndex(a => a === '--file');
    const fileArg = argFileIdx > -1 ? process.argv[argFileIdx + 1] : undefined;
    if (!fileArg) {
        console.error('Usage: ts-node src/seed/loader-fast.ts --file <path-to-json>');
        process.exit(1);
    }
    const jsonPath = path.resolve(process.cwd(), fileArg);
    const raw = fs.readFileSync(jsonPath, 'utf-8');
    const data = JSON.parse(raw);
    const ds = new typeorm_1.DataSource({ ...data_source_1.dataSourceOptions, synchronize: false });
    await ds.initialize();
    let stateCount = 0, lgaCount = 0, wardCount = 0, puCount = 0;
    const states = Array.isArray(data) ? data : (Array.isArray(data.states) ? data.states : []);
    console.log(`Processing ${states.length} states...`);
    const stateEntities = [];
    const lgaEntities = [];
    const wardEntities = [];
    const puEntities = [];
    for (const s of states) {
        const stateName = s.name || s.state || s.State || 'UNKNOWN';
        const stateCode = s.code || s.state_code || codeLike('NG', stateName);
        stateEntities.push({ code: stateCode, name: stateName });
        stateCount++;
        const lgas = s.lgas || s.LGAs || s.local_governments || [];
        for (const l of lgas) {
            const lgaName = l.name || l.lga || l.LGA || 'UNKNOWN';
            const lgaCode = l.code || l.lga_code || codeLike(stateCode, lgaName);
            lgaEntities.push({ code: lgaCode, name: lgaName, stateCode });
            lgaCount++;
            const wards = l.wards || l.Wards || [];
            for (const w of wards) {
                const wardName = w.name || w.ward || 'UNKNOWN';
                const wardCode = w.code || w.ward_code || codeLike(lgaCode, wardName);
                wardEntities.push({ code: wardCode, name: wardName, lgaCode });
                wardCount++;
                const pus = w.polling_units || w.pollingUnits || w.pus || [];
                for (const p of pus) {
                    const puName = typeof p === 'string' ? p : (p.name || p.polling_unit || p.pu || 'UNKNOWN');
                    const puCode = typeof p === 'string' ? codeLike(wardCode, p) : (p.code || p.pu_code || codeLike(wardCode, puName));
                    const lat = typeof p === 'object' ? ((_b = (_a = p.latitude) !== null && _a !== void 0 ? _a : p.lat) !== null && _b !== void 0 ? _b : null) : null;
                    const lon = typeof p === 'object' ? ((_d = (_c = p.longitude) !== null && _c !== void 0 ? _c : p.lon) !== null && _d !== void 0 ? _d : null) : null;
                    puEntities.push({
                        code: puCode,
                        name: puName,
                        wardCode,
                        lgaCode,
                        stateCode,
                        geom: (lat != null && lon != null) ? `SRID=4326;POINT(${lon} ${lat})` : null,
                        geofenceM: 75
                    });
                    puCount++;
                }
            }
        }
    }
    console.log(`Collected: ${stateCount} states, ${lgaCount} LGAs, ${wardCount} wards, ${puCount} polling units`);
    console.log('Starting batch inserts (ignoring duplicates)...');
    const BATCH_SIZE = 500;
    console.log('Inserting states...');
    await ds.createQueryBuilder()
        .insert()
        .into(state_entity_1.State)
        .values(stateEntities)
        .orIgnore()
        .execute();
    console.log('Inserting LGAs...');
    await ds.createQueryBuilder()
        .insert()
        .into(lga_entity_1.Lga)
        .values(lgaEntities)
        .orIgnore()
        .execute();
    console.log('Inserting wards...');
    await ds.createQueryBuilder()
        .insert()
        .into(ward_entity_1.Ward)
        .values(wardEntities)
        .orIgnore()
        .execute();
    console.log('Inserting polling units in batches (with conflict handling)...');
    const puRepo = ds.getRepository(polling_unit_entity_1.PollingUnit);
    for (let i = 0; i < puEntities.length; i += BATCH_SIZE) {
        const batch = puEntities.slice(i, i + BATCH_SIZE);
        await ds.createQueryBuilder()
            .insert()
            .into(polling_unit_entity_1.PollingUnit)
            .values(batch)
            .orIgnore()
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
