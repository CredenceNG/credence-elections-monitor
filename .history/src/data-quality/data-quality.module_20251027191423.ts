import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataQualityController } from './data-quality.controller';
import { PollingUnit } from '../entities/polling-unit.entity';
import { State } from '../entities/state.entity';

@Module({
  imports: [TypeOrmModule.forFeature([PollingUnit, State])],
  controllers: [DataQualityController],
})
export class DataQualityModule {}
