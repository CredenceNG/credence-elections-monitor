import { Repository } from 'typeorm';
import { PollingUnit } from '../entities/polling-unit.entity';
import { Flag } from '../entities/flag.entity';
import { AuditEvent } from '../entities/audit-event.entity';
import { WebhooksService } from '../integrations/webhooks.service';
import { PoliciesService } from '../policies/policies.service';
import { EventsService } from '../core/events.service';
import { Queue } from 'bullmq';
import { CreateFlagDto, EnqueueOcrDto, GetPuDto, NotifyDto } from './dto';
import { ResultChecksService } from '../results/result-checks.service';
import { Result } from '../entities/result.entity';
export declare class AgentController {
    private pus;
    private flags;
    private audits;
    private hooks;
    private policies;
    private events;
    private ocrQueue;
    private checks;
    private resultsRepo;
    constructor(pus: Repository<PollingUnit>, flags: Repository<Flag>, audits: Repository<AuditEvent>, hooks: WebhooksService, policies: PoliciesService, events: EventsService, ocrQueue: Queue, checks: ResultChecksService, resultsRepo: Repository<Result>);
    getPu(dto: GetPuDto): Promise<PollingUnit>;
    createFlag(req: any, dto: CreateFlagDto): Promise<{
        id: string;
    }>;
    notify(req: any, dto: NotifyDto): Promise<{
        ok: boolean;
    }>;
    enqueueOcr(req: any, dto: EnqueueOcrDto): Promise<{
        queued: boolean;
    }>;
    validateResult(body: any): Promise<import("../results/result-checks.service").ResultChecksOutput>;
    approveResult(req: any, body: any): Promise<{
        ok: boolean;
        reason: string;
        status?: undefined;
    } | {
        ok: boolean;
        status: string;
        reason?: undefined;
    }>;
}
