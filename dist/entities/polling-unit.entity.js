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
exports.PollingUnit = void 0;
const typeorm_1 = require("typeorm");
const ward_entity_1 = require("./ward.entity");
const lga_entity_1 = require("./lga.entity");
const state_entity_1 = require("./state.entity");
let PollingUnit = class PollingUnit {
};
exports.PollingUnit = PollingUnit;
__decorate([
    (0, typeorm_1.PrimaryColumn)(),
    __metadata("design:type", String)
], PollingUnit.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ unique: true }),
    __metadata("design:type", String)
], PollingUnit.prototype, "code", void 0);
__decorate([
    (0, typeorm_1.Column)(),
    __metadata("design:type", String)
], PollingUnit.prototype, "name", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true }),
    __metadata("design:type", String)
], PollingUnit.prototype, "abbreviation", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true }),
    __metadata("design:type", String)
], PollingUnit.prototype, "units", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true }),
    __metadata("design:type", String)
], PollingUnit.prototype, "delimitation", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true }),
    __metadata("design:type", String)
], PollingUnit.prototype, "remark", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'registration_area_id', nullable: true }),
    __metadata("design:type", String)
], PollingUnit.prototype, "registrationAreaId", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'precise_location', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], PollingUnit.prototype, "preciseLocation", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'geography', spatialFeatureType: 'Point', srid: 4326, nullable: true }),
    __metadata("design:type", Object)
], PollingUnit.prototype, "geom", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'decimal', precision: 10, scale: 7, nullable: true }),
    __metadata("design:type", Object)
], PollingUnit.prototype, "latitude", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'decimal', precision: 10, scale: 7, nullable: true }),
    __metadata("design:type", Object)
], PollingUnit.prototype, "longitude", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'google_place_id', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], PollingUnit.prototype, "googlePlaceId", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'formatted_address', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], PollingUnit.prototype, "formattedAddress", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'google_map_url', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], PollingUnit.prototype, "googleMapUrl", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], PollingUnit.prototype, "viewport", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => ward_entity_1.Ward, ward => ward.pollingUnits, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'ward_id', referencedColumnName: 'id' }),
    __metadata("design:type", ward_entity_1.Ward)
], PollingUnit.prototype, "ward", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'ward_id' }),
    __metadata("design:type", String)
], PollingUnit.prototype, "wardId", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => lga_entity_1.Lga, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'lga_id', referencedColumnName: 'id' }),
    __metadata("design:type", lga_entity_1.Lga)
], PollingUnit.prototype, "lga", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'lga_id' }),
    __metadata("design:type", String)
], PollingUnit.prototype, "lgaId", void 0);
__decorate([
    (0, typeorm_1.ManyToOne)(() => state_entity_1.State, { onDelete: 'CASCADE' }),
    (0, typeorm_1.JoinColumn)({ name: 'state_id', referencedColumnName: 'id' }),
    __metadata("design:type", state_entity_1.State)
], PollingUnit.prototype, "state", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'state_id' }),
    __metadata("design:type", String)
], PollingUnit.prototype, "stateId", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'geofence_m', type: 'int', default: 75 }),
    __metadata("design:type", Number)
], PollingUnit.prototype, "geofenceM", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' }),
    __metadata("design:type", Date)
], PollingUnit.prototype, "createdAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' }),
    __metadata("design:type", Date)
], PollingUnit.prototype, "updatedAt", void 0);
exports.PollingUnit = PollingUnit = __decorate([
    (0, typeorm_1.Entity)('polling_units')
], PollingUnit);
