# INEC Data Integration Status

## Summary
Successfully fetched INEC polling unit data and partially integrated with the election monitoring system.

## Data Source
- Repository: https://github.com/mykeels/inec-polling-units
- Total Records: 176,623 polling units across Nigeria
- Kogi State: 3,507 records

## Integration Results

### Database Import
- **Kogi State Polling Units**: 693 total in database (from previous seeding)
- **Coordinates Added**: 6 polling units successfully matched and updated
- **Match Rate**: 0.9% (6 out of 693)

### Why So Few Matches?
The low match rate is because:
1. The database was previously seeded from a different data source (JSON files)
2. Polling unit names don't match exactly between INEC CSV and the existing database
3. The hierarchical structure (State → LGA → Ward) differs between sources
4. Example mismatch:
   - INEC CSV: "OPEN SPACE NEAR TRANSFORMER, NEW ZANGO, ABOBO" in "OKEHI / EIKA / OHIZENYI"
   - Database: "OPEN SPACE NEAR TRANSFORMER, NEW ZANGO, ABOBO" in "OKENE / BARIKI"

### Successfully Matched Polling Units (Kogi)
1. **alefere** - Mopa-Muro LGA (5.89°, 8.11°)
2. **owelle** - Ankpa LGA (7.62°, 7.41°)
3. **anyoke-eba** - Adavi LGA (6.23°, 7.59°)
4. **irewagere** - Adavi LGA (6.23°, 7.59°)
5. **okebukun** - Mopa-Muro LGA (6.15°, 7.85°)
6. **ijagan** - Yagba-West LGA (5.51°, 8.22°)

## API Endpoints

### View Polling Units (GeoJSON)
```bash
curl "http://localhost:3000/maps/geojson/pus?state_code=NG-KOGI"
```

Returns GeoJSON FeatureCollection with Point geometries.

### Interactive Map
Open in browser: http://localhost:3000/map-kogi.html

Features:
- Leaflet.js interactive map centered on Kogi State
- Marker clustering for better performance
- Filters by LGA and Ward
- Search by polling unit name/code
- Click markers to see details

## Files Created

### Data Files
- `data/inec-polling-units.csv` - Complete INEC dataset (11.7 MB)
- `data/inec-kogi-polling-units.csv` - Kogi subset (3,507 records)
- `data/inec-states-index.json` - State index

### Scripts
- `src/seed/import-inec-data.ts` - Import INEC data to database
- `src/seed/preview-inec-data.ts` - Analyze CSV before importing
- `src/seed/fix-kogi-coordinates.ts` - Fix/update coordinates for existing records
- `src/common/coordinate-utils.ts` - Coordinate validation utilities

### Map Interface
- `public/map-kogi.html` - Interactive Leaflet map

### Documentation
- `docs/INEC_IMPORT_GUIDE.md` - Complete import guide
- `data/INEC_DATA_SUMMARY.md` - Data analysis summary

## Technical Details

### Coordinate Format
- **Source (INEC CSV)**: `location.latitude`, `location.longitude`
- **Database (PostGIS)**: `geography(Point, 4326)` stored as WKB
- **API Output**: GeoJSON with `[longitude, latitude]` arrays

### Database Schema
```sql
-- Polling unit geometry column
ALTER TABLE polling_units
  ADD COLUMN geom geography(Point, 4326);

-- Insert coordinates using PostGIS functions
UPDATE polling_units
SET geom = ST_SetSRID(ST_MakePoint(lon, lat), 4326)::geography
WHERE ...;
```

### TypeORM Issue Resolved
Initially tried assigning WKT strings directly to the geom column:
```typescript
// ❌ This doesn't work with TypeORM geography columns
pollingUnit.geom = `SRID=4326;POINT(${lon} ${lat})`;
```

Solution: Use raw SQL with PostGIS functions:
```typescript
// ✅ This works
await repo.query(
  `UPDATE polling_units 
   SET geom = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography 
   WHERE code = $3`,
  [lon, lat, code]
);
```

### Maps Controller Fix
Modified controller to use `ST_AsText()` for geometry retrieval since TypeORM returns binary WKB:
```typescript
// ❌ Binary format (WKB) from TypeORM
const rows = await this.pus.find({ where });

// ✅ Text format using raw SQL
const rows = await this.pus.query(`
  SELECT code, name, ST_AsText(geom) as geom_text
  FROM polling_units
  WHERE geom IS NOT NULL
`);
```

## Next Steps

### Option 1: Full INEC Import (Not Recommended)
Import all 176,623 INEC records as NEW polling units:
```bash
npm run import:inec  # All states
npm run import:inec:kogi  # Just Kogi
```

This would create duplicate polling units with different names.

### Option 2: Coordinate Sync by Proximity (Recommended)
Match INEC coordinates to existing polling units based on:
1. Geographic proximity (within 100m radius)
2. Same LGA/Ward (when names roughly match)
3. Similar polling unit names (fuzzy matching)

This would preserve the existing database structure while adding accurate coordinates.

### Option 3: Manual Data Reconciliation
Export both datasets, manually reconcile in a spreadsheet, then bulk update.

## Scripts Available

```bash
# Preview data before importing
npm run preview:inec
npm run preview:inec:kogi

# Import INEC data (creates new records)
npm run import:inec
npm run import:inec:kogi

# Fix coordinates for existing Kogi records
npm run fix:kogi

# Start development server
npm run start:dev
```

## Lessons Learned

1. **Data Source Consistency**: Always verify that data sources use the same hierarchical structure and naming conventions before attempting automated matching.

2. **PostGIS with TypeORM**: Geography columns require raw SQL for writes. TypeORM's `save()` method doesn't properly handle PostGIS geometry types.

3. **WKB vs WKT**: PostGIS stores geometries as binary (WKB) by default. Use `ST_AsText()` when querying to get human-readable WKT format.

4. **Coordinate Validation**: Always validate coordinates are within expected bounds (Nigeria: 4-14°N, 3-15°E) before importing.

5. **State Code Formats**: The existing database uses `NG-KOGI` format, not just `KOGI`. Always check actual data formats.

---

**Status**: ✅ Data fetched, 6 coordinates imported, map interface working
**Last Updated**: October 27, 2025
