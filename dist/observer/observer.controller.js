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
exports.ObserverController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const jwt_auth_guard_1 = require("../shared/jwt-auth.guard");
const observer_assignment_entity_1 = require("../entities/observer-assignment.entity");
const polling_unit_entity_1 = require("../entities/polling-unit.entity");
const checkin_entity_1 = require("../entities/checkin.entity");
const dto_1 = require("./dto");
let ObserverController = class ObserverController {
    constructor(assigns, pus, checkins) {
        this.assigns = assigns;
        this.pus = pus;
        this.checkins = checkins;
    }
    async profile(req) {
        const userId = req.user.userId;
        const current = await this.assigns.findOne({ where: { userId } });
        return {
            id: userId,
            roles: req.user.roles,
            current_assignment: current ? {
                pu_code: current.puCode,
                start_at: current.start_at,
                end_at: current.end_at
            } : null
        };
    }
    async checkIn(req, body) {
        const userId = req.user.userId;
        const assign = await this.assigns.findOne({ where: { userId, puCode: body.pu_code } });
        if (!assign)
            return { allowed: false, reason: 'No active assignment' };
        const pu = await this.pus.findOne({ where: { code: body.pu_code } });
        if (!pu || !pu.geom)
            return { allowed: false, reason: 'PU not geocoded' };
        const [lon, lat] = (body.coords && [body.coords.lon, body.coords.lat]);
        const geofence = pu.geofenceM || 75;
        const row = await this.pus.createQueryBuilder('pu')
            .select("ST_DWithin(pu.geom, ST_SetSRID(ST_MakePoint(:lon,:lat),4326)::geography, :r)", "inside")
            .where("pu.code = :code", { code: pu.code })
            .setParameters({ lon, lat, r: geofence })
            .getRawOne();
        const inside = row ? row.inside : false;
        await this.checkins.save(this.checkins.create({
            user_id: userId,
            pu_code: body.pu_code,
            coords: (lon != null && lat != null) ? `SRID=4326;POINT(${lon} ${lat})` : null,
            device_ts: new Date(body.device_ts),
            notes: body.notes
        }));
        return { allowed: !!inside, inside_geofence: !!inside, geofence_m: geofence };
    }
    async updatePollingUnitCoordinates(req, puCode, dto) {
        const userId = req.user.userId;
        const assignment = await this.assigns.findOne({
            where: { userId, puCode }
        });
        if (!assignment) {
            throw new common_1.BadRequestException('You are not assigned to this polling unit');
        }
        const pu = await this.pus.findOne({ where: { code: puCode } });
        if (!pu) {
            throw new common_1.NotFoundException(`Polling unit ${puCode} not found`);
        }
        const geom = `SRID=4326;POINT(${dto.longitude} ${dto.latitude})`;
        await this.pus.update({ code: puCode }, {
            geom,
        });
        return {
            success: true,
            message: 'Coordinates updated successfully',
            polling_unit: puCode,
            coordinates: {
                latitude: dto.latitude,
                longitude: dto.longitude,
                accuracy_m: dto.accuracy_m
            },
            notes: dto.notes,
            updated_by: userId,
            updated_at: new Date().toISOString()
        };
    }
};
exports.ObserverController = ObserverController;
__decorate([
    (0, common_1.Get)('profile'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], ObserverController.prototype, "profile", null);
__decorate([
    (0, common_1.Post)('check-in'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CheckInDto]),
    __metadata("design:returntype", Promise)
], ObserverController.prototype, "checkIn", null);
__decorate([
    (0, common_1.Post)('polling-unit/:id/coordinates'),
    (0, swagger_1.ApiOperation)({
        summary: 'Submit GPS coordinates for a polling unit',
        description: 'Allows observers to submit GPS coordinates for their assigned polling unit. Coordinates will be validated against Nigeria bounds.'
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
                polling_unit: { type: 'string', example: 'PU001' },
                coordinates: {
                    type: 'object',
                    properties: {
                        latitude: { type: 'number', example: 9.0820 },
                        longitude: { type: 'number', example: 8.6753 }
                    }
                }
            }
        }
    }),
    (0, swagger_1.ApiResponse)({ status: 403, description: 'Observer not assigned to this polling unit' }),
    (0, swagger_1.ApiResponse)({ status: 404, description: 'Polling unit not found' }),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dto_1.UpdateCoordinatesDto]),
    __metadata("design:returntype", Promise)
], ObserverController.prototype, "updatePollingUnitCoordinates", null);
exports.ObserverController = ObserverController = __decorate([
    (0, swagger_1.ApiTags)('Observer'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.Controller)('observer'),
    __param(0, (0, typeorm_1.InjectRepository)(observer_assignment_entity_1.ObserverAssignment)),
    __param(1, (0, typeorm_1.InjectRepository)(polling_unit_entity_1.PollingUnit)),
    __param(2, (0, typeorm_1.InjectRepository)(checkin_entity_1.Checkin)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository])
], ObserverController);
