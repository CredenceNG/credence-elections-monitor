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
exports.DataQualityController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const polling_unit_entity_1 = require("../entities/polling-unit.entity");
const state_entity_1 = require("../entities/state.entity");
let DataQualityController = class DataQualityController {
    constructor(puRepo, stateRepo) {
        this.puRepo = puRepo;
        this.stateRepo = stateRepo;
    }
    async getCoordinateSummary() {
        const query = `
      SELECT 
        COUNT(*) as total_units,
        COUNT(geom) as with_coords,
        COUNT(*) - COUNT(geom) as without_coords,
        ROUND(100.0 * COUNT(geom) / COUNT(*), 2) as coverage_pct,
        ROUND(MIN(latitude)::numeric, 4) as min_lat,
        ROUND(MAX(latitude)::numeric, 4) as max_lat,
        ROUND(MIN(longitude)::numeric, 4) as min_lon,
        ROUND(MAX(longitude)::numeric, 4) as max_lon
      FROM polling_units
    `;
        const [summary] = await this.puRepo.query(query);
        return {
            ok: true,
            summary: {
                total_units: parseInt(summary.total_units),
                with_coords: parseInt(summary.with_coords),
                without_coords: parseInt(summary.without_coords),
                coverage_percentage: parseFloat(summary.coverage_pct),
            },
            bounds: {
                latitude: {
                    min: parseFloat(summary.min_lat),
                    max: parseFloat(summary.max_lat),
                },
                longitude: {
                    min: parseFloat(summary.min_lon),
                    max: parseFloat(summary.max_lon),
                },
            },
            nigeria_bounds: {
                latitude: { min: 4.0, max: 14.0 },
                longitude: { min: 2.5, max: 15.0 },
            },
        };
    }
    async getCoordinatesByState() {
        const query = `
      SELECT 
        s.name as state_name,
        s.code as state_code,
        COUNT(pu.id) as total_units,
        COUNT(pu.geom) as with_coords,
        COUNT(pu.id) - COUNT(pu.geom) as without_coords,
        ROUND(100.0 * COUNT(pu.geom) / NULLIF(COUNT(pu.id), 0), 2) as coverage_pct
      FROM states s
      LEFT JOIN polling_units pu ON s.id = pu.state_id
      GROUP BY s.name, s.code
      ORDER BY coverage_pct DESC, s.name
    `;
        const states = await this.stateRepo.query(query);
        return {
            ok: true,
            states: states.map((s) => ({
                name: s.state_name,
                code: s.state_code,
                total_units: parseInt(s.total_units),
                with_coords: parseInt(s.with_coords),
                without_coords: parseInt(s.without_coords),
                coverage_percentage: parseFloat(s.coverage_pct),
            })),
        };
    }
    async validateCoordinates() {
        const query = `
      SELECT 
        COUNT(*) FILTER (WHERE geom IS NOT NULL) as total_with_coords,
        COUNT(*) FILTER (
          WHERE geom IS NOT NULL 
          AND (latitude < 4.0 OR latitude > 14.0 OR longitude < 2.5 OR longitude > 15.0)
        ) as outside_nigeria,
        COUNT(*) FILTER (
          WHERE geom IS NOT NULL 
          AND latitude BETWEEN 4.0 AND 14.0 
          AND longitude BETWEEN 2.5 AND 15.0
        ) as valid_coords
      FROM polling_units
    `;
        const [validation] = await this.puRepo.query(query);
        const isValid = parseInt(validation.outside_nigeria) === 0;
        return {
            ok: true,
            validation: {
                is_valid: isValid,
                total_with_coords: parseInt(validation.total_with_coords),
                valid_coords: parseInt(validation.valid_coords),
                outside_nigeria: parseInt(validation.outside_nigeria),
            },
            message: isValid
                ? 'All coordinates are within Nigeria boundaries'
                : `Found ${validation.outside_nigeria} coordinates outside Nigeria boundaries`,
        };
    }
    async getCoordinateOutliers() {
        const query = `
      SELECT 
        id,
        code,
        name,
        latitude,
        longitude,
        state_id,
        lga_id,
        ward_id
      FROM polling_units
      WHERE geom IS NOT NULL
        AND (
          latitude < 4.0 OR latitude > 14.0 
          OR longitude < 2.5 OR longitude > 15.0
        )
      LIMIT 100
    `;
        const outliers = await this.puRepo.query(query);
        return {
            ok: true,
            count: outliers.length,
            outliers: outliers.map((o) => ({
                id: o.id,
                code: o.code,
                name: o.name,
                latitude: parseFloat(o.latitude),
                longitude: parseFloat(o.longitude),
                state_id: o.state_id,
                lga_id: o.lga_id,
                ward_id: o.ward_id,
            })),
            message: outliers.length === 0
                ? 'No outliers found'
                : `Found ${outliers.length} polling units with coordinates outside Nigeria`,
        };
    }
};
exports.DataQualityController = DataQualityController;
__decorate([
    (0, common_1.Get)('coordinates/summary'),
    (0, swagger_1.ApiOperation)({ summary: 'Get coordinate quality summary' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: 'Returns coordinate coverage statistics' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], DataQualityController.prototype, "getCoordinateSummary", null);
__decorate([
    (0, common_1.Get)('coordinates/by-state'),
    (0, swagger_1.ApiOperation)({ summary: 'Get coordinate coverage by state' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: 'Returns state-level coordinate statistics' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], DataQualityController.prototype, "getCoordinatesByState", null);
__decorate([
    (0, common_1.Get)('coordinates/validate'),
    (0, swagger_1.ApiOperation)({ summary: 'Validate coordinates are within Nigeria bounds' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: 'Returns validation results' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], DataQualityController.prototype, "validateCoordinates", null);
__decorate([
    (0, common_1.Get)('coordinates/outliers'),
    (0, swagger_1.ApiOperation)({ summary: 'Find polling units with suspicious coordinates' }),
    (0, swagger_1.ApiResponse)({ status: 200, description: 'Returns list of outliers if any' }),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], DataQualityController.prototype, "getCoordinateOutliers", null);
exports.DataQualityController = DataQualityController = __decorate([
    (0, swagger_1.ApiTags)('Data Quality'),
    (0, common_1.Controller)('data-quality'),
    __param(0, (0, typeorm_1.InjectRepository)(polling_unit_entity_1.PollingUnit)),
    __param(1, (0, typeorm_1.InjectRepository)(state_entity_1.State)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository])
], DataQualityController);
