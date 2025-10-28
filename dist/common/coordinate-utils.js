"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isValidNigerianCoordinate = isValidNigerianCoordinate;
exports.toPostGISPoint = toPostGISPoint;
exports.fromPostGISPoint = fromPostGISPoint;
exports.calculateDistance = calculateDistance;
exports.isWithinGeofence = isWithinGeofence;
exports.formatCoordinates = formatCoordinates;
exports.parseCoordinates = parseCoordinates;
exports.getNigeriaBounds = getNigeriaBounds;
function isValidNigerianCoordinate(lat, lon) {
    const BOUNDS = {
        minLat: 4.0,
        maxLat: 14.0,
        minLon: 3.0,
        maxLon: 15.0,
    };
    return (!isNaN(lat) &&
        !isNaN(lon) &&
        lat >= BOUNDS.minLat &&
        lat <= BOUNDS.maxLat &&
        lon >= BOUNDS.minLon &&
        lon <= BOUNDS.maxLon);
}
function toPostGISPoint(lat, lon) {
    if (!isValidNigerianCoordinate(lat, lon)) {
        return null;
    }
    return `SRID=4326;POINT(${lon} ${lat})`;
}
function fromPostGISPoint(geom) {
    if (!geom)
        return null;
    try {
        const match = geom.match(/POINT\(([0-9.-]+)\s+([0-9.-]+)\)/);
        if (!match)
            return null;
        const lon = parseFloat(match[1]);
        const lat = parseFloat(match[2]);
        if (!isValidNigerianCoordinate(lat, lon)) {
            return null;
        }
        return { lat, lon };
    }
    catch {
        return null;
    }
}
function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3;
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;
    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
        Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}
function isWithinGeofence(checkLat, checkLon, centerLat, centerLon, radiusMeters) {
    const distance = calculateDistance(checkLat, checkLon, centerLat, centerLon);
    return distance <= radiusMeters;
}
function formatCoordinates(lat, lon, precision = 6) {
    const latDir = lat >= 0 ? 'N' : 'S';
    const lonDir = lon >= 0 ? 'E' : 'W';
    return `${Math.abs(lat).toFixed(precision)}°${latDir}, ${Math.abs(lon).toFixed(precision)}°${lonDir}`;
}
function parseCoordinates(coordString) {
    if (!coordString)
        return null;
    try {
        const parts = coordString.split(/[,\s]+/).filter((p) => p.length > 0);
        if (parts.length !== 2)
            return null;
        const lat = parseFloat(parts[0]);
        const lon = parseFloat(parts[1]);
        if (!isValidNigerianCoordinate(lat, lon)) {
            return null;
        }
        return { lat, lon };
    }
    catch {
        return null;
    }
}
function getNigeriaBounds() {
    return {
        minLat: 4.0,
        maxLat: 14.0,
        minLon: 3.0,
        maxLon: 15.0,
        center: { lat: 9.0, lon: 8.0 },
    };
}
