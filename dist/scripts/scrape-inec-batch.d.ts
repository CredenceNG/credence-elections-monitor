#!/usr/bin/env ts-node
interface ScrapedPU {
    code: string;
    name: string;
    state: string;
    stateCode: string;
    lga: string;
    lgaCode: string;
    registrationArea: string;
    ward: string;
    latitude: number | null;
    longitude: number | null;
    address: string | null;
    success: boolean;
    error?: string;
}
declare class INECBatchScraper {
    private browser;
    private connection;
    private baseUrl;
    private results;
    private stats;
    init(): Promise<void>;
    close(): Promise<void>;
    getPollingUnitsToScrape(state?: string, lga?: string, limit?: number): Promise<string[]>;
    scrapePU(code: string): Promise<ScrapedPU>;
    saveToDatabase(): Promise<void>;
    run(codes: string[], delayMs?: number): Promise<void>;
}
export { INECBatchScraper };
