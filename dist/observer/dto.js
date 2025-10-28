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
exports.UpdateCoordinatesDto = exports.CheckInDto = void 0;
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
class CheckInDto {
}
exports.CheckInDto = CheckInDto;
class UpdateCoordinatesDto {
}
exports.UpdateCoordinatesDto = UpdateCoordinatesDto;
__decorate([
    (0, swagger_1.ApiProperty)({
        description: 'Latitude in decimal degrees (Nigeria: 2°N to 15°N)',
        example: 9.0820,
        minimum: 2,
        maximum: 15
    }),
    (0, class_validator_1.IsLatitude)(),
    (0, class_validator_1.Min)(2, { message: 'Latitude must be within Nigeria bounds (2°N to 15°N)' }),
    (0, class_validator_1.Max)(15, { message: 'Latitude must be within Nigeria bounds (2°N to 15°N)' }),
    __metadata("design:type", Number)
], UpdateCoordinatesDto.prototype, "latitude", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({
        description: 'Longitude in decimal degrees (Nigeria: 2°E to 16°E)',
        example: 8.6753,
        minimum: 2,
        maximum: 16
    }),
    (0, class_validator_1.IsLongitude)(),
    (0, class_validator_1.Min)(2, { message: 'Longitude must be within Nigeria bounds (2°E to 16°E)' }),
    (0, class_validator_1.Max)(16, { message: 'Longitude must be within Nigeria bounds (2°E to 16°E)' }),
    __metadata("design:type", Number)
], UpdateCoordinatesDto.prototype, "longitude", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({
        description: 'GPS accuracy in meters (optional)',
        example: 10,
        required: false
    }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], UpdateCoordinatesDto.prototype, "accuracy_m", void 0);
__decorate([
    (0, swagger_1.ApiProperty)({
        description: 'Notes about the location or how coordinates were obtained',
        example: 'Coordinates taken from polling unit entrance',
        required: false
    }),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateCoordinatesDto.prototype, "notes", void 0);
