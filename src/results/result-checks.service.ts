import { Injectable } from '@nestjs/common';

export interface ResultChecksInput {
  tallies: Record<string, number>;
  reported_total?: number;
  registered_voters?: number;
}

export interface ResultChecksOutput {
  total_votes: number;
  passes_sum_check: boolean;
  turnout_ratio?: number;
  passes_turnout?: boolean;
  hints: string[];
}

@Injectable()
export class ResultChecksService {
  maxTurnoutRatio(): number {
    const p = process.env.RESULT_MAX_TURNOUT_RATIO;
    if (p) return Math.min(Math.max(parseFloat(p), 0), 1) || 0.95;
    return 0.95;
  }

  run(input: ResultChecksInput): ResultChecksOutput {
    const totals = Object.values(input.tallies || {})
      .map((v) => (typeof v === 'number' && isFinite(v) ? v : 0));
    const totalVotes = totals.reduce((a, b) => a + b, 0);
    const hints: string[] = [];

    let passes_sum = true;
    if (typeof input.reported_total === 'number') {
      if (input.reported_total !== totalVotes) {
        passes_sum = false;
        hints.push(`Sum of tallies (${totalVotes}) != reported_total (${input.reported_total})`);
      }
    }

    let turnout_ratio: number | undefined = undefined;
    let passes_turnout: boolean | undefined = undefined;
    const reg = input.registered_voters;
    if (typeof reg === 'number' && reg > 0) {
      turnout_ratio = totalVotes / reg;
      const maxRatio = this.maxTurnoutRatio();
      passes_turnout = turnout_ratio <= maxRatio;
      if (!passes_turnout) {
        hints.push(`Turnout ratio ${turnout_ratio.toFixed(3)} exceeds policy max ${maxRatio}`);
      }
    }

    // Negative votes check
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
}
