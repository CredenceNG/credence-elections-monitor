import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AgentController } from './agent.controller';
import { PollingUnit } from '../entities/polling-unit.entity';
import { Flag } from '../entities/flag.entity';
import { AuditEvent } from '../entities/audit-event.entity';
import { Webhook } from '../entities/webhook.entity';
import { Result } from '../entities/result.entity';
import { WebhooksService } from '../integrations/webhooks.service';
import { PoliciesService } from '../policies/policies.service';
import { EventsService } from '../core/events.service';
import { ResultChecksService } from '../results/result-checks.service';
import { BullModule } from '@nestjs/bull';

@Module({
  imports: [
    TypeOrmModule.forFeature([PollingUnit, Flag, AuditEvent, Webhook, Result]),
    BullModule.registerQueue({ name: 'ocr' })
  ],
  controllers: [AgentController],
  providers: [WebhooksService, PoliciesService, EventsService, ResultChecksService],
  exports: []
})
export class AgentModule {}
