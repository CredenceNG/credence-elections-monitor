import { Body, Controller, Get, Post, Put, Param, Req, UseGuards, NotFoundException, BadRequestException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtAuthGuard } from '../shared/jwt-auth.guard';
import { ObserverAssignment } from '../entities/observer-assignment.entity';
import { PollingUnit } from '../entities/polling-unit.entity';
import { Checkin } from '../entities/checkin.entity';
import { CheckInDto, UpdateCoordinatesDto } from './dto';

@ApiTags('Observer')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('observer')
export class ObserverController {
  constructor(
    @InjectRepository(ObserverAssignment) private assigns: Repository<ObserverAssignment>,
    @InjectRepository(PollingUnit) private pus: Repository<PollingUnit>,
    @InjectRepository(Checkin) private checkins: Repository<Checkin>,
  ) {}
  @Get('profile')
  async profile(@Req() req: any) {
    const userId = req.user.userId;
    const current = await this.assigns.findOne({ where: { userId } });
    return {
      id: userId,
      roles: req.user.roles,
      current_assignment: current ? {
        pu_code: current.puCode,
        start_at: current.start_at,
        end_at: current.end_at
      } : null
    };
  }
  @Post('check-in')
  async checkIn(@Req() req: any, @Body() body: CheckInDto) {
    const userId = req.user.userId;
    const assign = await this.assigns.findOne({ where: { userId, puCode: body.pu_code } });
    if (!assign) return { allowed: false, reason: 'No active assignment' };
    const pu = await this.pus.findOne({ where: { code: body.pu_code } });
    if (!pu || !pu.geom) return { allowed: false, reason: 'PU not geocoded' };
    const [lon, lat] = (body.coords && [body.coords.lon, body.coords.lat]) as [number, number];
    const geofence = pu.geofenceM || 75;
    const row = await this.pus.createQueryBuilder('pu')
      .select("ST_DWithin(pu.geom, ST_SetSRID(ST_MakePoint(:lon,:lat),4326)::geography, :r)", "inside")
      .where("pu.code = :code", { code: pu.code })
      .setParameters({ lon, lat, r: geofence })
      .getRawOne();
    const inside = row ? row.inside : false;
    await this.checkins.save(this.checkins.create({
      user_id: userId,
      pu_code: body.pu_code,
      coords: (lon!=null && lat!=null) ? `SRID=4326;POINT(${lon} ${lat})` : null,
      device_ts: new Date(body.device_ts),
      notes: body.notes
    }));
    return { allowed: !!inside, inside_geofence: !!inside, geofence_m: geofence };
  }
}
