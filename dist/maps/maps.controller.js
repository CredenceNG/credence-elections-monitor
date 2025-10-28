"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MapsController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const polling_unit_entity_1 = require("../entities/polling-unit.entity");
const incident_entity_1 = require("../entities/incident.entity");
const fs = require("fs");
const path = require("path");
function fc(features) { return { type: 'FeatureCollection', features }; }
function pointFeature(id, lon, lat, properties = {}) {
    return { type: 'Feature', id, geometry: { type: 'Point', coordinates: [lon, lat] }, properties };
}
let MapsController = class MapsController {
    constructor(pus, incidents) {
        this.pus = pus;
        this.incidents = incidents;
    }
    async pusGeo(stateId, stateCode, lgaId, lgaCode, wardId, wardCode, within, limit = 1000) {
        let sql = `
      SELECT pu.id, pu.code, pu.name, pu.ward_id, pu.lga_id, pu.state_id,
             w.code as ward_code, l.code as lga_code, s.code as state_code,
             ST_AsText(pu.geom) as geom_text
      FROM polling_units pu
      LEFT JOIN wards w ON pu.ward_id = w.id
      LEFT JOIN lgas l ON pu.lga_id = l.id
      LEFT JOIN states s ON pu.state_id = s.id
      WHERE pu.geom IS NOT NULL
    `;
        const params = [];
        let paramIndex = 1;
        if (stateId) {
            sql += ` AND pu.state_id = $${paramIndex++}`;
            params.push(stateId);
        }
        if (stateCode) {
            sql += ` AND s.code = $${paramIndex++}`;
            params.push(stateCode);
        }
        if (lgaId) {
            sql += ` AND pu.lga_id = $${paramIndex++}`;
            params.push(lgaId);
        }
        if (lgaCode) {
            sql += ` AND l.code = $${paramIndex++}`;
            params.push(lgaCode);
        }
        if (wardId) {
            sql += ` AND pu.ward_id = $${paramIndex++}`;
            params.push(wardId);
        }
        if (wardCode) {
            sql += ` AND w.code = $${paramIndex++}`;
            params.push(wardCode);
        }
        if (within) {
            const [lat, lon, radius] = within.split(',').map((s) => parseFloat(s));
            sql += ` AND ST_DWithin(pu.geom, ST_SetSRID(ST_MakePoint($${paramIndex++},$${paramIndex++}),4326)::geography, $${paramIndex++})`;
            params.push(lon, lat, radius);
        }
        sql += ` LIMIT $${paramIndex}`;
        params.push(limit);
        const rows = await this.pus.query(sql, params);
        const feats = rows.map((r) => {
            if (!r.geom_text)
                return null;
            const match = /POINT\(([-0-9\.]+)\s+([-0-9\.]+)\)/.exec(r.geom_text);
            const lon = match ? parseFloat(match[1]) : undefined;
            const lat = match ? parseFloat(match[2]) : undefined;
            return (lon != undefined && lat != undefined) ? pointFeature(r.code, lon, lat, { name: r.name, ward_code: r.ward_code, lga_code: r.lga_code, state_code: r.state_code }) : null;
        }).filter(Boolean);
        return fc(feats);
    }
    async incidentsGeo(since, severity, lgaCode, bbox, limit = 2000) {
        const qb = this.incidents.createQueryBuilder('i').where('1=1');
        if (since)
            qb.andWhere('i.server_ts >= :since', { since });
        if (severity)
            qb.andWhere('i.severity = :sev', { sev: severity });
        if (lgaCode)
            qb.andWhere('i.lga_code = :lga', { lga: lgaCode });
        if (bbox) {
            const [minLon, minLat, maxLon, maxLat] = bbox.split(',').map(parseFloat);
            qb.andWhere("i.coords IS NOT NULL AND ST_Within(i.coords, ST_MakeEnvelope(:minLon,:minLat,:maxLon,:maxLat,4326))", { minLon, minLat, maxLon, maxLat });
        }
        qb.orderBy('i.server_ts', 'DESC').limit(limit);
        const rows = await qb.getMany();
        const feats = rows.map((r) => {
            const m = r;
            const text = m.coords || '';
            const match = /POINT\(([-0-9\.]+)\s+([-0-9\.]+)\)/.exec(text);
            if (!match)
                return null;
            const lon = parseFloat(match[1]);
            const lat = parseFloat(match[2]);
            return pointFeature(r.id, lon, lat, { pu_code: r.puCode, severity: r.severity, category: r.category, ts: r.server_ts });
        }).filter(Boolean);
        return fc(feats);
    }
    async incidentsHeat(since, lgaCode, limit = 5000) {
        const qb = this.incidents.createQueryBuilder('i').where('i.coords IS NOT NULL');
        if (since)
            qb.andWhere('i.server_ts >= :since', { since });
        if (lgaCode)
            qb.andWhere('i.lga_code = :lga', { lga: lgaCode });
        qb.orderBy('i.server_ts', 'DESC').limit(limit);
        const rows = await qb.getMany();
        const points = rows.map((r) => {
            const match = /POINT\(([-0-9\.]+)\s+([-0-9\.]+)\)/.exec(r.coords || '');
            if (!match)
                return null;
            const lon = parseFloat(match[1]);
            const lat = parseFloat(match[2]);
            const intensity = (r.severity === 'critical') ? 1.0 : (r.severity === 'high' ? 0.7 : 0.4);
            return { lat, lon, intensity };
        }).filter(Boolean);
        return { points };
    }
    async checkinsGeo(since, userId, puCode, limit = 2000) {
        const repo = this.checkinsRepo || null;
        const qb = this.incidents.manager.createQueryBuilder().select('*').from('checkins', 'c').orderBy('c.server_ts', 'DESC').limit(limit);
        if (since)
            qb.where('c.server_ts >= :since', { since });
        if (userId)
            qb.andWhere('c.user_id = :u', { u: userId });
        if (puCode)
            qb.andWhere('c.pu_code = :p', { p: puCode });
        const rows = await qb.getRawMany();
        const feats = rows.map(r => {
            const match = /POINT\(([-0-9\.]+)\s+([-0-9\.]+)\)/.exec(r.coords || '');
            if (!match)
                return null;
            const lon = parseFloat(match[1]);
            const lat = parseFloat(match[2]);
            return { type: 'Feature', id: r.id, geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { pu_code: r.pu_code, user_id: r.user_id, ts: r.server_ts, notes: r.notes } };
        }).filter(Boolean);
        return { type: 'FeatureCollection', features: feats };
    }
    async resultsGeo(since, status, lgaCode, limit = 2000) {
        const qb = this.pus.createQueryBuilder('pu')
            .innerJoin("results", "r", "r.pu_code = pu.code")
            .addSelect(["r.id AS rid", "r.status AS rstatus", "r.server_ts AS rts", "r.tallies AS rtallies", "pu.code AS pucode", "pu.name AS puname", "pu.geom AS pugeom", "pu.lga_code AS pulga", "pu.state_code AS pustate"]);
        if (since)
            qb.where('r.server_ts >= :since', { since });
        if (status)
            qb.andWhere('r.status = :s', { s: status });
        if (lgaCode)
            qb.andWhere('pu.lga_code = :l', { l: lgaCode });
        qb.orderBy('r.server_ts', 'DESC').limit(limit);
        const rows = await qb.getRawMany();
        const feats = rows.map(r => {
            const match = /POINT\(([-0-9\.]+)\s+([-0-9\.]+)\)/.exec(r.pugeom || '');
            if (!match)
                return null;
            const lon = parseFloat(match[1]);
            const lat = parseFloat(match[2]);
            return { type: 'Feature', id: r.rid, geometry: { type: 'Point', coordinates: [lon, lat] },
                properties: { status: r.rstatus, ts: r.rts, pu_code: r.pucode, pu_name: r.puname, tallies: r.rtallies } };
        }).filter(Boolean);
        return { type: 'FeatureCollection', features: feats };
    }
    async geofence(puCode) {
        const pu = await this.pus.findOne({ where: { code: puCode } });
        if (!pu || !pu.geom)
            return { ok: false, reason: 'not_found' };
        const match = /POINT\(([-0-9\.]+)\s+([-0-9\.]+)\)/.exec(pu.geom || '');
        if (!match)
            return { ok: false, reason: 'no_geom' };
        const lon = parseFloat(match[1]);
        const lat = parseFloat(match[2]);
        return { ok: true, center: { lat, lon }, radius_m: pu.geofenceM || 75, pu: { code: pu.code, name: pu.name } };
    }
    async geofenceGeo(puCode, segments = '64') {
        const seg = Math.max(8, parseInt(segments, 10) || 64);
        const row = await this.pus.query(`
      SELECT ST_AsGeoJSON(
               ST_Buffer(pu.geom, pu.geofence_m)::geometry
             ) AS gj, pu.geofence_m AS r, ST_AsText(pu.geom) AS wkt, pu.code, pu.name
      FROM polling_units pu
      WHERE pu.code = $1 AND pu.geom IS NOT NULL
      LIMIT 1
    `, [puCode]);
        if (!row || !row[0])
            return { type: 'FeatureCollection', features: [] };
        const gj = JSON.parse(row[0].gj);
        return {
            type: 'FeatureCollection',
            features: [{ type: 'Feature', id: row[0].code, geometry: gj, properties: { pu_code: row[0].code, name: row[0].name, radius_m: row[0].r } }]
        };
    }
    async syncStatus() {
        var _a;
        const [totalResult, withCoordResult] = await Promise.all([
            this.pus.count(),
            this.pus.query(`SELECT COUNT(*) as cnt FROM polling_units WHERE geom IS NOT NULL`)
        ]);
        const total = totalResult;
        const withCoordinates = ((_a = withCoordResult[0]) === null || _a === void 0 ? void 0 : _a.cnt) || 0;
        const coverage = ((withCoordinates / total) * 100).toFixed(1);
        return {
            totalPollingUnits: total,
            withCoordinates,
            coverage: `${coverage}%`,
            lastSync: 'Run "npm run sync:coordinates" to update',
            readyForMapping: withCoordinates > 0,
            features: {
                geofencing: withCoordinates > 0 ? 'enabled' : 'disabled',
                heatmap: withCoordinates > 0 ? 'enabled' : 'disabled',
                proximitySearch: withCoordinates > 0 ? 'enabled' : 'disabled'
            }
        };
    }
    async stateBoundaries(stateName) {
        const filePath = path.join(__dirname, '../../data/boundaries/gadm41_NGA_1.json');
        if (!fs.existsSync(filePath)) {
            return { type: 'FeatureCollection', features: [], error: 'Boundary file not found' };
        }
        const content = fs.readFileSync(filePath, 'utf8');
        const geojson = JSON.parse(content);
        if (stateName) {
            const normalizedName = stateName.trim().toUpperCase();
            geojson.features = geojson.features.filter((f) => { var _a; return ((_a = f.properties.NAME_1) === null || _a === void 0 ? void 0 : _a.toUpperCase()) === normalizedName; });
        }
        return geojson;
    }
    async lgaBoundaries(stateName, lgaName) {
        const filePath = path.join(__dirname, '../../data/boundaries/gadm41_NGA_2.json');
        if (!fs.existsSync(filePath)) {
            return { type: 'FeatureCollection', features: [], error: 'Boundary file not found' };
        }
        const content = fs.readFileSync(filePath, 'utf8');
        const geojson = JSON.parse(content);
        if (stateName || lgaName) {
            geojson.features = geojson.features.filter((f) => {
                var _a, _b;
                let match = true;
                if (stateName) {
                    match = match && ((_a = f.properties.NAME_1) === null || _a === void 0 ? void 0 : _a.toUpperCase()) === stateName.trim().toUpperCase();
                }
                if (lgaName) {
                    match = match && ((_b = f.properties.NAME_2) === null || _b === void 0 ? void 0 : _b.toUpperCase()) === lgaName.trim().toUpperCase();
                }
                return match;
            });
        }
        return geojson;
    }
    async wardBoundaries(wardId, lgaId) {
        let query = `
      SELECT 
        w.id,
        w.name,
        w.code,
        l.name as lga_name,
        s.name as state_name,
        ST_AsGeoJSON(
          ST_Buffer(
            ST_ConvexHull(
              ST_Collect(pu.geom::geometry)
            ), 
            0.005
          )
        ) as boundary_geojson,
        COUNT(pu.id) as polling_unit_count
      FROM wards w
      JOIN lgas l ON w.lga_id = l.id
      JOIN states s ON l.state_id = s.id
      JOIN polling_units pu ON pu.ward_id = w.id
      WHERE pu.geom IS NOT NULL
    `;
        const params = [];
        let paramIndex = 1;
        if (wardId) {
            query += ` AND w.id = $${paramIndex++}`;
            params.push(wardId);
        }
        if (lgaId) {
            query += ` AND w.lga_id = $${paramIndex++}`;
            params.push(lgaId);
        }
        query += `
      GROUP BY w.id, w.name, w.code, l.name, s.name
      HAVING COUNT(pu.id) >= 3
    `;
        const rows = await this.pus.query(query, params);
        const features = rows.map((row) => ({
            type: 'Feature',
            properties: {
                ward_id: row.id,
                ward_name: row.name,
                ward_code: row.code,
                lga_name: row.lga_name,
                state_name: row.state_name,
                polling_unit_count: parseInt(row.polling_unit_count),
                boundary_type: 'approximate_convex_hull'
            },
            geometry: JSON.parse(row.boundary_geojson)
        }));
        return {
            type: 'FeatureCollection',
            features
        };
    }
    async lgaMismatches(lgaId, stateId) {
        let query = `
      WITH lga_bounds AS (
        SELECT 
          l.id as lga_id,
          l.name as lga_name,
          l.code as lga_code,
          s.name as state_name,
          ST_ConvexHull(ST_Collect(pu.geom::geometry)) as hull,
          ST_Envelope(ST_Collect(pu.geom::geometry)) as bbox,
          COUNT(pu.id) as total_units,
          ST_XMin(ST_Extent(pu.geom::geometry)) as min_lon,
          ST_XMax(ST_Extent(pu.geom::geometry)) as max_lon,
          ST_YMin(ST_Extent(pu.geom::geometry)) as min_lat,
          ST_YMax(ST_Extent(pu.geom::geometry)) as max_lat
        FROM lgas l
        JOIN states s ON l.state_id = s.id
        JOIN polling_units pu ON pu.lga_id = l.id
        WHERE pu.geom IS NOT NULL
    `;
        const params = [];
        let paramIndex = 1;
        if (lgaId) {
            query += ` AND l.id = $${paramIndex++}`;
            params.push(lgaId);
        }
        if (stateId) {
            query += ` AND l.state_id = $${paramIndex++}`;
            params.push(stateId);
        }
        query += `
        GROUP BY l.id, l.name, l.code, s.name
        HAVING COUNT(pu.id) >= 3
      )
      SELECT 
        lb.lga_name,
        lb.lga_code,
        lb.state_name,
        lb.total_units,
        COUNT(pu.id) as units_checked,
        COUNT(CASE WHEN NOT ST_Contains(lb.hull, pu.geom::geometry) THEN 1 END) as units_outside_hull,
        COUNT(CASE WHEN 
          ST_X(pu.geom::geometry) < lb.min_lon - 0.5 OR 
          ST_X(pu.geom::geometry) > lb.max_lon + 0.5 OR
          ST_Y(pu.geom::geometry) < lb.min_lat - 0.5 OR
          ST_Y(pu.geom::geometry) > lb.max_lat + 0.5
        THEN 1 END) as units_far_outside,
        ROUND(lb.min_lon::numeric, 4) as bounds_min_lon,
        ROUND(lb.max_lon::numeric, 4) as bounds_max_lon,
        ROUND(lb.min_lat::numeric, 4) as bounds_min_lat,
        ROUND(lb.max_lat::numeric, 4) as bounds_max_lat
      FROM lga_bounds lb
      JOIN polling_units pu ON pu.lga_id = lb.lga_id
      WHERE pu.geom IS NOT NULL
      GROUP BY lb.lga_name, lb.lga_code, lb.state_name, lb.total_units, 
               lb.min_lon, lb.max_lon, lb.min_lat, lb.max_lat
      ORDER BY units_far_outside DESC
    `;
        const rows = await this.pus.query(query, params);
        return {
            summary: `Found ${rows.length} LGA(s) with coordinate data`,
            lgas: rows.map((r) => ({
                lga: r.lga_name,
                lga_code: r.lga_code,
                state: r.state_name,
                total_units: parseInt(r.total_units),
                units_outside_convex_hull: parseInt(r.units_outside_hull),
                units_far_outside_bounds: parseInt(r.units_far_outside),
                data_quality_score: (100 - (parseInt(r.units_far_outside) / parseInt(r.total_units) * 100)).toFixed(1) + '%',
                geographic_bounds: {
                    lon: [parseFloat(r.bounds_min_lon), parseFloat(r.bounds_max_lon)],
                    lat: [parseFloat(r.bounds_min_lat), parseFloat(r.bounds_max_lat)]
                }
            }))
        };
    }
    async coordinateOutliers(wardId, lgaId, thresholdKm = '10') {
        const threshold = parseFloat(thresholdKm) * 1000;
        let query = `
      WITH ward_centroids AS (
        SELECT 
          w.id as ward_id,
          w.name as ward_name,
          ST_Centroid(ST_Collect(pu.geom::geometry)) as centroid
        FROM wards w
        JOIN polling_units pu ON pu.ward_id = w.id
        WHERE pu.geom IS NOT NULL
    `;
        const params = [threshold];
        let paramIndex = 2;
        if (wardId) {
            query += ` AND w.id = $${paramIndex++}`;
            params.push(wardId);
        }
        if (lgaId) {
            query += ` AND w.lga_id = $${paramIndex++}`;
            params.push(lgaId);
        }
        query += `
        GROUP BY w.id, w.name
        HAVING COUNT(pu.id) >= 3
      )
      SELECT 
        pu.id,
        pu.code,
        pu.name,
        w.name as ward_name,
        l.name as lga_name,
        s.name as state_name,
        ST_AsText(pu.geom) as coords,
        ROUND(ST_Distance(pu.geom, wc.centroid)::numeric, 0) as distance_meters,
        ROUND((ST_Distance(pu.geom, wc.centroid) / 1000)::numeric, 2) as distance_km
      FROM polling_units pu
      JOIN wards w ON pu.ward_id = w.id
      JOIN lgas l ON w.lga_id = l.id
      JOIN states s ON l.state_id = s.id
      JOIN ward_centroids wc ON w.id = wc.ward_id
      WHERE pu.geom IS NOT NULL
        AND ST_Distance(pu.geom, wc.centroid) > $1
      ORDER BY distance_meters DESC
      LIMIT 100
    `;
        const rows = await this.pus.query(query, params);
        return {
            threshold_km: parseFloat(thresholdKm),
            outlier_count: rows.length,
            outliers: rows.map((r) => ({
                id: r.id,
                code: r.code,
                name: r.name,
                ward: r.ward_name,
                lga: r.lga_name,
                state: r.state_name,
                distance_km: parseFloat(r.distance_km),
                distance_meters: parseInt(r.distance_meters),
                coordinates: r.coords
            }))
        };
    }
};
exports.MapsController = MapsController;
__decorate([
    (0, common_1.Get)('geojson/pus'),
    __param(0, (0, common_1.Query)('state_id')),
    __param(1, (0, common_1.Query)('state_code')),
    __param(2, (0, common_1.Query)('lga_id')),
    __param(3, (0, common_1.Query)('lga_code')),
    __param(4, (0, common_1.Query)('ward_id')),
    __param(5, (0, common_1.Query)('ward_code')),
    __param(6, (0, common_1.Query)('within')),
    __param(7, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String, String, String, Object]),
    __metadata("design:returntype", Promise)
], MapsController.prototype, "pusGeo", null);
__decorate([
    (0, common_1.Get)('geojson/incidents'),
    __param(0, (0, common_1.Query)('since')),
    __param(1, (0, common_1.Query)('severity')),
    __param(2, (0, common_1.Query)('lga_code')),
    __param(3, (0, common_1.Query)('bbox')),
    __param(4, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, Object]),
    __metadata("design:returntype", Promise)
], MapsController.prototype, "incidentsGeo", null);
__decorate([
    (0, common_1.Get)('heat/incidents'),
    __param(0, (0, common_1.Query)('since')),
    __param(1, (0, common_1.Query)('lga_code')),
    __param(2, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], MapsController.prototype, "incidentsHeat", null);
__decorate([
    (0, common_1.Get)('geojson/checkins'),
    __param(0, (0, common_1.Query)('since')),
    __param(1, (0, common_1.Query)('user_id')),
    __param(2, (0, common_1.Query)('pu_code')),
    __param(3, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, Object]),
    __metadata("design:returntype", Promise)
], MapsController.prototype, "checkinsGeo", null);
__decorate([
    (0, common_1.Get)('geojson/results'),
    __param(0, (0, common_1.Query)('since')),
    __param(1, (0, common_1.Query)('status')),
    __param(2, (0, common_1.Query)('lga_code')),
    __param(3, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, Object]),
    __metadata("design:returntype", Promise)
], MapsController.prototype, "resultsGeo", null);
__decorate([
    (0, common_1.Get)('geofence'),
    __param(0, (0, common_1.Query)('pu_code')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MapsController.prototype, "geofence", null);
__decorate([
    (0, common_1.Get)('geojson/geofence'),
    __param(0, (0, common_1.Query)('pu_code')),
    __param(1, (0, common_1.Query)('segments')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], MapsController.prototype, "geofenceGeo", null);
__decorate([
    (0, common_1.Get)('sync/status'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], MapsController.prototype, "syncStatus", null);
__decorate([
    (0, common_1.Get)('boundaries/states'),
    __param(0, (0, common_1.Query)('state_name')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MapsController.prototype, "stateBoundaries", null);
__decorate([
    (0, common_1.Get)('boundaries/lgas'),
    __param(0, (0, common_1.Query)('state_name')),
    __param(1, (0, common_1.Query)('lga_name')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], MapsController.prototype, "lgaBoundaries", null);
__decorate([
    (0, common_1.Get)('boundaries/wards'),
    __param(0, (0, common_1.Query)('ward_id')),
    __param(1, (0, common_1.Query)('lga_id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], MapsController.prototype, "wardBoundaries", null);
__decorate([
    (0, common_1.Get)('data-quality/lga-mismatches'),
    ApiQuery({ name: 'lga_id', required: false, description: 'Filter by LGA ID' }),
    ApiQuery({ name: 'state_id', required: false, description: 'Filter by State ID' }),
    __param(0, (0, common_1.Query)('lga_id')),
    __param(1, (0, common_1.Query)('state_id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], MapsController.prototype, "lgaMismatches", null);
__decorate([
    (0, common_1.Get)('data-quality/outliers'),
    __param(0, (0, common_1.Query)('ward_id')),
    __param(1, (0, common_1.Query)('lga_id')),
    __param(2, (0, common_1.Query)('threshold_km')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], MapsController.prototype, "coordinateOutliers", null);
exports.MapsController = MapsController = __decorate([
    (0, swagger_1.ApiTags)('Maps'),
    (0, common_1.Controller)('maps'),
    __param(0, (0, typeorm_1.InjectRepository)(polling_unit_entity_1.PollingUnit)),
    __param(1, (0, typeorm_1.InjectRepository)(incident_entity_1.Incident)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository])
], MapsController);
