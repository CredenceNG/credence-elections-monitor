import { Repository } from 'typeorm';
import { ObserverAssignment } from '../entities/observer-assignment.entity';
import { PollingUnit } from '../entities/polling-unit.entity';
import { Checkin } from '../entities/checkin.entity';
import { CheckInDto, UpdateCoordinatesDto } from './dto';
export declare class ObserverController {
    private assigns;
    private pus;
    private checkins;
    constructor(assigns: Repository<ObserverAssignment>, pus: Repository<PollingUnit>, checkins: Repository<Checkin>);
    profile(req: any): Promise<{
        id: any;
        roles: any;
        current_assignment: {
            pu_code: string;
            start_at: Date;
            end_at: Date;
        } | null;
    }>;
    checkIn(req: any, body: CheckInDto): Promise<{
        allowed: boolean;
        reason: string;
        inside_geofence?: undefined;
        geofence_m?: undefined;
    } | {
        allowed: boolean;
        inside_geofence: boolean;
        geofence_m: number;
        reason?: undefined;
    }>;
    updatePollingUnitCoordinates(req: any, puCode: string, dto: UpdateCoordinatesDto): Promise<{
        success: boolean;
        message: string;
        polling_unit: string;
        coordinates: {
            latitude: number;
            longitude: number;
            accuracy_m: number | undefined;
        };
        notes: string | undefined;
        updated_by: any;
        updated_at: string;
    }>;
}
