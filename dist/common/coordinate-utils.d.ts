export declare function isValidNigerianCoordinate(lat: number, lon: number): boolean;
export declare function toPostGISPoint(lat: number, lon: number): string | null;
export declare function fromPostGISPoint(geom: string | null): {
    lat: number;
    lon: number;
} | null;
export declare function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number;
export declare function isWithinGeofence(checkLat: number, checkLon: number, centerLat: number, centerLon: number, radiusMeters: number): boolean;
export declare function formatCoordinates(lat: number, lon: number, precision?: number): string;
export declare function parseCoordinates(coordString: string): {
    lat: number;
    lon: number;
} | null;
export declare function getNigeriaBounds(): {
    minLat: number;
    maxLat: number;
    minLon: number;
    maxLon: number;
    center: {
        lat: number;
        lon: number;
    };
};
