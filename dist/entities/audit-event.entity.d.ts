export declare class AuditEvent {
    id: string;
    actor_user_id: string;
    action: string;
    target_type?: string;
    target_id?: string;
    meta: Record<string, any>;
    created_at: Date;
}
