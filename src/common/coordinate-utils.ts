/**
 * Coordinate Utilities
 * 
 * Helper functions for working with coordinates in the election monitor system.
 * Handles conversion between different coordinate formats.
 */

/**
 * Validate if coordinates are within Nigeria bounds
 */
export function isValidNigerianCoordinate(lat: number, lon: number): boolean {
  const BOUNDS = {
    minLat: 4.0,
    maxLat: 14.0,
    minLon: 3.0,
    maxLon: 15.0,
  };

  return (
    !isNaN(lat) &&
    !isNaN(lon) &&
    lat >= BOUNDS.minLat &&
    lat <= BOUNDS.maxLat &&
    lon >= BOUNDS.minLon &&
    lon <= BOUNDS.maxLon
  );
}

/**
 * Convert latitude/longitude to PostGIS WKT format
 * PostGIS uses: SRID=4326;POINT(longitude latitude)
 * 
 * @param lat - Latitude (Y coordinate)
 * @param lon - Longitude (X coordinate)
 * @returns PostGIS WKT string or null if invalid
 */
export function toPostGISPoint(lat: number, lon: number): string | null {
  if (!isValidNigerianCoordinate(lat, lon)) {
    return null;
  }
  // PostGIS format: POINT(longitude latitude) - note the order!
  return `SRID=4326;POINT(${lon} ${lat})`;
}

/**
 * Parse PostGIS POINT to latitude and longitude
 * 
 * @param geom - PostGIS geometry string like "SRID=4326;POINT(7.577 7.178)"
 * @returns Object with lat and lon, or null if invalid
 */
export function fromPostGISPoint(geom: string | null): { lat: number; lon: number } | null {
  if (!geom) return null;

  try {
    // Extract coordinates from POINT(lon lat)
    const match = geom.match(/POINT\(([0-9.-]+)\s+([0-9.-]+)\)/);
    if (!match) return null;

    const lon = parseFloat(match[1]);
    const lat = parseFloat(match[2]);

    if (!isValidNigerianCoordinate(lat, lon)) {
      return null;
    }

    return { lat, lon };
  } catch {
    return null;
  }
}

/**
 * Calculate distance between two points in meters
 * Uses Haversine formula
 * 
 * @param lat1 - First point latitude
 * @param lon1 - First point longitude
 * @param lat2 - Second point latitude
 * @param lon2 - Second point longitude
 * @returns Distance in meters
 */
export function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371e3; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

/**
 * Check if a point is within a geofence
 * 
 * @param checkLat - Latitude to check
 * @param checkLon - Longitude to check
 * @param centerLat - Geofence center latitude
 * @param centerLon - Geofence center longitude
 * @param radiusMeters - Geofence radius in meters
 * @returns true if point is within geofence
 */
export function isWithinGeofence(
  checkLat: number,
  checkLon: number,
  centerLat: number,
  centerLon: number,
  radiusMeters: number,
): boolean {
  const distance = calculateDistance(checkLat, checkLon, centerLat, centerLon);
  return distance <= radiusMeters;
}

/**
 * Format coordinates for display
 * 
 * @param lat - Latitude
 * @param lon - Longitude
 * @param precision - Number of decimal places (default: 6)
 * @returns Formatted string like "7.178359°N, 7.577163°E"
 */
export function formatCoordinates(lat: number, lon: number, precision = 6): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(precision)}°${latDir}, ${Math.abs(lon).toFixed(precision)}°${lonDir}`;
}

/**
 * Parse coordinates from various string formats
 * Supports: "lat,lon", "lat, lon", "lat lon", etc.
 * 
 * @param coordString - String containing coordinates
 * @returns Object with lat and lon, or null if invalid
 */
export function parseCoordinates(coordString: string): { lat: number; lon: number } | null {
  if (!coordString) return null;

  try {
    // Try to extract two numbers separated by comma, space, or both
    const parts = coordString.split(/[,\s]+/).filter((p) => p.length > 0);
    if (parts.length !== 2) return null;

    const lat = parseFloat(parts[0]);
    const lon = parseFloat(parts[1]);

    if (!isValidNigerianCoordinate(lat, lon)) {
      return null;
    }

    return { lat, lon };
  } catch {
    return null;
  }
}

/**
 * Get Nigeria's bounding box
 * Useful for map initialization
 */
export function getNigeriaBounds() {
  return {
    minLat: 4.0,
    maxLat: 14.0,
    minLon: 3.0,
    maxLon: 15.0,
    center: { lat: 9.0, lon: 8.0 },
  };
}

/**
 * Example usage in a controller:
 * 
 * import { toPostGISPoint, fromPostGISPoint } from './coordinate-utils';
 * 
 * // Creating a polling unit with coordinates
 * const geom = toPostGISPoint(7.178359, 7.5771629);
 * await pollingUnitRepo.save({ ...data, geom });
 * 
 * // Reading coordinates from database
 * const pu = await pollingUnitRepo.findOne({ where: { code: 'KOG_LOK_001' }});
 * const coords = fromPostGISPoint(pu.geom);
 * console.log(`Lat: ${coords.lat}, Lon: ${coords.lon}`);
 * 
 * // Checking geofence
 * const isInside = isWithinGeofence(
 *   checkInLat, checkInLon,
 *   pollingUnitLat, pollingUnitLon,
 *   75 // 75 meter radius
 * );
 */
