"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SitrepModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const sitrep_entity_1 = require("../entities/sitrep.entity");
const incident_entity_1 = require("../entities/incident.entity");
const result_entity_1 = require("../entities/result.entity");
const sitrep_service_1 = require("./sitrep.service");
const sitrep_controller_1 = require("./sitrep.controller");
let SitrepModule = class SitrepModule {
};
exports.SitrepModule = SitrepModule;
exports.SitrepModule = SitrepModule = __decorate([
    (0, common_1.Module)({
        imports: [typeorm_1.TypeOrmModule.forFeature([sitrep_entity_1.Sitrep, incident_entity_1.Incident, result_entity_1.Result])],
        providers: [sitrep_service_1.SitrepService],
        controllers: [sitrep_controller_1.SitrepController]
    })
], SitrepModule);
