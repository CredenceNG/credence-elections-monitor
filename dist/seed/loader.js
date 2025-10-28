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
        console.error('Usage: ts-node src/seed/loader.ts --file <path-to-json>');
        process.exit(1);
    }
    const jsonPath = path.resolve(process.cwd(), fileArg);
    const raw = fs.readFileSync(jsonPath, 'utf-8');
    const data = JSON.parse(raw);
    const ds = new typeorm_1.DataSource({ ...data_source_1.dataSourceOptions, synchronize: false });
    await ds.initialize();
    const statesRepo = ds.getRepository(state_entity_1.State);
    const lgaRepo = ds.getRepository(lga_entity_1.Lga);
    const wardRepo = ds.getRepository(ward_entity_1.Ward);
    const puRepo = ds.getRepository(polling_unit_entity_1.PollingUnit);
    let stateCount = 0, lgaCount = 0, wardCount = 0, puCount = 0;
    const states = Array.isArray(data) ? data : (Array.isArray(data.states) ? data.states : []);
    for (const s of states) {
        const stateName = s.name || s.state || s.State || 'UNKNOWN';
        const stateCode = s.code || s.state_code || codeLike('NG', stateName);
        await statesRepo.save({ code: stateCode, name: stateName });
        stateCount++;
        const lgas = s.lgas || s.LGAs || s.local_governments || [];
        for (const l of lgas) {
            const lgaName = l.name || l.lga || l.LGA || 'UNKNOWN';
            const lgaCode = l.code || l.lga_code || codeLike(stateCode, lgaName);
            await lgaRepo.save({ code: lgaCode, name: lgaName, stateCode });
            lgaCount++;
            const wards = l.wards || l.Wards || [];
            for (const w of wards) {
                const wardName = w.name || w.ward || 'UNKNOWN';
                const wardCode = w.code || w.ward_code || codeLike(lgaCode, wardName);
                await wardRepo.save({ code: wardCode, name: wardName, lgaCode });
                wardCount++;
                const pus = w.polling_units || w.pollingUnits || w.pus || [];
                for (const p of pus) {
                    const puName = p.name || p.polling_unit || p.pu || 'UNKNOWN';
                    const puCode = p.code || p.pu_code || codeLike(wardCode, puName);
                    const lat = (_b = (_a = p.latitude) !== null && _a !== void 0 ? _a : p.lat) !== null && _b !== void 0 ? _b : null;
                    const lon = (_d = (_c = p.longitude) !== null && _c !== void 0 ? _c : p.lon) !== null && _d !== void 0 ? _d : null;
                    const pu = puRepo.create({
                        code: puCode,
                        name: puName,
                        wardCode,
                        lgaCode,
                        stateCode,
                        geom: (lat != null && lon != null) ? `SRID=4326;POINT(${lon} ${lat})` : null,
                        geofenceM: 75
                    });
                    await puRepo.save(pu);
                    puCount++;
                }
            }
        }
    }
    console.log(JSON.stringify({ stateCount, lgaCount, wardCount, puCount }, null, 2));
    await ds.destroy();
}
main().catch(err => {
    console.error(err);
    process.exit(1);
});
