# INEC Data Import - Quick Reference

## Summary

I've successfully fetched data from the INEC polling units repository and created import scripts for your database.

## What Was Done

### 1. Downloaded Data Files ✅
- **`data/inec-polling-units.csv`** (11.7 MB) - 176,623 polling units
- **`data/inec-kogi-polling-units.csv`** - 3,507 Kogi state records
- **`data/inec-states-index.json`** - 37 states with IDs
- **`data/INEC_DATA_SUMMARY.md`** - Detailed analysis

### 2. Created Import Scripts ✅
- **`src/seed/import-inec-data.ts`** - Full import with validation
- **`src/seed/preview-inec-data.ts`** - Preview before importing
- **`docs/INEC_IMPORT_GUIDE.md`** - Complete documentation

### 3. Added NPM Scripts ✅
```json
"preview:inec": "Preview all data",
"preview:inec:kogi": "Preview Kogi state only",
"import:inec": "Import all states",
"import:inec:kogi": "Import Kogi state only"
```

## Kogi State Preview Results

From running `npm run preview:inec:kogi`:

```
States:                        1
LGAs:                          21
Wards:                         239
Polling Units:                 3,507

With Valid Coordinates:        2,814 (80.2%)
Invalid Coordinates:           66 (1.9%)
Without Coordinates:           627 (17.9%)
```

**Invalid Coordinates Found**: 66 records have coordinates outside Nigeria (e.g., in Canada - likely data entry errors)

**Top Wards by Polling Unit Count**:
1. Lokoja - A (100 PUs)
2. Anyigba (76 PUs)
3. Ganaga/Township (75 PUs)

## Quick Start Commands

```bash
# 1. Preview the data (recommended first)
npm run preview:inec:kogi

# 2. Import Kogi state
npm run import:inec:kogi

# 3. Verify import
# Check your database for new records
```

## Import Features

✅ **Validates Coordinates**: Filters coordinates outside Nigeria (4°N-14°N, 3°E-15°E)  
✅ **Creates Full Hierarchy**: State → LGA → Ward → Polling Unit  
✅ **PostGIS Compatible**: Converts to `SRID=4326;POINT(lon lat)` format  
✅ **Unique Codes**: Generates hierarchical codes for all entities  
✅ **Progress Indicators**: Shows progress every 1,000 records  
✅ **Error Handling**: Logs errors but continues processing  

## Database Schema Created

```
States (37)
  └── LGAs (774)
      └── Wards (8,809)
          └── Polling Units (176,623)
              └── geom: geography(Point,4326)
```

## Files Reference

| File | Purpose |
|------|---------|
| `data/inec-polling-units.csv` | Source data (all states) |
| `data/inec-kogi-polling-units.csv` | Kogi state only |
| `data/INEC_DATA_SUMMARY.md` | Data analysis report |
| `src/seed/import-inec-data.ts` | Import script |
| `src/seed/preview-inec-data.ts` | Preview script |
| `docs/INEC_IMPORT_GUIDE.md` | Full documentation |

## Known Data Issues

⚠️ **66 Invalid Coordinates in Kogi**: Some records have coordinates in North America instead of Nigeria. These will be imported without coordinates.

⚠️ **627 Missing Coordinates**: 17.9% of Kogi polling units have no coordinates in the source data.

✅ **2,814 Valid Coordinates**: 80.2% of Kogi polling units have valid Nigerian coordinates.

## Next Steps

1. **Preview first**: `npm run preview:inec:kogi`
2. **Import data**: `npm run import:inec:kogi`
3. **Verify in database**:
   ```sql
   SELECT COUNT(*) FROM polling_units WHERE state_code = 'KOGI';
   SELECT COUNT(*) FROM polling_units WHERE state_code = 'KOGI' AND geom IS NOT NULL;
   ```
4. **Test geographic queries** (see docs/INEC_IMPORT_GUIDE.md)

## Full Documentation

📖 **Complete Guide**: [docs/INEC_IMPORT_GUIDE.md](./docs/INEC_IMPORT_GUIDE.md)

Includes:
- Detailed import process
- Troubleshooting guide
- Performance tips
- Database schema
- Example queries
- Coordinate format notes

## Support

- Source: https://github.com/mykeels/inec-polling-units
- Data Stats: 176,623 total polling units, 67.5% with coordinates
- Last Updated: October 27, 2025
