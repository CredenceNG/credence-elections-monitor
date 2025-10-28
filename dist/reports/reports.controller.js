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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportsController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const platform_express_1 = require("@nestjs/platform-express");
const jwt_auth_guard_1 = require("../shared/jwt-auth.guard");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const incident_entity_1 = require("../entities/incident.entity");
let ReportsController = class ReportsController {
    constructor(incidents) {
        this.incidents = incidents;
    }
    async createIncident(files, body) {
        var _a, _b, _c, _d;
        const lat = parseFloat((_b = (_a = body === null || body === void 0 ? void 0 : body.coords) === null || _a === void 0 ? void 0 : _a.lat) !== null && _b !== void 0 ? _b : body === null || body === void 0 ? void 0 : body.lat);
        const lon = parseFloat((_d = (_c = body === null || body === void 0 ? void 0 : body.coords) === null || _c === void 0 ? void 0 : _c.lon) !== null && _d !== void 0 ? _d : body === null || body === void 0 ? void 0 : body.lon);
        const incident = this.incidents.create({
            puCode: body.pu_code,
            category: body.incident_type,
            severity: body.severity,
            description: body.description,
            device_ts: new Date(body.device_ts),
            coords: (isFinite(lat) && isFinite(lon)) ? `SRID=4326;POINT(${lon} ${lat})` : null
        });
        const saved = await this.incidents.save(incident);
        return saved;
    }
};
exports.ReportsController = ReportsController;
__decorate([
    (0, common_1.Post)('incidents'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FilesInterceptor)('media')),
    __param(0, (0, common_1.UploadedFiles)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Array, Object]),
    __metadata("design:returntype", Promise)
], ReportsController.prototype, "createIncident", null);
exports.ReportsController = ReportsController = __decorate([
    (0, swagger_1.ApiTags)('Reporting'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.Controller)('reports'),
    __param(0, (0, typeorm_1.InjectRepository)(incident_entity_1.Incident)),
    __metadata("design:paramtypes", [typeorm_2.Repository])
], ReportsController);
