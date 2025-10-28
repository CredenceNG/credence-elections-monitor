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
exports.ObserverAssignment = void 0;
const typeorm_1 = require("typeorm");
const user_entity_1 = require("./user.entity");
const polling_unit_entity_1 = require("./polling-unit.entity");
let ObserverAssignment = class ObserverAssignment {
};
exports.ObserverAssignment = ObserverAssignment;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], ObserverAssignment.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => user_entity_1.User, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'user_id' }),
    __metadata("design:type", user_entity_1.User)
], ObserverAssignment.prototype, "user", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'user_id' }),
    __metadata("design:type", String)
], ObserverAssignment.prototype, "userId", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => polling_unit_entity_1.PollingUnit, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'pu_code', referencedColumnName: 'code' }),
    __metadata("design:type", polling_unit_entity_1.PollingUnit)
], ObserverAssignment.prototype, "pu", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'pu_code' }),
    __metadata("design:type", String)
], ObserverAssignment.prototype, "puCode", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamptz' }),
    __metadata("design:type", Date)
], ObserverAssignment.prototype, "start_at", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamptz' }),
    __metadata("design:type", Date)
], ObserverAssignment.prototype, "end_at", void 0);
exports.ObserverAssignment = ObserverAssignment = __decorate([
    (0, typeorm_1.Entity)('observer_assignments')
], ObserverAssignment);
