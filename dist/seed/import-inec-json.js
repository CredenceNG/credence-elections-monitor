"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const typeorm_1 = require("typeorm");
const data_source_1 = require("../data-source");
const state_entity_1 = require("../entities/state.entity");
const lga_entity_1 = require("../entities/lga.entity");
const ward_entity_1 = require("../entities/ward.entity");
const polling_unit_entity_1 = require("../entities/polling-unit.entity");
const fs = require("fs");
const path = require("path");
function normalizeCode(str) {
    return str.toUpperCase().trim().replace(/\s+/g, '-').replace(/[^\w-]/g, '');
}
async function importINECData(inecBasePath) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j;
    console.log('🚀 Starting INEC data import from:', inecBasePath);
    const AppDataSource = new typeorm_1.DataSource(data_source_1.dataSourceOptions);
    await AppDataSource.initialize();
    const stateRepo = AppDataSource.getRepository(state_entity_1.State);
    const lgaRepo = AppDataSource.getRepository(lga_entity_1.Lga);
    const wardRepo = AppDataSource.getRepository(ward_entity_1.Ward);
    const puRepo = AppDataSource.getRepository(polling_unit_entity_1.PollingUnit);
    let stats = {
        statesProcessed: 0,
        lgasProcessed: 0,
        wardsProcessed: 0,
        pollingUnitsProcessed: 0,
        errors: 0,
    };
    try {
        const statesDir = path.join(inecBasePath, 'states');
        if (!fs.existsSync(statesDir)) {
            throw new Error(`States directory not found: ${statesDir}`);
        }
        const stateDirs = fs.readdirSync(statesDir).filter(f => fs.statSync(path.join(statesDir, f)).isDirectory());
        console.log(`\n📊 Found ${stateDirs.length} states\n`);
        for (const stateDir of stateDirs) {
            try {
                const match = stateDir.match(/^(\d+)-(.+)$/);
                if (!match)
                    continue;
                const [, stateId, stateName] = match;
                const stateNameUpper = stateName.toUpperCase();
                const stateCode = `NG-${normalizeCode(stateName)}`;
                console.log(`\n🏛️  Processing state: ${stateNameUpper} (ID: ${stateId})`);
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
                const lgasDir = path.join(statesDir, stateDir, 'lgas');
                if (!fs.existsSync(lgasDir))
                    continue;
                const lgaDirs = fs.readdirSync(lgasDir).filter(f => fs.statSync(path.join(lgasDir, f)).isDirectory());
                for (const lgaDir of lgaDirs) {
                    try {
                        const lgaMatch = lgaDir.match(/^(\d+)-(.+)$/);
                        if (!lgaMatch)
                            continue;
                        const [, lgaId, lgaName] = lgaMatch;
                        const lgaNameUpper = lgaName.toUpperCase().replace(/-/g, ' ');
                        const lgaCode = `${stateCode}-${normalizeCode(lgaName)}`;
                        console.log(`   📍 Processing LGA: ${lgaNameUpper}`);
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
                        const wardsDir = path.join(lgasDir, lgaDir, 'wards');
                        if (!fs.existsSync(wardsDir))
                            continue;
                        const wardDirs = fs.readdirSync(wardsDir).filter(f => fs.statSync(path.join(wardsDir, f)).isDirectory());
                        for (const wardDir of wardDirs) {
                            try {
                                const wardMatch = wardDir.match(/^(\d+)-(.+)$/);
                                if (!wardMatch)
                                    continue;
                                const [, wardId, wardName] = wardMatch;
                                const wardNameUpper = wardName.toUpperCase().replace(/-/g, ' ');
                                const wardCode = `${lgaCode}-${normalizeCode(wardName)}`;
                                console.log(`      🗳️  Processing Ward: ${wardNameUpper}`);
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
                                const unitsFile = path.join(wardsDir, wardDir, 'units', 'index.json');
                                if (!fs.existsSync(unitsFile))
                                    continue;
                                const unitsData = JSON.parse(fs.readFileSync(unitsFile, 'utf-8'));
                                for (const unit of unitsData) {
                                    try {
                                        const puCode = `${wardCode}-${unit.id}`;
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
                                                latitude: ((_a = unit.location) === null || _a === void 0 ? void 0 : _a.latitude) || null,
                                                longitude: ((_b = unit.location) === null || _b === void 0 ? void 0 : _b.longitude) || null,
                                                googlePlaceId: ((_c = unit.location) === null || _c === void 0 ? void 0 : _c.google_place_id) || null,
                                                formattedAddress: ((_d = unit.location) === null || _d === void 0 ? void 0 : _d.formatted_address) || null,
                                                googleMapUrl: ((_e = unit.location) === null || _e === void 0 ? void 0 : _e.google_map_url) || null,
                                                viewport: ((_f = unit.location) === null || _f === void 0 ? void 0 : _f.viewport) || null,
                                                geofenceM: 75,
                                            });
                                            await puRepo.save(pollingUnit);
                                            if (((_g = unit.location) === null || _g === void 0 ? void 0 : _g.latitude) && ((_h = unit.location) === null || _h === void 0 ? void 0 : _h.longitude)) {
                                                await AppDataSource.query(`UPDATE polling_units 
                           SET geom = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography 
                           WHERE id = $3`, [unit.location.longitude, unit.location.latitude, unit.id]);
                                            }
                                            stats.pollingUnitsProcessed++;
                                            if (stats.pollingUnitsProcessed % 100 === 0) {
                                                console.log(`         ⏳ Processed ${stats.pollingUnitsProcessed} polling units...`);
                                            }
                                        }
                                    }
                                    catch (err) {
                                        console.error(`         ❌ Error processing unit ${unit.id}:`, err.message);
                                        stats.errors++;
                                    }
                                }
                            }
                            catch (err) {
                                console.error(`      ❌ Error processing ward ${wardDir}:`, err.message);
                                stats.errors++;
                            }
                        }
                    }
                    catch (err) {
                        console.error(`   ❌ Error processing LGA ${lgaDir}:`, err.message);
                        stats.errors++;
                    }
                }
            }
            catch (err) {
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
        const withCoords = await AppDataSource.query(`SELECT COUNT(*) as cnt FROM polling_units WHERE geom IS NOT NULL`);
        console.log(`\n✅ Polling units with coordinates: ${((_j = withCoords[0]) === null || _j === void 0 ? void 0 : _j.cnt) || 0}`);
        await AppDataSource.destroy();
    }
    catch (error) {
        console.error('❌ Import failed:', error);
        process.exit(1);
    }
}
const inecBasePath = process.argv[2] || './inec-polling-units';
console.log(`Using INEC data path: ${inecBasePath}\n`);
importINECData(inecBasePath).then(() => {
    console.log('\n✨ Import complete!');
    process.exit(0);
});
