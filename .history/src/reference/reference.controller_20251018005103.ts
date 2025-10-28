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
  @ApiQuery({ name: 'state_code', required: true, description: 'State code to filter LGAs' })
  async listLgas(@Query('state_code') stateCode: string) {
    return this.lgas.find({ where: { stateCode }, order: { name: 'ASC' } });
  }
  @Get('wards')
  @ApiQuery({ name: 'lga_code', required: true, description: 'LGA code to filter wards' })
  async listWards(@Query('lga_code') lgaCode: string) {
    return this.wards.find({ where: { lgaCode }, order: { name: 'ASC' } });
  }
  @Get('polling-units')
  @ApiQuery({ name: 'ward_code', required: false, description: 'Ward code to filter polling units' })
  @ApiQuery({ name: 'within', required: false, description: 'Geo search: "lat,lon,radius_meters" (e.g., "6.5244,3.3792,5000")' })
  @ApiQuery({ name: 'q', required: false, description: 'Search polling units by name (case-insensitive partial match)' })
  @ApiQuery({ name: 'limit', required: false, description: 'Maximum number of results (default: 100)' })
  async searchPU(
    @Query('ward_code') wardCode?: string,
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
    if (wardCode) where.wardCode = wardCode;
    if (q) where.name = ILike(`%${q}%`);
    return this.pus.find({ where, take: limit });
  }
}
