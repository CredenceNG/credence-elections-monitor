import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtAuthGuard } from '../shared/jwt-auth.guard';
import { PollingUnit } from '../entities/polling-unit.entity';
import { Flag } from '../entities/flag.entity';
import { AuditEvent } from '../entities/audit-event.entity';
import { WebhooksService } from '../integrations/webhooks.service';
import { PoliciesService } from '../policies/policies.service';
import { EventsService } from '../core/events.service';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bullmq';
import { CreateFlagDto, EnqueueOcrDto, GetPuDto, NotifyDto } from './dto';
import { ResultChecksService } from '../results/result-checks.service';
import { Result } from '../entities/result.entity';

@ApiTags('Agent')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('agent/tools')
export class AgentController {
  constructor(
    @InjectRepository(PollingUnit) private pus: Repository<PollingUnit>,
    @InjectRepository(Flag) private flags: Repository<Flag>,
    @InjectRepository(AuditEvent) private audits: Repository<AuditEvent>,
    private hooks: WebhooksService,
    private policies: PoliciesService,
    private events: EventsService,
    @InjectQueue('ocr') private ocrQueue: Queue,
    private checks: ResultChecksService,
    @InjectRepository(Result) private resultsRepo: Repository<Result>
  ) {
    this.policies.load();
  }

  @Post('get-pu')
  async getPu(@Body() dto: GetPuDto) {
    return this.pus.findOneByOrFail({ code: dto.pu_code });
  }

  @Post('create-flag')
  async createFlag(@Req() req: any, @Body() dto: CreateFlagDto) {
    const flag = this.flags.create({
      ...dto,
      severity: dto.severity || 'medium',
      created_by: req.user?.userId
    });
    const saved = await this.flags.save(flag);
    await this.audits.save(this.audits.create({
      actor_user_id: req.user?.userId,
      action: 'flag.create',
      target_type: dto.target_type,
      target_id: dto.target_id,
      meta: { reason: dto.reason, severity: dto.severity }
    }));
    await this.events.emit('flag.created', { id: saved.id, ...dto });
    return { id: saved.id };
  }

  @Post('notify')
  async notify(@Req() req: any, @Body() dto: NotifyDto) {
    await this.hooks.emit(dto.org_id, dto.event_type, dto.payload);
    await this.audits.save(this.audits.create({
      actor_user_id: req.user?.userId,
      action: 'notify',
      target_type: 'org',
      target_id: dto.org_id,
      meta: { event_type: dto.event_type }
    }));
    return { ok: true };
  }

  @Post('enqueue-ocr')
  async enqueueOcr(@Req() req: any, @Body() dto: EnqueueOcrDto) {
    await this.ocrQueue.add('ocr', { media_id: dto.media_id, result_id: dto.result_id });
    await this.audits.save(this.audits.create({
      actor_user_id: req.user?.userId,
      action: 'ocr.enqueue',
      target_type: 'result',
      target_id: dto.result_id,
      meta: { media_id: dto.media_id }
    }));
    return { queued: true };
  }
}

  @Post('validate-result')
  async validateResult(@Body() body: any) {
    // body: { tallies: {...}, reported_total?, registered_voters? }
    const analysis = this.checks.run({ tallies: body.tallies || {}, reported_total: body.reported_total, registered_voters: body.registered_voters });
    return analysis;
  }

  @Post('approve-result')
  async approveResult(@Req() req: any, @Body() body: any) {
    // body: { result_id, approve: boolean, note? }
    const res = await this.resultsRepo.findOne({ where: { id: body.result_id } });
    if (!res) return { ok: false, reason: 'not_found' };
    await this.resultsRepo.update(res.id, { status: body.approve ? 'verified' : 'rejected' });
    return { ok: true, status: body.approve ? 'verified' : 'rejected' };
  }
}
