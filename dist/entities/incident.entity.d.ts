export declare class Incident {
    id: string;
    puCode: string;
    category: string;
    severity: string;
    description: string;
    device_ts: Date;
    coords: string | null;
    ward_code?: string;
    lga_code?: string;
    duplicate_of?: string;
    server_ts: Date;
}
