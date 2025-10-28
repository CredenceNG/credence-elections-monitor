"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.syncCoordinates = syncCoordinates;
const axios_1 = require("axios");
const sync_1 = require("csv-parse/sync");
const data_source_1 = require("../data-source");
const typeorm_1 = require("typeorm");
const polling_unit_entity_1 = require("../entities/polling-unit.entity");
const Levenshtein = require("levenshtein");
const INEC_CSV_URL = 'https://raw.githubusercontent.com/mykeels/inec-polling-units/refs/heads/master/polling-units.csv';
const COORDINATE_BOUNDS = {
    minLat: 2.0,
    maxLat: 15.0,
    minLon: -2.0,
    maxLon: 16.0,
};
function isValidCoordinate(lat, lon) {
    return (!isNaN(lat) &&
        !isNaN(lon) &&
        lat >= COORDINATE_BOUNDS.minLat &&
        lat <= COORDINATE_BOUNDS.maxLat &&
        lon >= COORDINATE_BOUNDS.minLon &&
        lon <= COORDINATE_BOUNDS.maxLon);
}
function normalize(str) {
    return str
        .toLowerCase()
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/[^\w\s]/g, '');
}
function calculateSimilarity(str1, str2) {
    const norm1 = normalize(str1);
    const norm2 = normalize(str2);
    if (norm1 === norm2)
        return 1.0;
    const maxLen = Math.max(norm1.length, norm2.length);
    if (maxLen === 0)
        return 1.0;
    const distance = Levenshtein.default(norm1, norm2);
    return 1 - distance / maxLen;
}
async function findBestMatch(record, repo) {
    const puCodeMatch = record.name.match(/\b([A-Z0-9]{4,})\b/);
    if (puCodeMatch) {
        const pu = await repo.findOne({
            where: { code: puCodeMatch[1] },
        });
        if (pu)
            return { pu, similarity: 1.0 };
    }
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
    if (candidates.length === 0)
        return null;
    let bestMatch = null;
    let bestSimilarity = 0.6;
    for (const candidate of candidates) {
        const similarity = calculateSimilarity(record.name, candidate.name);
        if (similarity > bestSimilarity) {
            bestSimilarity = similarity;
            bestMatch = candidate;
        }
    }
    return bestMatch ? { pu: bestMatch, similarity: bestSimilarity } : null;
}
function toPostGISGeometry(lat, lon) {
    return `SRID=4326;POINT(${lon} ${lat})`;
}
async function syncCoordinates() {
    var _a;
    const stats = {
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
        const AppDataSource = new typeorm_1.DataSource(data_source_1.dataSourceOptions);
        if (!AppDataSource.isInitialized) {
            await AppDataSource.initialize();
        }
        const puRepo = AppDataSource.getRepository(polling_unit_entity_1.PollingUnit);
        console.log(`📥 Downloading from: ${INEC_CSV_URL}`);
        const response = await axios_1.default.get(INEC_CSV_URL, {
            timeout: 30000,
        });
        const records = (0, sync_1.parse)(response.data, {
            columns: true,
            skip_empty_lines: true,
        });
        stats.totalRecords = records.length;
        console.log(`✅ Downloaded ${records.length} records from INEC CSV\n`);
        const coordinateSet = new Set();
        const seenCoordinates = new Map();
        for (let i = 0; i < records.length; i++) {
            const record = records[i];
            if (!record['location.latitude'] || !record['location.longitude']) {
                stats.emptyCoordinates++;
                continue;
            }
            const lat = parseFloat(record['location.latitude']);
            const lon = parseFloat(record['location.longitude']);
            if (!isValidCoordinate(lat, lon)) {
                stats.invalidCoordinates++;
                console.log(`⚠️  Invalid coordinates for "${record.name}": [${lat}, ${lon}]`);
                continue;
            }
            const coordKey = `${lat},${lon}`;
            if (coordinateSet.has(coordKey)) {
                stats.duplicateCoordinates++;
                seenCoordinates.set(coordKey, (seenCoordinates.get(coordKey) || 1) + 1);
            }
            coordinateSet.add(coordKey);
            const match = await findBestMatch(record, puRepo);
            if (!match) {
                stats.notMatched++;
                if (stats.notMatched <= 5) {
                    console.log(`❌ No match found for: "${record.name}" (${record.ward_name}, ${record.local_government_name})`);
                }
                continue;
            }
            if (match.similarity < 0.75) {
                console.log(`⚠️  Low-confidence match (${(match.similarity * 100).toFixed(1)}%) for: "${record.name}" → "${match.pu.name}"`);
            }
            const geom = toPostGISGeometry(lat, lon);
            match.pu.geom = geom;
            await puRepo.save(match.pu);
            stats.matched++;
            stats.updated++;
            if ((i + 1) % 1000 === 0) {
                console.log(`  Processed ${i + 1}/${records.length} records...`);
            }
        }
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
        if (seenCoordinates.size > 0) {
            console.log(`\n🔍 Duplicate Coordinate Groups:`);
            for (const [coord, count] of Array.from(seenCoordinates.entries()).sort((a, b) => b[1] - a[1])) {
                if (count > 1) {
                    console.log(`  [${coord}]: ${count} polling units`);
                }
            }
        }
        const successRate = ((stats.matched / stats.totalRecords) * 100).toFixed(1);
        console.log(`\n✨ Coverage: ${successRate}% of polling units now have coordinates`);
        const withCoordinatesResult = await puRepo.query('SELECT COUNT(*) as cnt FROM polling_units WHERE geom IS NOT NULL');
        const withCoordinates = ((_a = withCoordinatesResult[0]) === null || _a === void 0 ? void 0 : _a.cnt) || 0;
        console.log(`\n📍 Polling Units with Coordinates in DB: ${withCoordinates}`);
    }
    catch (error) {
        console.error('❌ Sync failed:', error.message);
        stats.errors.push(error.message);
        process.exit(1);
    }
}
if (require.main === module) {
    syncCoordinates().then(() => {
        console.log('\n✅ Done!');
        process.exit(0);
    });
}
