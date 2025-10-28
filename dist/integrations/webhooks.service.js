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
var WebhooksService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WebhooksService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const axios_1 = require("axios");
const crypto = require("crypto");
const webhook_entity_1 = require("../entities/webhook.entity");
let WebhooksService = WebhooksService_1 = class WebhooksService {
    constructor(hooks) {
        this.hooks = hooks;
        this.logger = new common_1.Logger(WebhooksService_1.name);
    }
    sign(secret, payload) {
        const body = JSON.stringify(payload);
        const sig = crypto.createHmac('sha256', secret).update(body).digest('hex');
        return { body, sig };
    }
    async emit(orgId, eventType, payload) {
        const targets = await this.hooks.find({ where: { org_id: orgId, is_active: true } });
        const eligible = targets.filter(t => t.event_types.includes(eventType) || t.event_types.includes('*'));
        if (eligible.length === 0) {
            this.logger.log(`No webhook subscribers for org=${orgId} type=${eventType}`);
            return { delivered: 0 };
        }
        let delivered = 0;
        for (const t of eligible) {
            const { body, sig } = this.sign(t.secret, { event: eventType, data: payload, ts: Date.now() });
            try {
                const res = await axios_1.default.post(t.url, body, {
                    headers: {
                        'content-type': 'application/json',
                        'x-webhook-signature': sig,
                        'x-webhook-event': eventType,
                        'x-webhook-org': orgId,
                    },
                    timeout: 8000,
                });
                this.logger.log(`Webhook sent: ${t.url} status=${res.status}`);
                delivered++;
            }
            catch (e) {
                this.logger.error(`Webhook failed: ${t.url} - ${e === null || e === void 0 ? void 0 : e.message}`);
            }
        }
        return { delivered };
    }
};
exports.WebhooksService = WebhooksService;
exports.WebhooksService = WebhooksService = WebhooksService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(webhook_entity_1.Webhook)),
    __metadata("design:paramtypes", [typeorm_2.Repository])
], WebhooksService);
