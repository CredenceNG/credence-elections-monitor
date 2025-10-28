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
declare class INECScraperV2 {
    private browser;
    private baseUrl;
    private results;
    private failedCodes;
    init(): Promise<void>;
    close(): Promise<void>;
    parsePUCode(code: string): {
        state?: string;
        lga?: string;
        ward?: string;
        puName?: string;
    };
    scrapePollingUnitByForm(puCode: string): Promise<INECPollingUnit>;
    saveResults(filename: string): void;
}
export { INECScraperV2 };
