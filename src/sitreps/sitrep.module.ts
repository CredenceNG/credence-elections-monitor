import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Sitrep } from '../entities/sitrep.entity';
import { Incident } from '../entities/incident.entity';
import { Result } from '../entities/result.entity';
import { SitrepService } from './sitrep.service';
import { SitrepController } from './sitrep.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Sitrep, Incident, Result])],
  providers: [SitrepService],
  controllers: [SitrepController]
})
export class SitrepModule {}
