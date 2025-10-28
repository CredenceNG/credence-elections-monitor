import { Controller, Post, UploadedFiles, UseGuards, UseInterceptors, Body } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FilesInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../shared/jwt-auth.guard';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Incident } from '../entities/incident.entity';
@ApiTags('Reporting')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('reports')
export class ReportsController {
  constructor(@InjectRepository(Incident) private incidents: Repository<Incident>) {}
  @Post('incidents')
  @UseInterceptors(FilesInterceptor('media'))
  async createIncident(@UploadedFiles() files: Express.Multer.File[], @Body() body: any) {
    const lat = parseFloat(body?.coords?.lat ?? body?.lat);
    const lon = parseFloat(body?.coords?.lon ?? body?.lon);
    const incident = this.incidents.create({
      puCode: body.pu_code,
      category: body.incident_type,
      severity: body.severity,
      description: body.description,
      device_ts: new Date(body.device_ts),
      coords: (isFinite(lat) && isFinite(lon)) ? `SRID=4326;POINT(${lon} ${lat})` : null
    });
    const saved = await this.incidents.save(incident);
    return saved;
  }
}
