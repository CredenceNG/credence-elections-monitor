# INEC Data Scraping & Coordinate Sync Workflow

## Overview

We've implemented a parallel schema approach to store official INEC polling unit data alongside our existing data. This allows us to:

1. Scrape coordinates from INEC CVR portal
2. Compare with existing data
3. Identify and fix data quality issues
4. Gradually migrate to official INEC data

## Database Schema

### New Table: `inec_polling_units`

Stores official INEC data as the source of truth:

```sql
CREATE TABLE inec_polling_units (
  id UUID PRIMARY KEY,
  inec_code VARCHAR UNIQUE,        -- Official INEC code
  pu_name VARCHAR,
  state VARCHAR,
  state_code VARCHAR,              -- e.g., "05" for Bauchi
  lga VARCHAR,
  lga_code VARCHAR,
  registration_area VARCHAR,       -- Ward/RA name
  ward VARCHAR,
  latitude DECIMAL(10,7),
  longitude DECIMAL(10,7),
  geom GEOGRAPHY(Point, 4326),     -- PostGIS geometry
  scraped_at TIMESTAMP,            -- When data was scraped
  verified BOOLEAN,                -- Coordinate verification status
  data_source VARCHAR,             -- 'INEC_CVR', 'INEC_API', etc.
  metadata JSONB,                  -- Additional INEC data
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);

CREATE INDEX idx_inec_pu_location ON inec_polling_units (state, lga, ward);
CREATE UNIQUE INDEX idx_inec_pu_code ON inec_polling_units (inec_code);
```

## Workflow

### Step 1: Compare Existing Data

Check data quality and identify units needing scraping:

```bash
# Compare for specific LGA
npm run compare:coords -- --state=BAUCHI --lga=GAMAWA

# Compare for entire state
npm run compare:coords -- --state=KOGI
```

**Output:**
- Summary statistics (matches, differences, missing data)
- List of polling units needing scraping
- Generates `scrape-<state>-<lga>.txt` file with codes to scrape

### Step 2: Scrape INEC Data

Scrape coordinates from INEC CVR portal:

```bash
# Scrape from generated list
npm run scrape:inec:batch -- --codes=scrape-bauchi-gamawa.txt

# Scrape by state/LGA (finds units with bad coordinates)
npm run scrape:inec:batch -- --state=BAUCHI --lga=GAMAWA --limit=50

# Custom delay between requests (default: 3000ms)
npm run scrape:inec:batch -- --state=BAUCHI --lga=GAMAWA --delay=2000
```

**Features:**
- Batch scraping with rate limiting
- Saves to `inec_polling_units` table
- Progress tracking
- Error handling and retry logic
- Detailed logging

### Step 3: Verify & Compare Again

After scraping, run comparison again to see improvements:

```bash
npm run compare:coords -- --state=BAUCHI --lga=GAMAWA
```

### Step 4: Update Existing Data (Coming Soon)

Merge/replace coordinates in `polling_units` table:

```bash
# Will be implemented
npm run sync:from:inec -- --state=BAUCHI --lga=GAMAWA --mode=replace
npm run sync:from:inec -- --state=BAUCHI --lga=GAMAWA --mode=merge
```

## Comparison Results Interpretation

### Status Types

1. **MATCH**: Coordinates within 100m of each other (< 0.001° difference)
2. **DIFFERENT**: Coordinates differ by > 100m
3. **MISSING_EXISTING**: INEC has data, existing DB doesn't (or invalid)
4. **MISSING_INEC**: Existing DB has data, INEC table doesn't (needs scraping)
5. **BOTH_MISSING**: Neither has valid coordinates (needs scraping + manual verification)

### Action Items

- **Need Scraping**: Units with `MISSING_INEC` or `BOTH_MISSING` status
- **Need Update**: Units with `MISSING_EXISTING` or `DIFFERENT` status

## Data Quality Checks

### Coordinate Validation

