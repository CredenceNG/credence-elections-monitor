import { Repository } from 'typeorm';
import { Webhook } from '../entities/webhook.entity';
export declare class WebhooksService {
    private hooks;
    private logger;
    constructor(hooks: Repository<Webhook>);
    private sign;
    emit(orgId: string, eventType: string, payload: Record<string, any>): Promise<{
        delivered: number;
    }>;
}
