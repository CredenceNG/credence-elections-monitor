import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReferenceController } from './reference.controller';
import { State } from '../entities/state.entity';
import { Lga } from '../entities/lga.entity';
import { Ward } from '../entities/ward.entity';
import { PollingUnit } from '../entities/polling-unit.entity';
@Module({
  imports: [TypeOrmModule.forFeature([State, Lga, Ward, PollingUnit])],
  controllers: [ReferenceController]
})
export class ReferenceModule {}
