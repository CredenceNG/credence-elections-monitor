import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { JwtAuthGuard } from '../shared/jwt-auth.guard';
import { Webhook } from '../entities/webhook.entity';

class CreateWebhookDto {
  org_id: string;
  url: string;
  secret: string;
  event_types: string[]; // e.g., ["incident.critical","result.verified","*"]
}

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('state_admin','national_admin')
@Controller('admin/webhooks')
export class WebhooksAdminController {
  constructor(@InjectRepository(Webhook) private repo: Repository<Webhook>) {}

  @Post()
  async create(@Body() dto: CreateWebhookDto) {
    const hook = this.repo.create({ ...dto, is_active: true });
    return this.repo.save(hook);
  }

  @Get(':org_id')
  async list(@Param('org_id') orgId: string) {
    return this.repo.find({ where: { org_id: orgId } });
  }
}
