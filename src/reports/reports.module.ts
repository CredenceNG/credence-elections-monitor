import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReportsController } from './reports.controller';
import { Incident } from '../entities/incident.entity';
@Module({
  imports: [TypeOrmModule.forFeature([Incident])],
  controllers: [ReportsController]
})
export class ReportsModule {}
