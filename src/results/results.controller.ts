import { Controller, Post, UseGuards, UseInterceptors, UploadedFile, Body } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../shared/jwt-auth.guard';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Result } from '../entities/result.entity';
import { ResultChecksService } from './result-checks.service';
@ApiTags('Results')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('results')
export class ResultsController {
  constructor(@InjectRepository(Result) private results: Repository<Result>, private checks: ResultChecksService) {}
  @Post('submit')
  @UseInterceptors(FileInterceptor('result_sheet'))
  async submit(@UploadedFile() file: Express.Multer.File, @Body() body: any) {
    const tallies = JSON.parse(body.tallies_json || '{}');
    const result = this.results.create({
      puCode: body.pu_code,
      tallies,
      device_ts: new Date(body.device_ts)
    });
    const saved = await this.results.save(result);
    return saved;
  }
}
