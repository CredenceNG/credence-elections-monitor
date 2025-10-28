# INEC Polling Units Data Summary

## Source
Repository: https://github.com/mykeels/inec-polling-units  
Retrieved: October 27, 2025

## Data Statistics
- **Total Polling Units**: 176,623
- **States**: 37 (including FCT)
- **Kogi State Polling Units**: 3,507

## Files Downloaded

### 1. `inec-states-index.json`
- Contains list of all 37 Nigerian states with IDs
- Format: Array of objects with `id` and `name` fields

### 2. `inec-polling-units.csv`
Complete dataset of all polling units across Nigeria with the following fields:
- `name` - Polling unit name
- `ward_name` - Ward name
- `local_government_name` - LGA name
- `state_name` - State name
- `location.latitude` - GPS latitude coordinate
- `location.longitude` - GPS longitude coordinate

**Note**: According to the repository stats, 67.54% of polling units have known locations (119,297 units), while 57,326 units have unknown/missing locations.

### 3. `inec-kogi-polling-units.csv`
Filtered subset containing only Kogi state polling units (3,507 records)

## Data Quality Notes

### Geographic Coverage by State
The repository shows varying levels of location data completeness:

**High Coverage (>90%)**:
- ABIA (93.02%)
- ANAMBRA (90.77%)
- EBONYI (92.41%)
- EDO (90.02%)
- ENUGU (94.83%)
- IMO (92.73%)
- OLAMABORO (94.83%)
- OGUN (91.47%)

**Moderate Coverage (70-89%)**:
- KOGI (82.12%)
- LAGOS (88.52%)
- KADUNA (80.72%)
- KANO (86.94%)

**Low/No Coverage (0-69%)**:
- FEDERAL CAPITAL TERRITORY (0.00%)
- PLATEAU (0.00%)
- RIVERS (0.00%)
- SOKOTO (0.00%)
- TARABA (0.00%)
- YOBE (0.00%)
- ZAMFARA (0.00%)

## Kogi State Breakdown (21 LGAs)
Based on the repository data:

| LGA | Wards | Polling Units | Location Completion |
|-----|-------|---------------|---------------------|
| ADAVI | 11 | 217 | 86.18% |
| AJAOKUTA | 14 | 146 | 76.71% |
| ANKPA | 13 | 292 | 93.15% |
| BASSA | 10 | 130 | 86.15% |
| DEKINA | 12 | 351 | 82.91% |
| IBAJI | 10 | 174 | 70.11% |
| IDAH | 10 | 120 | 90.83% |
| IGALAMELA/ODOLU | 10 | 140 | 85.71% |
| IJUMU | 15 | 121 | 85.95% |
| KABBA/BUNU | 15 | 156 | 80.13% |
| KOGI (K.K.K.) | 11 | 105 | 32.38% |
| LOKOJA | 10 | 273 | 82.78% |
| MOPA MORO | 10 | 53 | 66.04% |
| OFU | 11 | 184 | 71.20% |
| OGORI MANGOGO | 10 | 67 | 76.12% |
| OKEHI | 11 | 188 | 89.36% |
| OKENE | 11 | 284 | 85.92% |
| OLAMABORO | 10 | 174 | 94.83% |
| OMALA | 11 | 148 | 75.68% |
| YAGBA EAST | 10 | 82 | 80.49% |
| YAGBA WEST | 14 | 102 | 92.16% |

**Total**: 239 wards, 3,507 polling units

## Usage Recommendations

1. **For Database Seeding**: Use `inec-polling-units.csv` to populate the PostgreSQL database with polling unit data including geographic coordinates.

2. **Coordinate Validation**: Be aware that some coordinates may be incorrect or missing. The CSV includes coordinates in the format: `latitude, longitude`

3. **PostGIS Format**: When inserting into PostgreSQL with PostGIS, remember to reverse the order to `longitude, latitude` as PostGIS uses `POINT(lon lat)` format.

4. **Data Cleaning**: Some polling units have clearly erroneous coordinates (e.g., latitude 43.46 is in Canada, not Nigeria). Consider adding validation to filter out coordinates outside Nigeria's bounding box:
   - Latitude: approximately 4°N to 14°N
   - Longitude: approximately 3°E to 15°E

## Next Steps

1. Parse the CSV data and import into the database
2. Validate and clean coordinate data
3. Match with existing polling units in the database
4. Update missing coordinates for existing records
5. Create a sync script to periodically update from this source
