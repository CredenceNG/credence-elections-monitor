import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MapsController } from './maps.controller';
import { PollingUnit } from '../entities/polling-unit.entity';
import { Incident } from '../entities/incident.entity';

@Module({
  imports: [TypeOrmModule.forFeature([PollingUnit, Incident])],
  controllers: [MapsController]
})
export class MapsModule {}
