import { Repository } from 'typeorm';
import { Webhook } from '../entities/webhook.entity';
declare class CreateWebhookDto {
    org_id: string;
    url: string;
    secret: string;
    event_types: string[];
}
export declare class WebhooksAdminController {
    private repo;
    constructor(repo: Repository<Webhook>);
    create(dto: CreateWebhookDto): Promise<Webhook>;
    list(orgId: string): Promise<Webhook[]>;
}
export {};
