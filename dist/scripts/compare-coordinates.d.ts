#!/usr/bin/env ts-node
interface ComparisonResult {
    code: string;
    name: string;
    state: string;
    lga: string;
    existing: {
        lat: number | null;
        lon: number | null;
        valid: boolean;
    };
    inec: {
        lat: number | null;
        lon: number | null;
        scraped: boolean;
    };
    distance: number | null;
    status: 'MATCH' | 'DIFFERENT' | 'MISSING_EXISTING' | 'MISSING_INEC' | 'BOTH_MISSING';
}
declare function compareCoordinates(state?: string, lga?: string): Promise<{
    results: ComparisonResult[];
    stats: {
        total: any;
        match: number;
        different: number;
        missingExisting: number;
        missingInec: number;
        bothMissing: number;
        needsScraping: number;
        needsUpdate: number;
    };
}>;
export { compareCoordinates };
