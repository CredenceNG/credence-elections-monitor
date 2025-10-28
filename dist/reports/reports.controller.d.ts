import { Repository } from 'typeorm';
import { Incident } from '../entities/incident.entity';
export declare class ReportsController {
    private incidents;
    constructor(incidents: Repository<Incident>);
    createIncident(files: Express.Multer.File[], body: any): Promise<Incident>;
}
