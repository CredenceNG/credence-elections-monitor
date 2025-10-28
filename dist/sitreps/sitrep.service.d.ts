import { Repository } from 'typeorm';
import { Sitrep } from '../entities/sitrep.entity';
import { Incident } from '../entities/incident.entity';
import { Result } from '../entities/result.entity';
export declare class SitrepService {
    private repo;
    private incidents;
    private results;
    constructor(repo: Repository<Sitrep>, incidents: Repository<Incident>, results: Repository<Result>);
    generate(lga_code: string, dateISO: string): Promise<Sitrep>;
}
