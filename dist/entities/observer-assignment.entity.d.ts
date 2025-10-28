import { User } from './user.entity';
import { PollingUnit } from './polling-unit.entity';
export declare class ObserverAssignment {
    id: string;
    user: User;
    userId: string;
    pu: PollingUnit;
    puCode: string;
    start_at: Date;
    end_at: Date;
}
