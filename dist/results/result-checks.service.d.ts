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
export declare class ResultChecksService {
    maxTurnoutRatio(): number;
    run(input: ResultChecksInput): ResultChecksOutput;
}
