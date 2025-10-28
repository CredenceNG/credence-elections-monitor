import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { JwtAuthGuard } from '../shared/jwt-auth.guard';
import { Approval } from '../entities/approval.entity';
import { Result } from '../entities/result.entity';

class RequestApprovalDto {
  target_type: 'incident'|'result'|'flag';
  target_id: string;
  action: 'verify'|'reject'|'close';
  note?: string;
}

class DecideApprovalDto {
  approval_id: string;
  approve: boolean;
  note?: string;
}

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('supervisor','state_admin','national_admin')
@Controller('admin/approvals')
export class ApprovalsController {
  constructor(
    @InjectRepository(Approval) private approvals: Repository<Approval>,
    @InjectRepository(Result) private results: Repository<Result>,
  ) {}

  @Post('request')
  async request(@Body() dto: RequestApprovalDto) {
    const a = this.approvals.create({ ...dto, status: 'pending' });
    return this.approvals.save(a);
  }

  @Post('decide')
  async decide(@Body() dto: DecideApprovalDto) {
    const a = await this.approvals.findOne({ where: { id: dto.approval_id } });
    if (!a) return { ok: false, reason: 'not_found' };
    a.status = dto.approve ? 'approved' : 'rejected';
    a.decided_at = new Date();
    a.note = dto.note;
    await this.approvals.save(a);

    // Apply side-effect for result verification/rejection
    if (a.target_type === 'result' && a.action === 'verify') {
      await this.results.update(a.target_id, { status: dto.approve ? 'verified' : 'rejected' });
    }
    return { ok: true, status: a.status };
  }
}
