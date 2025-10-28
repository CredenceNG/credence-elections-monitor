import { Repository } from 'typeorm';
import { Approval } from '../entities/approval.entity';
import { Result } from '../entities/result.entity';
declare class RequestApprovalDto {
    target_type: 'incident' | 'result' | 'flag';
    target_id: string;
    action: 'verify' | 'reject' | 'close';
    note?: string;
}
declare class DecideApprovalDto {
    approval_id: string;
    approve: boolean;
    note?: string;
}
export declare class ApprovalsController {
    private approvals;
    private results;
    constructor(approvals: Repository<Approval>, results: Repository<Result>);
    request(dto: RequestApprovalDto): Promise<Approval>;
    decide(dto: DecideApprovalDto): Promise<{
        ok: boolean;
        reason: string;
        status?: undefined;
    } | {
        ok: boolean;
        status: "approved" | "rejected";
        reason?: undefined;
    }>;
}
export {};
