# Coordinate Synchronization Guide

## Overview

This guide explains how to sync GPS coordinates from the INEC polling units CSV to your Credence Election Monitor database.

## Data Source

**INEC CSV URL**: `https://raw.githubusercontent.com/mykeels/inec-polling-units/refs/heads/master/polling-units.csv`

**Source Contents**:
- Name of polling unit
- Ward name and LGA (Local Government Area)
- State name
- GPS coordinates (latitude, longitude)

## Quick Start

### 1. Ensure Database is Running

```bash
docker-compose up -d postgres redis
```

### 2. Run Coordinate Sync

```bash
npm run sync:coordinates
```

This will:
- ✅ Download the INEC CSV from GitHub
- ✅ Parse and validate all records
- ✅ Match polling units by name/code/location
- ✅ Filter out invalid coordinates (outside Nigeria bounds)
- ✅ Update database with PostGIS geometry
- ✅ Generate comprehensive report

## How Matching Works

The sync script uses **fuzzy matching** to find corresponding polling units:

### Priority Order

1. **Exact Code Match** (highest confidence)
   - Extracts polling unit codes from polling unit names
   - Looks for exact match in database

2. **Location-Based Search** (medium confidence)
   - Filters by ward and LGA
   - Ranks candidates by name similarity using Levenshtein distance
   - Requires 60%+ name similarity to match

3. **Fallback** (no match)
   - Records with no match are logged but not imported
   - These are typically data entry variations

### Similarity Scoring

The script normalizes text before comparison:
- Convert to lowercase
- Trim whitespace
- Remove special characters
- Calculate Levenshtein distance

Example:
```
INEC CSV:     "LGEA SCHOOL INABE, INABE/EFOJA"
Database:     "LGEA SCHOOL INABE INABE"
Similarity:   95% match ✅
```

## Data Quality Notes

### Valid Coordinates

Must fall within Nigerian boundaries:
- **Latitude**: 2.0° to 15.0°N
- **Longitude**: -2.0° to 16.0°E

### Common Issues

1. **Invalid Coordinates** (filtered out)
   - Records with lat/lon outside Nigeria bounds
   - Example: `43.47, -80.58` (Canada coordinates)
   - Status: **Not imported**

2. **Duplicate Coordinates** (imported with warning)
   - Multiple polling units with identical lat/lon
   - Likely placeholders for regional headquarters
   - Status: **Imported (flag for review)**

3. **Empty Coordinates** (skipped)
   - Missing latitude or longitude
   - Status: **Not imported**

4. **Unmatched Records** (not imported)
   - Polling unit names don't match any record in database
   - Status: **Not imported (check spelling variations)**

## Command Output Example

```
🔄 Syncing coordinates from INEC CSV...

📥 Downloading from: https://raw.githubusercontent.com/...
✅ Downloaded 120,445 records from INEC CSV

  Processed 1000/120445 records...
  Processed 2000/120445 records...
  ...

============================================================
📊 SYNC COMPLETE - Summary
============================================================
Total Records in CSV:          120445
Successfully Matched:          85234
Updated in Database:           85234
Empty Coordinates:             1823
Invalid Coordinates:           2156
Duplicate Coordinates:         1232
Not Matched:                   30000
============================================================

🔍 Duplicate Coordinate Groups:
  [7.8023256,6.733435]: 342 polling units
  [7.5709851,6.2336126]: 128 polling units
  ...

✨ Coverage: 70.8% of polling units now have coordinates

📍 Polling Units with Coordinates in DB: 85234

✅ Done!
```

## Verification

### Check Coordinates in Database

```sql
-- Count polling units with coordinates
SELECT COUNT(*) FROM polling_unit WHERE geom IS NOT NULL;

-- View sample coordinates
SELECT code, name, ST_AsText(geom) FROM polling_unit 
WHERE geom IS NOT NULL 
LIMIT 10;
```

### Test API Endpoint

```bash
# Get polling units with coordinates
curl http://localhost:3000/maps/geojson/pus?limit=100
```

Response will include GeoJSON features with proper geometry:
```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "geometry": {
        "type": "Point",
        "coordinates": [7.178359, 7.5771629]
      },
      "properties": {
        "code": "INABE001",
        "name": "LGEA SCHOOL INABE",
        "ward_code": "OLAMABORO V",
        "lga_code": "OLAMABORO"
      }
    }
  ]
}
```

### Test Map Visualization

```bash
# Open the map in your browser
open http://localhost:3000/map.html

# Or view in terminal
curl http://localhost:3000/map.html | grep -i leaflet
```

## Troubleshooting

### Error: "ECONNREFUSED - Cannot connect to database"

```bash
# Make sure Docker is running
docker-compose ps

# If not running, start services
docker-compose up -d
```

### Error: "Network timeout downloading CSV"

The GitHub file is large (~15MB). Try again:
```bash
npm run sync:coordinates
```

### Many unmatched records

This can happen if:
1. Database contains different naming conventions
2. Ward/LGA names don't match exactly
3. Polling unit names have typos

Check manually:
```sql
-- Find similar names
SELECT name FROM polling_unit WHERE name ILIKE '%INABE%' LIMIT 10;
```

### Coordinates not showing on map

1. Verify coordinates were inserted:
   ```bash
   curl http://localhost:3000/reference/polling-units?limit=10
   ```

2. Check map.html is loading Leaflet correctly
3. Open browser DevTools → Console for JavaScript errors

## Performance

- **Download time**: ~5 seconds (15MB CSV)
- **Parse time**: ~2 seconds
- **Match time**: ~45 seconds (120K records × fuzzy matching)
- **Database update**: ~30 seconds (batch inserts)
- **Total**: ~2 minutes

## Re-running the Sync

If you need to update coordinates again:

```bash
# Clear existing coordinates (optional)
npm run migrate:fresh

# Re-seed polling units
npm run seed:fast

# Sync coordinates again
npm run sync:coordinates
```

## Advanced: Manual Coordinate Import

If you want to import coordinates from a different CSV:

```typescript
import { syncCoordinates } from './src/seed/sync-coordinates';

// Modify the INEC_CSV_URL constant to your source
// Then run:
await syncCoordinates();
```

## Next Steps

After syncing coordinates:

1. **Test geofencing** - Check if geofence API works
   ```bash
   curl "http://localhost:3000/maps/geofence?pu_code=INABE001"
   ```

2. **View heatmaps** - Check incident density visualization
   ```bash
   curl "http://localhost:3000/maps/heat/incidents?since=2025-10-01"
   ```

3. **Deploy to production** - Coordinates are now persistent
   - Run sync before going live
   - Monitor coordinate quality
   - Update periodically from INEC

## Questions?

Check the database schema:
```bash
# View PollingUnit entity
cat src/entities/polling-unit.entity.ts
```

Or the sync implementation:
```bash
# View sync script
cat src/seed/sync-coordinates.ts
```
