"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ObserverModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const observer_controller_1 = require("./observer.controller");
const observer_assignment_entity_1 = require("../entities/observer-assignment.entity");
const polling_unit_entity_1 = require("../entities/polling-unit.entity");
const user_entity_1 = require("../entities/user.entity");
const checkin_entity_1 = require("../entities/checkin.entity");
let ObserverModule = class ObserverModule {
};
exports.ObserverModule = ObserverModule;
exports.ObserverModule = ObserverModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([observer_assignment_entity_1.ObserverAssignment, polling_unit_entity_1.PollingUnit, user_entity_1.User, checkin_entity_1.Checkin])],
        controllers: [observer_controller_1.ObserverController]
    })
], ObserverModule);
