export declare class Approval {
    id: string;
    target_type: 'incident' | 'result' | 'flag';
    target_id: string;
    action: 'verify' | 'reject' | 'close';
    status: 'pending' | 'approved' | 'rejected';
    note?: string;
    decided_by?: string;
    decided_at?: Date;
    created_at: Date;
}
