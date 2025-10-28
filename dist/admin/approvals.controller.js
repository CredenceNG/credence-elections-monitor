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
exports.ApprovalsController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const jwt_auth_guard_1 = require("../shared/jwt-auth.guard");
const approval_entity_1 = require("../entities/approval.entity");
const result_entity_1 = require("../entities/result.entity");
class RequestApprovalDto {
}
class DecideApprovalDto {
}
let ApprovalsController = class ApprovalsController {
    constructor(approvals, results) {
        this.approvals = approvals;
        this.results = results;
    }
    async request(dto) {
        const a = this.approvals.create({ ...dto, status: 'pending' });
        return this.approvals.save(a);
    }
    async decide(dto) {
        const a = await this.approvals.findOne({ where: { id: dto.approval_id } });
        if (!a)
            return { ok: false, reason: 'not_found' };
        a.status = dto.approve ? 'approved' : 'rejected';
        a.decided_at = new Date();
        a.note = dto.note;
        await this.approvals.save(a);
        if (a.target_type === 'result' && a.action === 'verify') {
            await this.results.update(a.target_id, { status: dto.approve ? 'verified' : 'rejected' });
        }
        return { ok: true, status: a.status };
    }
};
exports.ApprovalsController = ApprovalsController;
__decorate([
    (0, common_1.Post)('request'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [RequestApprovalDto]),
    __metadata("design:returntype", Promise)
], ApprovalsController.prototype, "request", null);
__decorate([
    (0, common_1.Post)('decide'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [DecideApprovalDto]),
    __metadata("design:returntype", Promise)
], ApprovalsController.prototype, "decide", null);
exports.ApprovalsController = ApprovalsController = __decorate([
    (0, swagger_1.ApiTags)('Admin'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)('supervisor', 'state_admin', 'national_admin'),
    (0, common_1.Controller)('admin/approvals'),
    __param(0, (0, typeorm_1.InjectRepository)(approval_entity_1.Approval)),
    __param(1, (0, typeorm_1.InjectRepository)(result_entity_1.Result)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository])
], ApprovalsController);
