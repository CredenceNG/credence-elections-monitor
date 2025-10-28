export declare class GetPuDto {
    pu_code: string;
}
export declare class CreateFlagDto {
    target_type: 'incident' | 'result';
    target_id: string;
    reason: string;
    details?: string;
    severity?: 'low' | 'medium' | 'high' | 'critical';
}
export declare class NotifyDto {
    event_type: string;
    org_id: string;
    payload: Record<string, any>;
}
export declare class EnqueueOcrDto {
    media_id: string;
    result_id: string;
}
