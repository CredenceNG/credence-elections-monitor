import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminController } from './admin.controller';
import { ImportController } from './import.controller';
import { ObserverAssignment } from '../entities/observer-assignment.entity';
import { User } from '../entities/user.entity';
import { PollingUnit } from '../entities/polling-unit.entity';
import { Webhook } from '../entities/webhook.entity';
import { Approval } from '../entities/approval.entity';
import { State } from '../entities/state.entity';
import { Lga } from '../entities/lga.entity';
import { Ward } from '../entities/ward.entity';
import { Result } from '../entities/result.entity';
import { ApprovalsController } from './approvals.controller';
import { WebhooksAdminController } from './webhooks.controller';
@Module({
  imports: [TypeOrmModule.forFeature([ObserverAssignment, User, PollingUnit, Webhook, State, Lga, Ward, Approval, Result])],
  controllers: [AdminController, WebhooksAdminController, ImportController, ApprovalsController]
})
export class AdminModule {}
