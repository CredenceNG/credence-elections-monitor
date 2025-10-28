import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import axios from 'axios';
import * as crypto from 'crypto';
import { Webhook } from '../entities/webhook.entity';

@Injectable()
export class WebhooksService {
  private logger = new Logger(WebhooksService.name);
  constructor(@InjectRepository(Webhook) private hooks: Repository<Webhook>) {}

  private sign(secret: string, payload: any) {
    const body = JSON.stringify(payload);
    const sig = crypto.createHmac('sha256', secret).update(body).digest('hex');
    return { body, sig };
  }

  async emit(orgId: string, eventType: string, payload: Record<string, any>) {
    const targets = await this.hooks.find({ where: { org_id: orgId, is_active: true } });
    const eligible = targets.filter(t => t.event_types.includes(eventType) || t.event_types.includes('*'));
    if (eligible.length === 0) {
      this.logger.log(`No webhook subscribers for org=${orgId} type=${eventType}`);
      return { delivered: 0 };
    }

    let delivered = 0;
    for (const t of eligible) {
      const { body, sig } = this.sign(t.secret, { event: eventType, data: payload, ts: Date.now() });
      try {
        const res = await axios.post(t.url, body, {
          headers: {
            'content-type': 'application/json',
            'x-webhook-signature': sig,
            'x-webhook-event': eventType,
            'x-webhook-org': orgId,
          },
          timeout: 8000,
        });
        this.logger.log(`Webhook sent: ${t.url} status=${res.status}`);
        delivered++;
      } catch (e: any) {
        this.logger.error(`Webhook failed: ${t.url} - ${e?.message}`);
      }
    }
    return { delivered };
  }
}
