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
exports.InecPollingUnit = void 0;
const typeorm_1 = require("typeorm");
let InecPollingUnit = class InecPollingUnit {
};
exports.InecPollingUnit = InecPollingUnit;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], InecPollingUnit.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'inec_code', unique: true }),
    __metadata("design:type", String)
], InecPollingUnit.prototype, "inecCode", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'pu_name' }),
    __metadata("design:type", String)
], InecPollingUnit.prototype, "puName", void 0);
__decorate([
    (0, typeorm_1.Column)(),
    __metadata("design:type", String)
], InecPollingUnit.prototype, "state", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'state_code' }),
    __metadata("design:type", String)
], InecPollingUnit.prototype, "stateCode", void 0);
__decorate([
    (0, typeorm_1.Column)(),
    __metadata("design:type", String)
], InecPollingUnit.prototype, "lga", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'lga_code', type: 'varchar', nullable: true }),
    __metadata("design:type", Object)
], InecPollingUnit.prototype, "lgaCode", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'registration_area' }),
    __metadata("design:type", String)
], InecPollingUnit.prototype, "registrationArea", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'varchar', nullable: true }),
    __metadata("design:type", Object)
], InecPollingUnit.prototype, "ward", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'delimitation_code', type: 'varchar', nullable: true }),
    __metadata("design:type", Object)
], InecPollingUnit.prototype, "delimitationCode", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'decimal', precision: 10, scale: 7, nullable: true }),
    __metadata("design:type", Object)
], InecPollingUnit.prototype, "latitude", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'decimal', precision: 10, scale: 7, nullable: true }),
    __metadata("design:type", Object)
], InecPollingUnit.prototype, "longitude", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'geography', spatialFeatureType: 'Point', srid: 4326, nullable: true }),
    __metadata("design:type", Object)
], InecPollingUnit.prototype, "geom", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'text', nullable: true }),
    __metadata("design:type", Object)
], InecPollingUnit.prototype, "address", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'formatted_address', type: 'text', nullable: true }),
    __metadata("design:type", Object)
], InecPollingUnit.prototype, "formattedAddress", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'registered_voters', type: 'integer', nullable: true }),
    __metadata("design:type", Object)
], InecPollingUnit.prototype, "registeredVoters", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'scraped_at', type: 'timestamp' }),
    __metadata("design:type", Date)
], InecPollingUnit.prototype, "scrapedAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'verified', type: 'boolean', default: false }),
    __metadata("design:type", Boolean)
], InecPollingUnit.prototype, "verified", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'data_source', default: 'INEC_CVR' }),
    __metadata("design:type", String)
], InecPollingUnit.prototype, "dataSource", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], InecPollingUnit.prototype, "metadata", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'created_at' }),
    __metadata("design:type", Date)
], InecPollingUnit.prototype, "createdAt", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)({ name: 'updated_at' }),
    __metadata("design:type", Date)
], InecPollingUnit.prototype, "updatedAt", void 0);
exports.InecPollingUnit = InecPollingUnit = __decorate([
    (0, typeorm_1.Entity)('inec_polling_units'),
    (0, typeorm_1.Index)(['state', 'lga', 'ward']),
    (0, typeorm_1.Index)(['inecCode'], { unique: true })
], InecPollingUnit);
