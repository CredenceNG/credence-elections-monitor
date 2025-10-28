export declare class Webhook {
    id: string;
    org_id: string;
    url: string;
    secret: string;
    event_types: string[];
    is_active: boolean;
    created_at: Date;
}
