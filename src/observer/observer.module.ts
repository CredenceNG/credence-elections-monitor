import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ObserverController } from './observer.controller';
import { ObserverAssignment } from '../entities/observer-assignment.entity';
import { PollingUnit } from '../entities/polling-unit.entity';
import { User } from '../entities/user.entity';
import { Checkin } from '../entities/checkin.entity';
@Module({
  imports: [TypeOrmModule.forFeature([ObserverAssignment, PollingUnit, User, Checkin])],
  controllers: [ObserverController]
})
export class ObserverModule {}
