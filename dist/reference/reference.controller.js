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
exports.ReferenceController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const state_entity_1 = require("../entities/state.entity");
const lga_entity_1 = require("../entities/lga.entity");
const ward_entity_1 = require("../entities/ward.entity");
const polling_unit_entity_1 = require("../entities/polling-unit.entity");
let ReferenceController = class ReferenceController {
    constructor(states, lgas, wards, pus) {
        this.states = states;
        this.lgas = lgas;
        this.wards = wards;
        this.pus = pus;
    }
    async listStates(q) {
        const where = q ? { name: (0, typeorm_2.ILike)(`%${q}%`) } : {};
        return this.states.find({ where, order: { name: 'ASC' } });
    }
    async listLgas(stateId, stateCode) {
        const where = {};
        if (stateId)
            where.stateId = stateId;
        else if (stateCode) {
            const state = await this.states.findOne({ where: { code: stateCode } });
            if (state)
                where.stateId = state.id;
        }
        return this.lgas.find({ where, order: { name: 'ASC' } });
    }
    async listWards(lgaId, lgaCode) {
        const where = {};
        if (lgaId)
            where.lgaId = lgaId;
        else if (lgaCode) {
            const lga = await this.lgas.findOne({ where: { code: lgaCode } });
            if (lga)
                where.lgaId = lga.id;
        }
        return this.wards.find({ where, order: { name: 'ASC' } });
    }
    async searchPU(wardId, wardCode, code, within, q, limitParam) {
        const limit = limitParam ? parseInt(limitParam, 10) : 100;
        if (within) {
            const [lat, lon, radius] = within.split(',').map((s) => parseFloat(s));
            return this.pus
                .createQueryBuilder('pu')
                .where('ST_DWithin(pu.geom, ST_SetSRID(ST_MakePoint(:lon,:lat),4326)::geography, :radius)', { lon, lat, radius })
                .limit(limit)
                .getMany();
        }
        const where = {};
        if (wardId)
            where.wardId = wardId;
        if (wardCode)
            where.wardCode = wardCode;
        if (code)
            where.code = code;
        if (q)
            where.name = (0, typeorm_2.ILike)(`%${q}%`);
        return this.pus.find({ where, take: limit });
    }
    async searchPollingUnits(query, limitParam) {
        const limit = limitParam ? parseInt(limitParam, 10) : 10;
        if (!query || query.length < 3) {
            return [];
        }
        const units = await this.pus
            .createQueryBuilder('pu')
            .leftJoinAndSelect('pu.ward', 'ward')
            .leftJoinAndSelect('pu.lga', 'lga')
            .leftJoinAndSelect('pu.state', 'state')
            .where('pu.code ILIKE :code OR pu.name ILIKE :name', {
            code: `${query}%`,
            name: `%${query}%`,
        })
            .andWhere('pu.latitude IS NOT NULL')
            .andWhere('pu.longitude IS NOT NULL')
            .take(limit)
            .getMany();
        return units;
    }
};
exports.ReferenceController = ReferenceController;
__decorate([
    (0, common_1.Get)('states'),
    (0, swagger_1.ApiQuery)({ name: 'q', required: false, description: 'Search states by name (case-insensitive partial match)' }),
    __param(0, (0, common_1.Query)('q')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], ReferenceController.prototype, "listStates", null);
__decorate([
    (0, common_1.Get)('lgas'),
    (0, swagger_1.ApiQuery)({ name: 'state_id', required: false, description: 'State ID to filter LGAs' }),
    (0, swagger_1.ApiQuery)({ name: 'state_code', required: false, description: 'State code to filter LGAs' }),
    __param(0, (0, common_1.Query)('state_id')),
    __param(1, (0, common_1.Query)('state_code')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], ReferenceController.prototype, "listLgas", null);
__decorate([
    (0, common_1.Get)('wards'),
    (0, swagger_1.ApiQuery)({ name: 'lga_id', required: false, description: 'LGA ID to filter wards' }),
    (0, swagger_1.ApiQuery)({ name: 'lga_code', required: false, description: 'LGA code to filter wards' }),
    __param(0, (0, common_1.Query)('lga_id')),
    __param(1, (0, common_1.Query)('lga_code')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], ReferenceController.prototype, "listWards", null);
__decorate([
    (0, common_1.Get)('polling-units'),
    (0, swagger_1.ApiQuery)({ name: 'wardId', required: false, description: 'Ward ID to filter polling units' }),
    (0, swagger_1.ApiQuery)({ name: 'ward_code', required: false, description: 'Ward code to filter polling units' }),
    (0, swagger_1.ApiQuery)({ name: 'code', required: false, description: 'Exact polling unit code' }),
    (0, swagger_1.ApiQuery)({ name: 'within', required: false, description: 'Geo search: "lat,lon,radius_meters" (e.g., "6.5244,3.3792,5000")' }),
    (0, swagger_1.ApiQuery)({ name: 'q', required: false, description: 'Search polling units by name (case-insensitive partial match)' }),
    (0, swagger_1.ApiQuery)({ name: 'limit', required: false, description: 'Maximum number of results (default: 100)' }),
    __param(0, (0, common_1.Query)('wardId')),
    __param(1, (0, common_1.Query)('ward_code')),
    __param(2, (0, common_1.Query)('code')),
    __param(3, (0, common_1.Query)('within')),
    __param(4, (0, common_1.Query)('q')),
    __param(5, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String, String]),
    __metadata("design:returntype", Promise)
], ReferenceController.prototype, "searchPU", null);
__decorate([
    (0, common_1.Get)('polling-units/search'),
    (0, swagger_1.ApiQuery)({ name: 'q', required: true, description: 'Search query (code or name)' }),
    (0, swagger_1.ApiQuery)({ name: 'limit', required: false, description: 'Maximum results (default: 10)' }),
    __param(0, (0, common_1.Query)('q')),
    __param(1, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], ReferenceController.prototype, "searchPollingUnits", null);
exports.ReferenceController = ReferenceController = __decorate([
    (0, swagger_1.ApiTags)('Reference'),
    (0, common_1.Controller)('reference'),
    __param(0, (0, typeorm_1.InjectRepository)(state_entity_1.State)),
    __param(1, (0, typeorm_1.InjectRepository)(lga_entity_1.Lga)),
    __param(2, (0, typeorm_1.InjectRepository)(ward_entity_1.Ward)),
    __param(3, (0, typeorm_1.InjectRepository)(polling_unit_entity_1.PollingUnit)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository])
], ReferenceController);
