export declare class Flag {
    id: string;
    target_type: 'incident' | 'result';
    target_id: string;
    reason: string;
    details?: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    created_at: Date;
    created_by?: string;
}
