import { Repository } from 'typeorm';
import { Sitrep } from '../entities/sitrep.entity';
import { SitrepService } from './sitrep.service';
export declare class SitrepController {
    private svc;
    private repo;
    constructor(svc: SitrepService, repo: Repository<Sitrep>);
    generate(lga_code: string, date: string): Promise<Sitrep>;
    list(lga_code: string, date?: string): Promise<Sitrep[]>;
}
