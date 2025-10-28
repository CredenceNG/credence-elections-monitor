export declare class InecPollingUnit {
    id: string;
    inecCode: string;
    puName: string;
    state: string;
    stateCode: string;
    lga: string;
    lgaCode: string | null;
    registrationArea: string;
    ward: string | null;
    delimitationCode: string | null;
    latitude: number | null;
    longitude: number | null;
    geom: any | null;
    address: string | null;
    formattedAddress: string | null;
    registeredVoters: number | null;
    scrapedAt: Date;
    verified: boolean;
    dataSource: string;
    metadata: any;
    createdAt: Date;
    updatedAt: Date;
}
