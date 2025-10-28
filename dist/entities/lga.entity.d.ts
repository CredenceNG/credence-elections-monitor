import { State } from './state.entity';
import { Ward } from './ward.entity';
export declare class Lga {
    id: string;
    code: string;
    name: string;
    state: State;
    stateId: string;
    wards: Ward[];
    createdAt: Date;
    updatedAt: Date;
}
