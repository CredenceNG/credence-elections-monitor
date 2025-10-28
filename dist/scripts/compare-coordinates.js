#!/usr/bin/env ts-node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.compareCoordinates = compareCoordinates;
const typeorm_1 = require("typeorm");
const inec_polling_unit_entity_1 = require("../src/entities/inec-polling-unit.entity");
const polling_unit_entity_1 = require("../src/entities/polling-unit.entity");
const state_entity_1 = require("../src/entities/state.entity");
const lga_entity_1 = require("../src/entities/lga.entity");
async function compareCoordinates(state, lga) {
    var _a, _b, _c;
    const connection = await (0, typeorm_1.createConnection)({
        type: 'postgres',
        url: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/elex',
        entities: [inec_polling_unit_entity_1.InecPollingUnit, polling_unit_entity_1.PollingUnit, state_entity_1.State, lga_entity_1.Lga],
        synchronize: false,
        logging: false,
    });
    console.log('🔍 Comparing coordinates...\n');
    let query = `
    SELECT 
      pu.code,
      pu.name,
      s.name as state,
      l.name as lga,
      ST_Y(pu.geom::geometry) as pu_lat,
      ST_X(pu.geom::geometry) as pu_lon,
      ipu.latitude as inec_lat,
      ipu.longitude as inec_lon,
      ipu.scraped_at,
      CASE 
        WHEN pu.geom IS NOT NULL AND ipu.geom IS NOT NULL 
        THEN ST_Distance(pu.geom::geography, ipu.geom::geography)
        ELSE NULL
      END as distance_meters
    FROM polling_units pu
    LEFT JOIN inec_polling_units ipu ON pu.code = ipu.inec_code
    LEFT JOIN lgas l ON pu.lga_id = l.id
    LEFT JOIN states s ON l.state_id = s.id
    WHERE 1=1
  `;
    const params = [];
    let paramIdx = 1;
    if (state) {
        query += ` AND UPPER(s.name) = UPPER($${paramIdx})`;
        params.push(state);
        paramIdx++;
    }
    if (lga) {
        query += ` AND UPPER(l.name) = UPPER($${paramIdx})`;
        params.push(lga);
        paramIdx++;
    }
    query += ' ORDER BY pu.code';
    const rows = await connection.query(query, params);
    const results = [];
    const stats = {
        total: rows.length,
        match: 0,
        different: 0,
        missingExisting: 0,
        missingInec: 0,
        bothMissing: 0,
        needsScraping: 0,
        needsUpdate: 0,
    };
    for (const row of rows) {
        const existingValid = row.pu_lat !== null && row.pu_lon !== null &&
            row.pu_lat >= -90 && row.pu_lat <= 90 &&
            row.pu_lon >= -180 && row.pu_lon <= 180;
        const inecScraped = row.inec_lat !== null && row.inec_lon !== null;
        let status;
        if (!existingValid && !inecScraped) {
            status = 'BOTH_MISSING';
            stats.bothMissing++;
            stats.needsScraping++;
        }
        else if (!existingValid && inecScraped) {
            status = 'MISSING_EXISTING';
            stats.missingExisting++;
            stats.needsUpdate++;
        }
        else if (existingValid && !inecScraped) {
            status = 'MISSING_INEC';
            stats.missingInec++;
            stats.needsScraping++;
        }
        else {
            const distance = parseFloat(row.distance_meters || '0');
            if (distance < 100) {
                status = 'MATCH';
                stats.match++;
            }
            else {
                status = 'DIFFERENT';
                stats.different++;
                stats.needsUpdate++;
            }
        }
        results.push({
            code: row.code,
            name: row.name,
            state: row.state,
            lga: row.lga,
            existing: {
                lat: row.pu_lat,
                lon: row.pu_lon,
                valid: existingValid,
            },
            inec: {
                lat: row.inec_lat,
                lon: row.inec_lon,
                scraped: inecScraped,
            },
            distance: row.distance_meters,
            status,
        });
    }
    await connection.close();
    console.log('📊 Summary:');
    console.log(`   Total: ${stats.total}`);
    console.log(`   ✅ Match (< 100m): ${stats.match}`);
    console.log(`   ⚠️  Different (> 100m): ${stats.different}`);
    console.log(`   ❌ Missing existing coords: ${stats.missingExisting}`);
    console.log(`   🔍 Missing INEC data: ${stats.missingInec}`);
    console.log(`   💀 Both missing: ${stats.bothMissing}`);
    console.log(`\n📝 Action Items:`);
    console.log(`   📡 Need scraping: ${stats.needsScraping}`);
    console.log(`   🔄 Need update: ${stats.needsUpdate}`);
    const byStatus = {};
    results.forEach(r => {
        if (!byStatus[r.status])
            byStatus[r.status] = [];
        byStatus[r.status].push(r);
    });
    if (((_a = byStatus['BOTH_MISSING']) === null || _a === void 0 ? void 0 : _a.length) > 0) {
        console.log(`\n🚨 BOTH MISSING (${byStatus['BOTH_MISSING'].length}):`);
        byStatus['BOTH_MISSING'].slice(0, 10).forEach(r => {
            console.log(`   ${r.code} - ${r.name}`);
        });
        if (byStatus['BOTH_MISSING'].length > 10) {
            console.log(`   ... and ${byStatus['BOTH_MISSING'].length - 10} more`);
        }
    }
    if (((_b = byStatus['DIFFERENT']) === null || _b === void 0 ? void 0 : _b.length) > 0) {
        console.log(`\n⚠️  DIFFERENT COORDINATES (${byStatus['DIFFERENT'].length}):`);
        byStatus['DIFFERENT'].slice(0, 10).forEach(r => {
            var _a, _b, _c, _d;
            console.log(`   ${r.code}`);
            console.log(`      Existing: ${(_a = r.existing.lat) === null || _a === void 0 ? void 0 : _a.toFixed(5)}, ${(_b = r.existing.lon) === null || _b === void 0 ? void 0 : _b.toFixed(5)}`);
            console.log(`      INEC:     ${(_c = r.inec.lat) === null || _c === void 0 ? void 0 : _c.toFixed(5)}, ${(_d = r.inec.lon) === null || _d === void 0 ? void 0 : _d.toFixed(5)}`);
            console.log(`      Distance: ${r.distance ? (r.distance / 1000).toFixed(2) + ' km' : 'N/A'}`);
        });
        if (byStatus['DIFFERENT'].length > 10) {
            console.log(`   ... and ${byStatus['DIFFERENT'].length - 10} more`);
        }
    }
    if (((_c = byStatus['MISSING_INEC']) === null || _c === void 0 ? void 0 : _c.length) > 0) {
        console.log(`\n🔍 NEED SCRAPING (${byStatus['MISSING_INEC'].length}):`);
        byStatus['MISSING_INEC'].slice(0, 20).forEach(r => {
            console.log(`   ${r.code}`);
        });
        if (byStatus['MISSING_INEC'].length > 20) {
            console.log(`   ... and ${byStatus['MISSING_INEC'].length - 20} more`);
        }
    }
    if (stats.needsScraping > 0) {
        const fs = require('fs');
        const scrapeCodes = results
            .filter(r => r.status === 'MISSING_INEC' || r.status === 'BOTH_MISSING')
            .map(r => r.code);
        const filename = state && lga
            ? `scrape-${state}-${lga}.txt`.toLowerCase()
            : 'scrape-needed.txt';
        fs.writeFileSync(filename, scrapeCodes.join('\n'));
        console.log(`\n📄 Scraping list saved to: ${filename}`);
        console.log(`   Run: npm run scrape:inec:batch -- --codes=${filename}`);
    }
    return { results, stats };
}
async function main() {
    const args = process.argv.slice(2);
    const params = {};
    args.forEach(arg => {
        const [key, value] = arg.split('=');
        params[key.replace('--', '')] = value;
    });
    if (!params['state'] && !params['lga']) {
        console.log(`
Compare Coordinates Tool

Usage:
  npm run compare:coords -- --state=BAUCHI --lga=GAMAWA
  npm run compare:coords -- --state=KOGI
  npm run compare:coords -- --report=full

Compares coordinates between existing database and scraped INEC data.
Generates a list of polling units that need scraping.
    `);
        process.exit(1);
    }
    try {
        await compareCoordinates(params['state'], params['lga']);
    }
    catch (error) {
        console.error('❌ Error:', error.message);
        process.exit(1);
    }
}
if (require.main === module) {
    main().catch(console.error);
}
