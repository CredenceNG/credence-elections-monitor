import { Repository } from 'typeorm';
import { PollingUnit } from '../entities/polling-unit.entity';
import { State } from '../entities/state.entity';
export declare class DataQualityController {
    private readonly puRepo;
    private readonly stateRepo;
    constructor(puRepo: Repository<PollingUnit>, stateRepo: Repository<State>);
    getCoordinateSummary(): Promise<{
        ok: boolean;
        summary: {
            total_units: number;
            with_coords: number;
            without_coords: number;
            coverage_percentage: number;
        };
        bounds: {
            latitude: {
                min: number;
                max: number;
            };
            longitude: {
                min: number;
                max: number;
            };
        };
        nigeria_bounds: {
            latitude: {
                min: number;
                max: number;
            };
            longitude: {
                min: number;
                max: number;
            };
        };
    }>;
    getCoordinatesByState(): Promise<{
        ok: boolean;
        states: any;
    }>;
    validateCoordinates(): Promise<{
        ok: boolean;
        validation: {
            is_valid: boolean;
            total_with_coords: number;
            valid_coords: number;
            outside_nigeria: number;
        };
        message: string;
    }>;
    getCoordinateOutliers(): Promise<{
        ok: boolean;
        count: any;
        outliers: any;
        message: string;
    }>;
}
