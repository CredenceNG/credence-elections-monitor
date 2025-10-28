import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiQuery } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { State } from '../entities/state.entity';
import { Lga } from '../entities/lga.entity';
import { Ward } from '../entities/ward.entity';
import { PollingUnit } from '../entities/polling-unit.entity';
@ApiTags('Reference')
@Controller('reference')
export class ReferenceController {
  constructor(
    @InjectRepository(State) private states: Repository<State>,
    @InjectRepository(Lga) private lgas: Repository<Lga>,
    @InjectRepository(Ward) private wards: Repository<Ward>,
    @InjectRepository(PollingUnit) private pus: Repository<PollingUnit>,
  ) {}
  @Get('states')
  @ApiQuery({ name: 'q', required: false, description: 'Search states by name (case-insensitive partial match)' })
  async listStates(@Query('q') q?: string) {
    const where = q ? { name: ILike(`%${q}%`) } : {};
    return this.states.find({ where, order: { name: 'ASC' } });
  }
  @Get('lgas')
  @ApiQuery({ name: 'state_id', required: false, description: 'State ID to filter LGAs' })
  @ApiQuery({ name: 'state_code', required: false, description: 'State code to filter LGAs' })
  async listLgas(@Query('state_id') stateId?: string, @Query('state_code') stateCode?: string) {
    const where: any = {};
    if (stateId) where.stateId = stateId;
    else if (stateCode) {
      const state = await this.states.findOne({ where: { code: stateCode } });
      if (state) where.stateId = state.id;
    }
    return this.lgas.find({ where, order: { name: 'ASC' } });
  }
  @Get('wards')
  @ApiQuery({ name: 'lga_id', required: false, description: 'LGA ID to filter wards' })
  @ApiQuery({ name: 'lga_code', required: false, description: 'LGA code to filter wards' })
  async listWards(@Query('lga_id') lgaId?: string, @Query('lga_code') lgaCode?: string) {
    const where: any = {};
    if (lgaId) where.lgaId = lgaId;
    else if (lgaCode) {
      const lga = await this.lgas.findOne({ where: { code: lgaCode } });
      if (lga) where.lgaId = lga.id;
    }
    return this.wards.find({ where, order: { name: 'ASC' } });
  }
  @Get('polling-units')
  @ApiQuery({ name: 'wardId', required: false, description: 'Ward ID to filter polling units' })
  @ApiQuery({ name: 'ward_code', required: false, description: 'Ward code to filter polling units' })
  @ApiQuery({ name: 'code', required: false, description: 'Exact polling unit code' })
  @ApiQuery({ name: 'within', required: false, description: 'Geo search: "lat,lon,radius_meters" (e.g., "6.5244,3.3792,5000")' })
  @ApiQuery({ name: 'q', required: false, description: 'Search polling units by name (case-insensitive partial match)' })
  @ApiQuery({ name: 'limit', required: false, description: 'Maximum number of results (default: 100)' })
  async searchPU(
    @Query('wardId') wardId?: string,
    @Query('ward_code') wardCode?: string,
    @Query('code') code?: string,
    @Query('within') within?: string,
    @Query('q') q?: string,
    @Query('limit') limitParam?: string
  ) {
    const limit = limitParam ? parseInt(limitParam, 10) : 100;
    
    if (within) {
      const [lat, lon, radius] = within.split(',').map((s) => parseFloat(s));
      return this.pus
        .createQueryBuilder('pu')
        .where('ST_DWithin(pu.geom, ST_SetSRID(ST_MakePoint(:lon,:lat),4326)::geography, :radius)', { lon, lat, radius })
        .limit(limit)
        .getMany();
    }
    
    const where: any = {};
    if (wardId) where.wardId = wardId;
    if (wardCode) where.wardCode = wardCode;
    if (code) where.code = code;
    if (q) where.name = ILike(`%${q}%`);
    return this.pus.find({ where, take: limit });
  }

  @Get('polling-units/search')
  @ApiQuery({ name: 'q', required: true, description: 'Search query (code or name)' })
  @ApiQuery({ name: 'limit', required: false, description: 'Maximum results (default: 10)' })
  async searchPollingUnits(
    @Query('q') query: string,
    @Query('limit') limitParam?: string,
  ) {
    const limit = limitParam ? parseInt(limitParam, 10) : 10;
    
    if (!query || query.length < 3) {
      return [];
    }
    
    // Search by code (exact or prefix) OR name (partial)
    const units = await this.pus
      .createQueryBuilder('pu')
      .leftJoinAndSelect('pu.ward', 'ward')
      .leftJoinAndSelect('pu.lga', 'lga')
      .leftJoinAndSelect('pu.state', 'state')
      .where('pu.code ILIKE :code OR pu.name ILIKE :name', {
        code: `${query}%`,
        name: `%${query}%`,
      })
      .andWhere('pu.latitude IS NOT NULL')
      .andWhere('pu.longitude IS NOT NULL')
      .take(limit)
      .getMany();
    
    return units;
  }
}
