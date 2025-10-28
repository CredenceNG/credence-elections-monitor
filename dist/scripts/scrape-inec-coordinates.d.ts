#!/usr/bin/env ts-node
interface INECPollingUnit {
    code: string;
    name: string;
    state: string;
    lga: string;
    ward: string;
    registrationArea: string;
    latitude?: number;
    longitude?: number;
    address?: string;
    delimitationCode?: string;
    scraped_at: string;
    success: boolean;
    error?: string;
}
declare class INECScraper {
    private browser;
    private baseUrl;
    private results;
    private failedCodes;
    init(): Promise<void>;
    close(): Promise<void>;
    scrapePollingUnit(puCode: string): Promise<INECPollingUnit>;
    scrapeMultiple(puCodes: string[], delayMs?: number): Promise<INECPollingUnit[]>;
    saveResults(filename: string): void;
    updateDatabase(): Promise<void>;
    private sleep;
}
export { INECScraper };
