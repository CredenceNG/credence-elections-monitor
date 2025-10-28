"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PoliciesService = void 0;
const common_1 = require("@nestjs/common");
const fs = require("fs");
const path = require("path");
const yaml = require("yaml");
let PoliciesService = class PoliciesService {
    constructor() {
        this.policy = {};
    }
    load(filePath) {
        const p = filePath || process.env.POLICY_FILE || path.resolve(process.cwd(), 'policies', 'default.policy.yaml');
        if (!fs.existsSync(p))
            return;
        const raw = fs.readFileSync(p, 'utf-8');
        this.policy = p.endsWith('.yaml') || p.endsWith('.yml') ? yaml.parse(raw) : JSON.parse(raw);
    }
    get() { return this.policy; }
    classifyIncident(text) {
        var _a;
        const pol = ((_a = this.policy) === null || _a === void 0 ? void 0 : _a.incident) || {};
        const critical = (pol.critical_keywords || []);
        const high = (pol.high_keywords || []);
        const t = (text || '').toLowerCase();
        if (critical.some(k => t.includes(k)))
            return 'critical';
        if (high.some(k => t.includes(k)))
            return 'high';
        return 'medium';
    }
};
exports.PoliciesService = PoliciesService;
exports.PoliciesService = PoliciesService = __decorate([
    (0, common_1.Injectable)()
], PoliciesService);
