import { Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Sitrep } from '../entities/sitrep.entity';
import { SitrepService } from './sitrep.service';
import { JwtAuthGuard } from '../shared/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('state_admin','national_admin')
@Controller('admin/sitreps')
export class SitrepController {
  constructor(
    private svc: SitrepService,
    @InjectRepository(Sitrep) private repo: Repository<Sitrep>
  ) {}

  @Post('generate')
  async generate(@Query('lga_code') lga_code: string, @Query('date') date: string) {
    const d = date || new Date().toISOString().slice(0,10);
    return this.svc.generate(lga_code, d);
  }

  @Get()
  async list(@Query('lga_code') lga_code: string, @Query('date') date?: string) {
    const qb = this.repo.createQueryBuilder('s').where('s.lga_code = :lga', { lga: lga_code });
    if (date) qb.andWhere('s.report_date = :d', { d: date });
    return qb.orderBy('s.created_at','DESC').getMany();
  }
}
