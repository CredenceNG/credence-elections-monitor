"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const admin_controller_1 = require("./admin.controller");
const observer_assignment_entity_1 = require("../entities/observer-assignment.entity");
const user_entity_1 = require("../entities/user.entity");
const polling_unit_entity_1 = require("../entities/polling-unit.entity");
const webhook_entity_1 = require("../entities/webhook.entity");
const approval_entity_1 = require("../entities/approval.entity");
const state_entity_1 = require("../entities/state.entity");
const lga_entity_1 = require("../entities/lga.entity");
const ward_entity_1 = require("../entities/ward.entity");
const result_entity_1 = require("../entities/result.entity");
const approvals_controller_1 = require("./approvals.controller");
const webhooks_controller_1 = require("./webhooks.controller");
let AdminModule = class AdminModule {
};
exports.AdminModule = AdminModule;
exports.AdminModule = AdminModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([observer_assignment_entity_1.ObserverAssignment, user_entity_1.User, polling_unit_entity_1.PollingUnit, webhook_entity_1.Webhook, state_entity_1.State, lga_entity_1.Lga, ward_entity_1.Ward, approval_entity_1.Approval, result_entity_1.Result])],
        controllers: [admin_controller_1.AdminController, webhooks_controller_1.WebhooksAdminController, approvals_controller_1.ApprovalsController]
    })
], AdminModule);
