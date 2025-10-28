import { Lga } from './lga.entity';
import { PollingUnit } from './polling-unit.entity';
export declare class Ward {
    id: string;
    code: string;
    name: string;
    lga: Lga;
    lgaId: string;
    pollingUnits: PollingUnit[];
    createdAt: Date;
    updatedAt: Date;
}
