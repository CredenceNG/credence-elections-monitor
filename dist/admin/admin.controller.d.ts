import { Repository } from 'typeorm';
import { ObserverAssignment } from '../entities/observer-assignment.entity';
import { PollingUnit } from '../entities/polling-unit.entity';
declare class AssignDto {
    observer_id: string;
    pu_code: string;
    start_at: string;
    end_at: string;
}
declare class AdminUpdateCoordinatesDto {
    latitude: number;
    longitude: number;
    accuracy_m?: number;
    source?: string;
}
declare class BulkCoordinateDto {
    pu_code: string;
    latitude: number;
    longitude: number;
    source?: string;
}
declare class BulkCoordinatesDto {
    coordinates: BulkCoordinateDto[];
}
export declare class AdminController {
    private assigns;
    private pus;
    constructor(assigns: Repository<ObserverAssignment>, pus: Repository<PollingUnit>);
    assign(dto: AssignDto): Promise<ObserverAssignment>;
    updatePollingUnitCoordinates(puCode: string, dto: AdminUpdateCoordinatesDto): Promise<{
        success: boolean;
        message: string;
        polling_unit: {
            code: string;
            name: string;
            ward: import("../entities/ward.entity").Ward;
            lga: import("../entities/lga.entity").Lga;
            state: import("../entities/state.entity").State;
            coordinates: {
                latitude: number;
                longitude: number;
                accuracy_m: number | undefined;
            };
            source: string | undefined;
        };
        updated_at: string;
    }>;
    bulkUpdateCoordinates(dto: BulkCoordinatesDto): Promise<{
        success: boolean;
        message: string;
        stats: {
            total: number;
            updated: number;
            failed: number;
            errors: string[];
        };
    }>;
}
export {};
