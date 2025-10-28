import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResultsController } from './results.controller';
import { ResultChecksService } from './result-checks.service';
import { Result } from '../entities/result.entity';
@Module({
  imports: [TypeOrmModule.forFeature([Result])],
  controllers: [ResultsController],
  providers: [ResultChecksService]
})
export class ResultsModule {}
