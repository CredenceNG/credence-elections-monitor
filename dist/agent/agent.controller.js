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
exports.AgentController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const jwt_auth_guard_1 = require("../shared/jwt-auth.guard");
const polling_unit_entity_1 = require("../entities/polling-unit.entity");
const flag_entity_1 = require("../entities/flag.entity");
const audit_event_entity_1 = require("../entities/audit-event.entity");
const webhooks_service_1 = require("../integrations/webhooks.service");
const policies_service_1 = require("../policies/policies.service");
const events_service_1 = require("../core/events.service");
const bull_1 = require("@nestjs/bull");
const bullmq_1 = require("bullmq");
const dto_1 = require("./dto");
const result_checks_service_1 = require("../results/result-checks.service");
const result_entity_1 = require("../entities/result.entity");
let AgentController = class AgentController {
    constructor(pus, flags, audits, hooks, policies, events, ocrQueue, checks, resultsRepo) {
        this.pus = pus;
        this.flags = flags;
        this.audits = audits;
        this.hooks = hooks;
        this.policies = policies;
        this.events = events;
        this.ocrQueue = ocrQueue;
        this.checks = checks;
        this.resultsRepo = resultsRepo;
        this.policies.load();
    }
    async getPu(dto) {
        return this.pus.findOneByOrFail({ code: dto.pu_code });
    }
    async createFlag(req, dto) {
        var _a, _b;
        const flag = this.flags.create({
            ...dto,
            severity: dto.severity || 'medium',
            created_by: (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId
        });
        const saved = await this.flags.save(flag);
        await this.audits.save(this.audits.create({
            actor_user_id: (_b = req.user) === null || _b === void 0 ? void 0 : _b.userId,
            action: 'flag.create',
            target_type: dto.target_type,
            target_id: dto.target_id,
            meta: { reason: dto.reason, severity: dto.severity }
        }));
        await this.events.emit('flag.created', { id: saved.id, ...dto });
        return { id: saved.id };
    }
    async notify(req, dto) {
        var _a;
        await this.hooks.emit(dto.org_id, dto.event_type, dto.payload);
        await this.audits.save(this.audits.create({
            actor_user_id: (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId,
            action: 'notify',
            target_type: 'org',
            target_id: dto.org_id,
            meta: { event_type: dto.event_type }
        }));
        return { ok: true };
    }
    async enqueueOcr(req, dto) {
        var _a;
        await this.ocrQueue.add('ocr', { media_id: dto.media_id, result_id: dto.result_id });
        await this.audits.save(this.audits.create({
            actor_user_id: (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId,
            action: 'ocr.enqueue',
            target_type: 'result',
            target_id: dto.result_id,
            meta: { media_id: dto.media_id }
        }));
        return { queued: true };
    }
    async validateResult(body) {
        const analysis = this.checks.run({ tallies: body.tallies || {}, reported_total: body.reported_total, registered_voters: body.registered_voters });
        return analysis;
    }
    async approveResult(req, body) {
        const res = await this.resultsRepo.findOne({ where: { id: body.result_id } });
        if (!res)
            return { ok: false, reason: 'not_found' };
        await this.resultsRepo.update(res.id, { status: body.approve ? 'verified' : 'rejected' });
        return { ok: true, status: body.approve ? 'verified' : 'rejected' };
    }
};
exports.AgentController = AgentController;
__decorate([
    (0, common_1.Post)('get-pu'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [dto_1.GetPuDto]),
    __metadata("design:returntype", Promise)
], AgentController.prototype, "getPu", null);
__decorate([
    (0, common_1.Post)('create-flag'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.CreateFlagDto]),
    __metadata("design:returntype", Promise)
], AgentController.prototype, "createFlag", null);
__decorate([
    (0, common_1.Post)('notify'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.NotifyDto]),
    __metadata("design:returntype", Promise)
], AgentController.prototype, "notify", null);
__decorate([
    (0, common_1.Post)('enqueue-ocr'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dto_1.EnqueueOcrDto]),
    __metadata("design:returntype", Promise)
], AgentController.prototype, "enqueueOcr", null);
__decorate([
    (0, common_1.Post)('validate-result'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AgentController.prototype, "validateResult", null);
__decorate([
    (0, common_1.Post)('approve-result'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AgentController.prototype, "approveResult", null);
exports.AgentController = AgentController = __decorate([
    (0, swagger_1.ApiTags)('Agent'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.Controller)('agent/tools'),
    __param(0, (0, typeorm_1.InjectRepository)(polling_unit_entity_1.PollingUnit)),
    __param(1, (0, typeorm_1.InjectRepository)(flag_entity_1.Flag)),
    __param(2, (0, typeorm_1.InjectRepository)(audit_event_entity_1.AuditEvent)),
    __param(6, (0, bull_1.InjectQueue)('ocr')),
    __param(8, (0, typeorm_1.InjectRepository)(result_entity_1.Result)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        webhooks_service_1.WebhooksService,
        policies_service_1.PoliciesService,
        events_service_1.EventsService,
        bullmq_1.Queue,
        result_checks_service_1.ResultChecksService,
        typeorm_2.Repository])
], AgentController);
