# INEC Polling Units Data Import Guide

This guide explains how to import polling unit data from the INEC polling units repository into your PostgreSQL database.

## Overview

The import scripts fetch and process data from [mykeels/inec-polling-units](https://github.com/mykeels/inec-polling-units) repository, which contains:
- **176,623 polling units** across Nigeria
- Geographic coordinates (latitude/longitude)
- Complete hierarchy: State → LGA → Ward → Polling Unit

## Quick Start

### 1. Preview the Data (Recommended First Step)

Before importing, preview what will be imported:

```bash
# Preview all data
npm run preview:inec

# Preview specific state (e.g., Kogi)
npm run preview:inec:kogi
```

This shows:
- Number of states, LGAs, wards, and polling units
- Coordinate data quality
- Invalid coordinates (out of Nigeria bounds)
- Top wards by polling unit count

### 2. Import the Data

```bash
# Import all states (⚠️ Takes time - 176k records)
npm run import:inec

# Import specific state (faster, recommended for testing)
npm run import:inec:kogi
```

### 3. Sync Coordinates (If Updating Existing Data)

If you already have polling units in your database and just want to update coordinates:

```bash
npm run sync:coordinates
```

This uses fuzzy matching to find existing polling units and update their coordinates.

## Files Created

The following files have been added to the project:

### Data Files (in `data/`)
- `inec-states-index.json` - List of all states with IDs
- `inec-polling-units.csv` - Complete dataset (176,623 records)
- `inec-kogi-polling-units.csv` - Kogi state only (3,507 records)
- `INEC_DATA_SUMMARY.md` - Detailed data analysis

### Import Scripts (in `src/seed/`)
- `import-inec-data.ts` - Main import script
- `preview-inec-data.ts` - Data preview/analysis script
- `sync-coordinates.ts` - Existing coordinate sync script

## NPM Scripts Reference

| Command | Description |
|---------|-------------|
| `npm run preview:inec` | Preview all data before import |
| `npm run preview:inec:kogi` | Preview Kogi state data |
| `npm run import:inec` | Import all polling units |
| `npm run import:inec:kogi` | Import only Kogi state |
| `npm run sync:coordinates` | Update coordinates for existing PUs |

## Import Process Details

### What the Import Script Does

1. **Reads CSV File**: Parses `data/inec-polling-units.csv`
2. **Validates Coordinates**: Filters out coordinates outside Nigeria (4°N-14°N, 3°E-15°E)
3. **Creates Hierarchy**:
   - Creates States (if they don't exist)
   - Creates LGAs under states
   - Creates Wards under LGAs
   - Creates Polling Units under wards
4. **Sets Coordinates**: Converts lat/lon to PostGIS `POINT(lon lat)` format
5. **Generates Unique Codes**: Creates unique codes for each entity

### Coordinate Validation

The script validates coordinates to ensure they're within Nigeria's boundaries:
- **Valid Range**: 
  - Latitude: 4°N to 14°N
  - Longitude: 3°E to 15°E
- **Invalid coordinates** are logged but still create the polling unit (without coordinates)

### Code Generation

Codes are generated hierarchically:
- **State Code**: `KOGI`
- **LGA Code**: `KOGI_LOKOJA`
- **Ward Code**: `KOGI_LOKOJA_LOKOJA_A`
- **Polling Unit Code**: `KOG_LOK_LOK_0001`

## Data Quality Notes

### Coordinate Coverage by State

From the INEC repository statistics:

**High Coverage (>90%)**:
- ABIA (93%), ANAMBRA (91%), EBONYI (92%), EDO (90%), ENUGU (95%)
- IMO (93%), OGUN (91%), OLAMABORO (95%)

**Moderate Coverage (70-89%)**:
- KOGI (82%), LAGOS (89%), KADUNA (81%), KANO (87%)

**Low/No Coverage (0-69%)**:
- FCT (0%), PLATEAU (0%), RIVERS (0%), SOKOTO (0%)
- TARABA (0%), YOBE (0%), ZAMFARA (0%)

### Known Issues

1. **Invalid Coordinates**: Some records have clearly wrong coordinates (e.g., in Canada)
2. **Missing Coordinates**: ~32% of records lack coordinates
3. **Duplicate Coordinates**: Multiple polling units may share the same coordinates

## Example Output

### Preview Output
```
📊 Total records in CSV: 176623

📋 IMPORT PREVIEW - What will be created:
States:                        37
LGAs:                          774
Wards:                         8,809
Polling Units:                 176,623
With Coordinates:              119,297 (67.5%)
  ✅ Valid:                    118,500
  ❌ Invalid (out of bounds):  797
Without Coordinates:           57,326 (32.5%)
```

### Import Output
```
🚀 Starting INEC data import...

✨ Created state: KOGI (KOGI)
  ✨ Created LGA: LOKOJA (KOGI_LOKOJA)
    ✨ Created ward: LOKOJA A (KOGI_LOKOJA_LOKOJA_A)
  
📊 Processed 1000/3507 records...
📊 Processed 2000/3507 records...
📊 Processed 3000/3507 records...

📊 IMPORT COMPLETE - Summary
Total Records Processed:       3,507
States Created:                1
LGAs Created:                  21
Wards Created:                 239
Polling Units Created:         3,507
Polling Units Updated:         0
Empty Coordinates:             627
Invalid Coordinates:           0
```

## Database Schema

The import creates/updates these entities:

```
State
  ├── code: string (PK) - e.g., "KOGI"
  └── name: string - e.g., "KOGI"

Lga
  ├── code: string (PK) - e.g., "KOGI_LOKOJA"
  ├── name: string - e.g., "LOKOJA"
  └── stateCode: string (FK) → State

Ward
  ├── code: string (PK) - e.g., "KOGI_LOKOJA_LOKOJA_A"
  ├── name: string - e.g., "LOKOJA A"
  └── lgaCode: string (FK) → Lga

PollingUnit
  ├── code: string (PK) - e.g., "KOG_LOK_LOK_0001"
  ├── name: string - e.g., "LGEA SCHOOL INABE"
  ├── wardCode: string (FK) → Ward
  ├── lgaCode: string (FK) → Lga
  ├── stateCode: string (FK) → State
  ├── geom: geography(Point,4326) - PostGIS geometry
  └── geofenceM: int - Geofence radius in meters (default: 75)
```

## PostGIS Format

Coordinates are stored in PostGIS format:
- **CSV Format**: `latitude, longitude` (e.g., `7.178359, 7.5771629`)
- **PostGIS Format**: `SRID=4326;POINT(longitude latitude)` (e.g., `SRID=4326;POINT(7.5771629 7.178359)`)

⚠️ **Note**: The order is reversed! PostGIS uses `longitude, latitude` (X, Y).

## Troubleshooting

### "CSV file not found"
Make sure you've downloaded the data first. The import script expects `data/inec-polling-units.csv` to exist.

### "Cannot connect to database"
Check your `.env` file has correct database credentials:
```env
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=your_password
DB_NAME=election_monitor
```

### "Duplicate key error"
If you're re-running the import, the script will update existing records. If you want a fresh start:
```sql
TRUNCATE TABLE polling_units CASCADE;
TRUNCATE TABLE wards CASCADE;
TRUNCATE TABLE lgas CASCADE;
TRUNCATE TABLE states CASCADE;
```

### Import is too slow
For testing, import a single state first:
```bash
npm run import:inec:kogi  # Much faster!
```

## Performance Tips

1. **Test with one state first**: Use `import:inec:kogi` before importing all data
2. **Run preview first**: Check data quality with `preview:inec`
3. **Check database indices**: Ensure you have indices on code columns
4. **Use a local database**: Remote databases will be much slower

## Next Steps

After importing:

1. **Verify the import**:
   ```sql
   SELECT COUNT(*) FROM states;
   SELECT COUNT(*) FROM lgas;
   SELECT COUNT(*) FROM wards;
   SELECT COUNT(*) FROM polling_units;
   SELECT COUNT(*) FROM polling_units WHERE geom IS NOT NULL;
   ```

2. **Test geographic queries**:
   ```sql
   -- Find polling units within 1km of a point
   SELECT code, name, 
          ST_Distance(geom::geography, ST_SetSRID(ST_MakePoint(7.577, 7.178), 4326)::geography) as distance_m
   FROM polling_units 
   WHERE ST_DWithin(
     geom::geography, 
     ST_SetSRID(ST_MakePoint(7.577, 7.178), 4326)::geography, 
     1000
   )
   ORDER BY distance_m;
   ```

3. **Seed additional data** (users, assignments, etc.)

## Support

For issues or questions:
- Check the [INEC Data Summary](./data/INEC_DATA_SUMMARY.md)
- Review the [GitHub repository](https://github.com/mykeels/inec-polling-units)
- Check existing similar data in `data/states-and-lgas-and-wards-and-polling-units.json`
