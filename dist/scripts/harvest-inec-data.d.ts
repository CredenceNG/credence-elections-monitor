#!/usr/bin/env ts-node
interface DropdownOption {
    value: string;
    text: string;
}
declare class INECHarvester {
    private browser;
    private page;
    private baseUrl;
    private stats;
    private connection;
    private results;
    init(): Promise<void>;
    close(): Promise<void>;
    loadForm(): Promise<void>;
    getStates(): Promise<DropdownOption[]>;
    selectStateAndGetLGAs(stateValue: string, stateName: string): Promise<DropdownOption[]>;
    selectLGAAndGetRAs(lgaValue: string, lgaName: string): Promise<DropdownOption[]>;
    selectRAAndGetPUs(raValue: string, raName: string): Promise<DropdownOption[]>;
    scrapePU(puValue: string, puName: string, context: {
        state: string;
        stateCode: string;
        lga: string;
        lgaCode: string;
        ra: string;
    }): Promise<void>;
    harvest(options?: {
        stateFilter?: string;
        lgaFilter?: string;
        limit?: number;
    }): Promise<void>;
    saveResults(): void;
    private sleep;
}
export { INECHarvester };