Coordinates are considered valid if:
- Latitude: -90 to 90
- Longitude: -180 to 180
- Within expected bounds for Nigeria (roughly):
  - Latitude: 4° to 14°
  - Longitude: 3° to 15°

### LGA-Specific Bounds

Example for GAMAWA LGA:
- Latitude: 11.7 to 12.4
- Longitude: 10.3 to 10.9

## INEC CVR Scraping Details

### Source

- URL: https://cvr.inecnigeria.org/pu
- Method: Form-based cascading dropdowns
- Rate Limit: 2-3 seconds between requests (recommended)

### Form Structure

1. **SearchStateId**: State dropdown
2. **SearchLocalGovernmentId**: LGA dropdown (loads after state)
3. **SearchRegistrationAreaId**: Registration Area/Ward dropdown
4. **SearchPollingUnitId**: Polling Unit dropdown

### Data Extraction

Extracts from results page:
- Polling unit name
- Latitude/longitude coordinates
- Address (if available)
- Registered voters count (if available)

## Example: Fixing GAMAWA

### Current Issue
- 261 total polling units
- 133 (51%) have correct coordinates
- 128 (49%) have incorrect coordinates (outside expected bounds)

### Solution Steps

```bash
# 1. Compare and generate scraping list
npm run compare:coords -- --state=BAUCHI --lga=GAMAWA
# Output: scrape-bauchi-gamawa.txt

# 2. Scrape INEC data (takes ~15-20 minutes for 128 units)
npm run scrape:inec:batch -- --codes=scrape-bauchi-gamawa.txt --delay=3000

# 3. Verify improvements
npm run compare:coords -- --state=BAUCHI --lga=GAMAWA

# 4. Update existing data (when ready)
# npm run sync:from:inec -- --state=BAUCHI --lga=GAMAWA --mode=replace
```

## Files & Scripts

### Scripts

- `scripts/scrape-inec-batch.ts`: Batch scraper with database integration
- `scripts/compare-coordinates.ts`: Comparison and analysis tool
- `scripts/scrape-inec-v2.ts`: Single-unit scraper (for testing)

### Entities

- `src/entities/inec-polling-unit.entity.ts`: INEC data schema
- `src/entities/polling-unit.entity.ts`: Existing schema

### Package Scripts

```json
{
  "scrape:inec:batch": "ts-node scripts/scrape-inec-batch.ts",
  "compare:coords": "ts-node scripts/compare-coordinates.ts"
}
```

## Best Practices

1. **Rate Limiting**: Always use 2-3 second delays between requests
2. **Batch Processing**: Scrape in batches of 50-100 units
3. **Verification**: Compare results after scraping
4. **Backup**: Keep existing data until verified
5. **Incremental**: Start with problem LGAs (like GAMAWA)

## Troubleshooting

### Scraper Issues

**Problem**: "Polling unit not found in dropdown"
- INEC naming may differ from our codes
- Scraper tries fuzzy matching by number
- Check `inec-page.html` for actual dropdown content

**Problem**: "No coordinates found"
- INEC may not display coordinates for all units
- Result saved with NULL coordinates
- Manual verification needed

### Database Issues

**Problem**: "Connection refused"
- Ensure PostgreSQL is running: `docker-compose up -d`
- Check DATABASE_URL environment variable

**Problem**: "Table inec_polling_units does not exist"
- Entity will auto-create with synchronize: true
- Or run migration (when created)

## Next Steps

1. ✅ Create parallel schema (DONE)
2. ✅ Build batch scraper (DONE)
3. ✅ Build comparison tool (DONE)
4. 🔄 Scrape GAMAWA LGA
5. ⏳ Build sync/merge tool
6. ⏳ Extend to other problematic LGAs
7. ⏳ Full Nigeria scrape (scheduled job)

## Notes

- INEC data is considered the authoritative source
- Existing data should be preserved until verification
- Gradual migration approach minimizes risk
- Monitor scraping for rate limiting issues
