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
exports.SitrepController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const sitrep_entity_1 = require("../entities/sitrep.entity");
const sitrep_service_1 = require("./sitrep.service");
const jwt_auth_guard_1 = require("../shared/jwt-auth.guard");
const roles_guard_1 = require("../common/roles.guard");
const roles_decorator_1 = require("../common/roles.decorator");
let SitrepController = class SitrepController {
    constructor(svc, repo) {
        this.svc = svc;
        this.repo = repo;
    }
    async generate(lga_code, date) {
        const d = date || new Date().toISOString().slice(0, 10);
        return this.svc.generate(lga_code, d);
    }
    async list(lga_code, date) {
        const qb = this.repo.createQueryBuilder('s').where('s.lga_code = :lga', { lga: lga_code });
        if (date)
            qb.andWhere('s.report_date = :d', { d: date });
        return qb.orderBy('s.created_at', 'DESC').getMany();
    }
};
exports.SitrepController = SitrepController;
__decorate([
    (0, common_1.Post)('generate'),
    __param(0, (0, common_1.Query)('lga_code')),
    __param(1, (0, common_1.Query)('date')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], SitrepController.prototype, "generate", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)('lga_code')),
    __param(1, (0, common_1.Query)('date')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], SitrepController.prototype, "list", null);
exports.SitrepController = SitrepController = __decorate([
    (0, swagger_1.ApiTags)('Admin'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)('state_admin', 'national_admin'),
    (0, common_1.Controller)('admin/sitreps'),
    __param(1, (0, typeorm_1.InjectRepository)(sitrep_entity_1.Sitrep)),
    __metadata("design:paramtypes", [sitrep_service_1.SitrepService,
        typeorm_2.Repository])
], SitrepController);
