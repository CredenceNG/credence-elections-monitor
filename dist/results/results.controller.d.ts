import { Repository } from 'typeorm';
import { Result } from '../entities/result.entity';
import { ResultChecksService } from './result-checks.service';
export declare class ResultsController {
    private results;
    private checks;
    constructor(results: Repository<Result>, checks: ResultChecksService);
    submit(file: Express.Multer.File, body: any): Promise<Result>;
}
