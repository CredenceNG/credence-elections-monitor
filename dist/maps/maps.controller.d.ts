import { Repository } from 'typeorm';
import { PollingUnit } from '../entities/polling-unit.entity';
import { Incident } from '../entities/incident.entity';
export declare class MapsController {
    private pus;
    private incidents;
    constructor(pus: Repository<PollingUnit>, incidents: Repository<Incident>);
    pusGeo(stateId?: string, stateCode?: string, lgaId?: string, lgaCode?: string, wardId?: string, wardCode?: string, within?: string, limit?: number): Promise<{
        type: string;
        features: any[];
    }>;
    incidentsGeo(since?: string, severity?: string, lgaCode?: string, bbox?: string, limit?: number): Promise<{
        type: string;
        features: any[];
    }>;
    incidentsHeat(since?: string, lgaCode?: string, limit?: number): Promise<{
        points: ({
            lat: number;
            lon: number;
            intensity: number;
        } | null)[];
    }>;
    checkinsGeo(since?: string, userId?: string, puCode?: string, limit?: number): Promise<{
        type: string;
        features: ({
            type: string;
            id: any;
            geometry: {
                type: string;
                coordinates: number[];
            };
            properties: {
                pu_code: any;
                user_id: any;
                ts: any;
                notes: any;
            };
        } | null)[];
    }>;
    resultsGeo(since?: string, status?: string, lgaCode?: string, limit?: number): Promise<{
        type: string;
        features: ({
            type: string;
            id: any;
            geometry: {
                type: string;
                coordinates: number[];
            };
            properties: {
                status: any;
                ts: any;
                pu_code: any;
                pu_name: any;
                tallies: any;
            };
        } | null)[];
    }>;
    geofence(puCode: string): Promise<{
        ok: boolean;
        reason: string;
        center?: undefined;
        radius_m?: undefined;
        pu?: undefined;
    } | {
        ok: boolean;
        center: {
            lat: number;
            lon: number;
        };
        radius_m: number;
        pu: {
            code: string;
            name: string;
        };
        reason?: undefined;
    }>;
    geofenceGeo(puCode: string, segments?: string): Promise<{
        type: string;
        features: {
            type: string;
            id: any;
            geometry: any;
            properties: {
                pu_code: any;
                name: any;
                radius_m: any;
            };
        }[];
    }>;
    syncStatus(): Promise<{
        totalPollingUnits: number;
        withCoordinates: any;
        coverage: string;
        lastSync: string;
        readyForMapping: boolean;
        features: {
            geofencing: string;
            heatmap: string;
            proximitySearch: string;
        };
    }>;
    stateBoundaries(stateName?: string): Promise<any>;
    lgaBoundaries(stateName?: string, lgaName?: string): Promise<any>;
    wardBoundaries(wardId?: string, lgaId?: string): Promise<{
        type: string;
        features: any;
    }>;
    lgaMismatches(lgaId?: string, stateId?: string): Promise<{
        summary: string;
        lgas: any;
    }>;
    coordinateOutliers(wardId?: string, lgaId?: string, thresholdKm?: string): Promise<{
        threshold_km: number;
        outlier_count: any;
        outliers: any;
    }>;
}
