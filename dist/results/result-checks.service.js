"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ResultChecksService = void 0;
const common_1 = require("@nestjs/common");
let ResultChecksService = class ResultChecksService {
    maxTurnoutRatio() {
        const p = process.env.RESULT_MAX_TURNOUT_RATIO;
        if (p)
            return Math.min(Math.max(parseFloat(p), 0), 1) || 0.95;
        return 0.95;
    }
    run(input) {
        const totals = Object.values(input.tallies || {})
            .map((v) => (typeof v === 'number' && isFinite(v) ? v : 0));
        const totalVotes = totals.reduce((a, b) => a + b, 0);
        const hints = [];
        let passes_sum = true;
        if (typeof input.reported_total === 'number') {
            if (input.reported_total !== totalVotes) {
                passes_sum = false;
                hints.push(`Sum of tallies (${totalVotes}) != reported_total (${input.reported_total})`);
            }
        }
        let turnout_ratio = undefined;
        let passes_turnout = undefined;
        const reg = input.registered_voters;
        if (typeof reg === 'number' && reg > 0) {
            turnout_ratio = totalVotes / reg;
            const maxRatio = this.maxTurnoutRatio();
            passes_turnout = turnout_ratio <= maxRatio;
            if (!passes_turnout) {
                hints.push(`Turnout ratio ${turnout_ratio.toFixed(3)} exceeds policy max ${maxRatio}`);
            }
        }
        if (Object.entries(input.tallies).some(([k, v]) => v < 0)) {
            hints.push('Negative vote count detected');
            passes_sum = false;
        }
        return {
            total_votes: totalVotes,
            passes_sum_check: passes_sum,
            turnout_ratio,
            passes_turnout,
            hints
        };
    }
};
exports.ResultChecksService = ResultChecksService;
exports.ResultChecksService = ResultChecksService = __decorate([
    (0, common_1.Injectable)()
], ResultChecksService);
