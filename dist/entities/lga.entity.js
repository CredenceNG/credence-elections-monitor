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
Object.defineProperty(exports, "__esModule", { value: true });
exports.Lga = void 0;
const typeorm_1 = require("typeorm");
const state_entity_1 = require("./state.entity");
const ward_entity_1 = require("./ward.entity");
let Lga = class Lga {
};
exports.Lga = Lga;
__decorate([
    (0, typeorm_1.PrimaryColumn)(),
    __metadata("design:type", String)
], Lga.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ unique: true }),
    __metadata("design:type", String)
], Lga.prototype, "code", void 0);
__decorate([
    (0, typeorm_1.Column)(),
    __metadata("design:type", String)
], Lga.prototype, "name", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => state_entity_1.State, state => state.lgas, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'state_id', referencedColumnName: 'id' }),
    __metadata("design:type", state_entity_1.State)
], Lga.prototype, "state", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'state_id' }),
    __metadata("design:type", String)
], Lga.prototype, "stateId", void 0);
__decorate([
    (0, typeorm_1.OneToMany)(() => ward_entity_1.Ward, (ward) => ward.lga),
    __metadata("design:type", Array)
], Lga.prototype, "wards", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' }),
    __metadata("design:type", Date)
], Lga.prototype, "createdAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' }),
    __metadata("design:type", Date)
], Lga.prototype, "updatedAt", void 0);
exports.Lga = Lga = __decorate([
    (0, typeorm_1.Entity)('lgas')
], Lga);
