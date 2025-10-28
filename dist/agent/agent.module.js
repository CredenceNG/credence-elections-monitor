"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AgentModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const agent_controller_1 = require("./agent.controller");
const polling_unit_entity_1 = require("../entities/polling-unit.entity");
const flag_entity_1 = require("../entities/flag.entity");
const audit_event_entity_1 = require("../entities/audit-event.entity");
const webhook_entity_1 = require("../entities/webhook.entity");
const result_entity_1 = require("../entities/result.entity");
const webhooks_service_1 = require("../integrations/webhooks.service");
const policies_service_1 = require("../policies/policies.service");
const events_service_1 = require("../core/events.service");
const result_checks_service_1 = require("../results/result-checks.service");
const bull_1 = require("@nestjs/bull");
let AgentModule = class AgentModule {
};
exports.AgentModule = AgentModule;
exports.AgentModule = AgentModule = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forFeature([polling_unit_entity_1.PollingUnit, flag_entity_1.Flag, audit_event_entity_1.AuditEvent, webhook_entity_1.Webhook, result_entity_1.Result]),
            bull_1.BullModule.registerQueue({ name: 'ocr' })
        ],
        controllers: [agent_controller_1.AgentController],
        providers: [webhooks_service_1.WebhooksService, policies_service_1.PoliciesService, events_service_1.EventsService, result_checks_service_1.ResultChecksService],
        exports: []
    })
], AgentModule);
