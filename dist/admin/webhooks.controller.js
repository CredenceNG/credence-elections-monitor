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
exports.WebhooksAdminController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const jwt_auth_guard_1 = require("../shared/jwt-auth.guard");
const webhook_entity_1 = require("../entities/webhook.entity");
class CreateWebhookDto {
}
let WebhooksAdminController = class WebhooksAdminController {
    constructor(repo) {
        this.repo = repo;
    }
    async create(dto) {
        const hook = this.repo.create({ ...dto, is_active: true });
        return this.repo.save(hook);
    }
    async list(orgId) {
        return this.repo.find({ where: { org_id: orgId } });
    }
};
exports.WebhooksAdminController = WebhooksAdminController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [CreateWebhookDto]),
    __metadata("design:returntype", Promise)
], WebhooksAdminController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(':org_id'),
    __param(0, (0, common_1.Param)('org_id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], WebhooksAdminController.prototype, "list", null);
exports.WebhooksAdminController = WebhooksAdminController = __decorate([
    (0, swagger_1.ApiTags)('Admin'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)('state_admin', 'national_admin'),
    (0, common_1.Controller)('admin/webhooks'),
    __param(0, (0, typeorm_1.InjectRepository)(webhook_entity_1.Webhook)),
    __metadata("design:paramtypes", [typeorm_2.Repository])
], WebhooksAdminController);
