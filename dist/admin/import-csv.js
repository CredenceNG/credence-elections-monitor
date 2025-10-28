"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const fs = require("fs");
const path = require("path");
const sync_1 = require("csv-parse/sync");
const typeorm_1 = require("typeorm");
const data_source_1 = require("../data-source");
const state_entity_1 = require("../entities/state.entity");
const lga_entity_1 = require("../entities/lga.entity");
const ward_entity_1 = require("../entities/ward.entity");
const polling_unit_entity_1 = require("../entities/polling-unit.entity");
function num(v) { const n = v ? parseFloat(v) : NaN; return isFinite(n) ? n : undefined; }
async function main() {
    const idx = process.argv.indexOf('--file');
    if (idx < 0) {
        console.error('Usage: ts-node src/admin/import-csv.ts --file <csvpath>');
        process.exit(1);
    }
    const file = path.resolve(process.cwd(), process.argv[idx + 1]);
    const text = fs.readFileSync(file, 'utf-8');
    const rows = (0, sync_1.parse)(text, { columns: true, skip_empty_lines: true, trim: true });
    const ds = new typeorm_1.DataSource({ ...data_source_1.dataSourceOptions, synchronize: false });
    await ds.initialize();
    const states = ds.getRepository(state_entity_1.State);
    const lgas = ds.getRepository(lga_entity_1.Lga);
    const wards = ds.getRepository(ward_entity_1.Ward);
    const pus = ds.getRepository(polling_unit_entity_1.PollingUnit);
    let sc = 0, lc = 0, wc = 0, pc = 0;
    for (const r of rows) {
        const state_code = r.state_code || r.StateCode || r.stateCode;
        const state_name = r.state_name || r.State || r.state;
        if (state_code && state_name) {
            await states.save({ code: state_code, name: state_name });
            sc++;
        }
        const lga_code = r.lga_code || r.LgaCode || r.lgaCode;
        const lga_name = r.lga_name || r.LGA || r.lga;
        if (lga_code && lga_name && state_code) {
            await lgas.save({ code: lga_code, name: lga_name, stateCode: state_code });
            lc++;
        }
        const ward_code = r.ward_code || r.WardCode || r.wardCode;
        const ward_name = r.ward_name || r.Ward || r.ward;
        if (ward_code && ward_name && lga_code) {
            await wards.save({ code: ward_code, name: ward_name, lgaCode: lga_code });
            wc++;
        }
        const pu_code = r.pu_code || r.PUCode || r.puCode;
        const pu_name = r.pu_name || r.PUName || r.puName;
        const lat = num(r.latitude || r.lat);
        const lon = num(r.longitude || r.lon);
        if (pu_code && pu_name && ward_code && lga_code && state_code) {
            await pus.save(pus.create({
                code: pu_code,
                name: pu_name,
                wardCode: ward_code,
                lgaCode: lga_code,
                stateCode: state_code,
                geom: (lat != undefined && lon != undefined) ? `SRID=4326;POINT(${lon} ${lat})` : null,
                geofenceM: parseInt(r.geofence_m || '75', 10) || 75
            }));
            pc++;
        }
    }
    console.log(JSON.stringify({ states: sc, lgas: lc, wards: wc, polling_units: pc }, null, 2));
    await ds.destroy();
}
main().catch(e => { console.error(e); process.exit(1); });
