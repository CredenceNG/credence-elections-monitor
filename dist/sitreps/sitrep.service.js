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
exports.SitrepService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const sitrep_entity_1 = require("../entities/sitrep.entity");
const incident_entity_1 = require("../entities/incident.entity");
const result_entity_1 = require("../entities/result.entity");
let SitrepService = class SitrepService {
    constructor(repo, incidents, results) {
        this.repo = repo;
        this.incidents = incidents;
        this.results = results;
    }
    async generate(lga_code, dateISO) {
        const date = new Date(dateISO);
        const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0));
        const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1, 0, 0, 0));
        const incRows = await this.incidents.createQueryBuilder('i')
            .where('i.lga_code = :lga', { lga: lga_code })
            .andWhere('i.server_ts >= :start AND i.server_ts < :end', { start, end })
            .andWhere('(i.duplicate_of IS NULL)')
            .getMany();
        const resRows = await this.results.createQueryBuilder('r')
            .where('r.server_ts >= :start AND r.server_ts < :end', { start, end })
            .andWhere('r.pu_code LIKE :prefix', { prefix: `${lga_code}-%` })
            .getMany();
        const bySeverity = {};
        for (const i of incRows) {
            const s = i.severity || 'unknown';
            bySeverity[s] = (bySeverity[s] || 0) + 1;
        }
        const resultStatus = {};
        for (const r of resRows) {
            resultStatus[r.status] = (resultStatus[r.status] || 0) + 1;
        }
        const stats = {
            lga_code,
            date: dateISO.slice(0, 10),
            incidents_total: incRows.length,
            incidents_by_severity: bySeverity,
            results_total: resRows.length,
            results_by_status: resultStatus
        };
        const summary = `LGA ${lga_code} | ${stats.date}: ${stats.incidents_total} incidents (${Object.entries(bySeverity).map(([k, v]) => k + ':' + v).join(', ') || 'none'}); results ${stats.results_total} (${Object.entries(resultStatus).map(([k, v]) => k + ':' + v).join(', ') || 'none'}).`;
        const sitrep = this.repo.create({ lga_code, report_date: stats.date, stats, summary });
        return this.repo.save(sitrep);
    }
};
exports.SitrepService = SitrepService;
exports.SitrepService = SitrepService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(sitrep_entity_1.Sitrep)),
    __param(1, (0, typeorm_1.InjectRepository)(incident_entity_1.Incident)),
    __param(2, (0, typeorm_1.InjectRepository)(result_entity_1.Result)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository])
], SitrepService);
