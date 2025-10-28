import { Repository } from 'typeorm';
import { State } from '../entities/state.entity';
import { Lga } from '../entities/lga.entity';
import { Ward } from '../entities/ward.entity';
import { PollingUnit } from '../entities/polling-unit.entity';
export declare class ReferenceController {
    private states;
    private lgas;
    private wards;
    private pus;
    constructor(states: Repository<State>, lgas: Repository<Lga>, wards: Repository<Ward>, pus: Repository<PollingUnit>);
    listStates(q?: string): Promise<State[]>;
    listLgas(stateId?: string, stateCode?: string): Promise<Lga[]>;
    listWards(lgaId?: string, lgaCode?: string): Promise<Ward[]>;
    searchPU(wardId?: string, wardCode?: string, code?: string, within?: string, q?: string, limitParam?: string): Promise<PollingUnit[]>;
    searchPollingUnits(query: string, limitParam?: string): Promise<PollingUnit[]>;
}
