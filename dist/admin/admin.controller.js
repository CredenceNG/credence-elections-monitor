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
exports.AdminController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const jwt_auth_guard_1 = require("../shared/jwt-auth.guard");
const observer_assignment_entity_1 = require("../entities/observer-assignment.entity");
const polling_unit_entity_1 = require("../entities/polling-unit.entity");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const swagger_2 = require("@nestjs/swagger");
class AssignDto {
}
class AdminUpdateCoordinatesDto {
}
__decorate([
    (0, swagger_2.ApiProperty)({
        description: 'Latitude in decimal degrees (Nigeria: 2°N to 15°N)',
        example: 9.0820,
        minimum: 2,
        maximum: 15
    }),
    (0, class_validator_1.IsLatitude)(),
    (0, class_validator_1.Min)(2, { message: 'Latitude must be within Nigeria bounds (2°N to 15°N)' }),
    (0, class_validator_1.Max)(15, { message: 'Latitude must be within Nigeria bounds (2°N to 15°N)' }),
    __metadata("design:type", Number)
], AdminUpdateCoordinatesDto.prototype, "latitude", void 0);
__decorate([
    (0, swagger_2.ApiProperty)({
        description: 'Longitude in decimal degrees (Nigeria: 2°E to 16°E)',
        example: 8.6753,
        minimum: 2,
        maximum: 16
    }),
    (0, class_validator_1.IsLongitude)(),
    (0, class_validator_1.Min)(2, { message: 'Longitude must be within Nigeria bounds (2°E to 16°E)' }),
    (0, class_validator_1.Max)(16, { message: 'Longitude must be within Nigeria bounds (2°E to 16°E)' }),
    __metadata("design:type", Number)
], AdminUpdateCoordinatesDto.prototype, "longitude", void 0);
__decorate([
    (0, swagger_2.ApiProperty)({
        description: 'GPS accuracy in meters (optional)',
        example: 10,
        required: false
    }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], AdminUpdateCoordinatesDto.prototype, "accuracy_m", void 0);
__decorate([
    (0, swagger_2.ApiProperty)({
        description: 'Notes about the location or data source',
        example: 'Verified from Google Maps',
        required: false
    }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AdminUpdateCoordinatesDto.prototype, "source", void 0);
class BulkCoordinateDto {
}
__decorate([
    (0, swagger_2.ApiProperty)({ description: 'Polling unit code', example: 'PU001' }),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], BulkCoordinateDto.prototype, "pu_code", void 0);
__decorate([
    (0, swagger_2.ApiProperty)({ description: 'Latitude', example: 9.0820 }),
    (0, class_validator_1.IsLatitude)(),
    (0, class_validator_1.Min)(2),
    (0, class_validator_1.Max)(15),
    __metadata("design:type", Number)
], BulkCoordinateDto.prototype, "latitude", void 0);
__decorate([
    (0, swagger_2.ApiProperty)({ description: 'Longitude', example: 8.6753 }),
    (0, class_validator_1.IsLongitude)(),
    (0, class_validator_1.Min)(2),
    (0, class_validator_1.Max)(16),
    __metadata("design:type", Number)
], BulkCoordinateDto.prototype, "longitude", void 0);
__decorate([
    (0, swagger_2.ApiProperty)({ description: 'Data source', example: 'INEC Official', required: false }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], BulkCoordinateDto.prototype, "source", void 0);
class BulkCoordinatesDto {
}
__decorate([
    (0, swagger_2.ApiProperty)({
        description: 'Array of polling unit coordinates',
        type: [BulkCoordinateDto]
    }),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => BulkCoordinateDto),
    __metadata("design:type", Array)
], BulkCoordinatesDto.prototype, "coordinates", void 0);
let AdminController = class AdminController {
    constructor(assigns, pus) {
        this.assigns = assigns;
        this.pus = pus;
    }
    async assign(dto) {
        const assignment = this.assigns.create({
            userId: dto.observer_id,
            puCode: dto.pu_code,
            start_at: new Date(dto.start_at),
            end_at: new Date(dto.end_at)
        });
        return this.assigns.save(assignment);
    }
    async updatePollingUnitCoordinates(puCode, dto) {
        const pu = await this.pus.findOne({ where: { code: puCode } });
        if (!pu) {
            throw new common_1.NotFoundException(`Polling unit ${puCode} not found`);
        }
        const geom = `SRID=4326;POINT(${dto.longitude} ${dto.latitude})`;
        await this.pus.update({ code: puCode }, { geom });
        return {
            success: true,
            message: 'Coordinates updated successfully',
            polling_unit: {
                code: pu.code,
                name: pu.name,
                ward: pu.ward,
                lga: pu.lga,
                state: pu.state,
                coordinates: {
                    latitude: dto.latitude,
                    longitude: dto.longitude,
                    accuracy_m: dto.accuracy_m
                },
                source: dto.source
            },
            updated_at: new Date().toISOString()
        };
    }
    async bulkUpdateCoordinates(dto) {
        const results = {
            total: dto.coordinates.length,
            updated: 0,
            failed: 0,
            errors: []
        };
        for (const coord of dto.coordinates) {
            try {
                const pu = await this.pus.findOne({ where: { code: coord.pu_code } });
                if (!pu) {
                    results.failed++;
                    results.errors.push(`Polling unit ${coord.pu_code} not found`);
                    continue;
                }
                if (coord.latitude < 2 || coord.latitude > 15 || coord.longitude < 2 || coord.longitude > 16) {
                    results.failed++;
                    results.errors.push(`Invalid coordinates for ${coord.pu_code}: outside Nigeria bounds`);
                    continue;
                }
                const geom = `SRID=4326;POINT(${coord.longitude} ${coord.latitude})`;
                await this.pus.update({ code: coord.pu_code }, { geom });
                results.updated++;
            }
            catch (error) {
                results.failed++;
                results.errors.push(`Error updating ${coord.pu_code}: ${error.message}`);
            }
        }
        return {
            success: true,
            message: 'Bulk import completed',
            stats: results
        };
    }
};
exports.AdminController = AdminController;
__decorate([
    (0, common_1.Post)('assignments'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [AssignDto]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "assign", null);
__decorate([
    (0, common_1.Put)('polling-units/:id/coordinates'),
    (0, swagger_1.ApiOperation)({
        summary: 'Update GPS coordinates for a polling unit (Admin)',
        description: 'Allows admins to update GPS coordinates for any polling unit. Use this to correct or add missing coordinates.'
    }),
    (0, swagger_1.ApiParam)({ name: 'id', description: 'Polling unit code', example: 'PU001' }),
    (0, swagger_1.ApiResponse)({
        status: 200,
        description: 'Coordinates successfully updated',
        schema: {
            type: 'object',
            properties: {
                success: { type: 'boolean', example: true },
                message: { type: 'string', example: 'Coordinates updated successfully' },
                polling_unit: {
                    type: 'object',
                    properties: {
                        code: { type: 'string', example: 'PU001' },
                        name: { type: 'string', example: 'Sample Polling Unit' },
                        coordinates: {
                            type: 'object',
                            properties: {
                                latitude: { type: 'number', example: 9.0820 },
                                longitude: { type: 'number', example: 8.6753 }
                            }
                        }
                    }
                }
            }
        }
    }),
    (0, swagger_1.ApiResponse)({ status: 404, description: 'Polling unit not found' }),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, AdminUpdateCoordinatesDto]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "updatePollingUnitCoordinates", null);
__decorate([
    (0, common_1.Post)('polling-units/coordinates/bulk'),
    (0, swagger_1.ApiOperation)({
        summary: 'Bulk import GPS coordinates for multiple polling units',
        description: 'Import coordinates for multiple polling units at once. Useful for importing data from CSV or external sources.'
    }),
    (0, swagger_1.ApiResponse)({
        status: 200,
        description: 'Bulk import completed',
        schema: {
            type: 'object',
            properties: {
                success: { type: 'boolean', example: true },
                message: { type: 'string', example: 'Bulk import completed' },
                stats: {
                    type: 'object',
                    properties: {
                        total: { type: 'number', example: 100 },
                        updated: { type: 'number', example: 95 },
                        failed: { type: 'number', example: 5 },
                        errors: { type: 'array', items: { type: 'string' } }
                    }
                }
            }
        }
    }),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [BulkCoordinatesDto]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "bulkUpdateCoordinates", null);
exports.AdminController = AdminController = __decorate([
    (0, swagger_1.ApiTags)('Admin'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)('state_admin', 'national_admin'),
    (0, common_1.Controller)('admin'),
    __param(0, (0, typeorm_1.InjectRepository)(observer_assignment_entity_1.ObserverAssignment)),
    __param(1, (0, typeorm_1.InjectRepository)(polling_unit_entity_1.PollingUnit)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository])
], AdminController);
