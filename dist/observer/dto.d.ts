export declare class CheckInDto {
    pu_code: string;
    coords: {
        lat: number;
        lon: number;
        accuracy_m?: number;
    };
    device_ts: string;
    notes?: string;
}
export declare class UpdateCoordinatesDto {
    latitude: number;
    longitude: number;
    accuracy_m?: number;
    notes?: string;
}
