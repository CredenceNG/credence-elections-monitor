# INEC Mass Scraping Plan - 170,000 Polling Units

## Strategy: Two-Phase Approach

### Phase 1: Metadata Harvest (Fast) ✅
**Objective**: Collect all PU codes, names, and hierarchies

```bash
# Run for all states (takes ~8 hours)
npm run harvest:inec -- --all

# Or state by state for monitoring
npm run harvest:inec -- --state=ABIA
npm run harvest:inec -- --state=ADAMAWA
# ... etc for all 37 states
```

**Performance**: 
- Speed: ~380 PUs/minute
- Time: ~7-8 hours for 170,000 PUs
- No timeouts (just metadata collection)

---

### Phase 2: Coordinate Extraction (Parallel)
**Objective**: Extract GPS coordinates using parallel workers

```bash
# Use 10 parallel workers (recommended)
npm run fetch:parallel -- --workers=10 --all

# Or by state for better monitoring
npm run fetch:parallel -- --workers=10 --state=BAUCHI
```

**Performance Estimates**:

| Workers | PUs/Hour | Time for 170K |
|---------|----------|---------------|
| 5       | ~900     | 189 hours (8 days) |
| 10      | ~1,800   | 95 hours (4 days) |
| 15      | ~2,500   | 68 hours (3 days) |
| 20      | ~3,000   | 57 hours (2.5 days) |

⚠️ **Note**: More workers = higher server load on INEC. Start with 10, monitor for blocks.

---

## Execution Plan

### Week 1: Harvest Metadata
```bash
# Monday: Start harvest
npm run harvest:inec -- --all

# Monitor progress
docker-compose exec db psql -U postgres elex -c "
  SELECT state, COUNT(*) as total 
  FROM inec_polling_units 
  GROUP BY state 
  ORDER BY state;"

# Expected completion: Tuesday morning
```

### Week 2-3: Extract Coordinates (Parallel)
```bash
# Start with moderate parallelism
npm run fetch:parallel -- --workers=10 --all

# Monitor rate and adjust workers if needed
# If no blocks after 1 hour, increase to 15 workers
# If seeing timeouts, reduce to 5 workers
```

### Monitoring Commands

```bash
# Check progress
docker-compose exec db psql -U postgres elex -c "
  SELECT 
    COUNT(*) as total,
    COUNT(*) FILTER (WHERE latitude IS NOT NULL) as with_coords,
    ROUND(100.0 * COUNT(*) FILTER (WHERE latitude IS NOT NULL) / COUNT(*), 2) as percent_complete
  FROM inec_polling_units
  WHERE inec_code != '--SELECT--';"

# Check rate (run every hour)
docker-compose exec db psql -U postgres elex -c "
  SELECT 
    COUNT(*) FILTER (WHERE scraped_at > NOW() - INTERVAL '1 hour') as last_hour,
    COUNT(*) FILTER (WHERE latitude IS NOT NULL AND scraped_at > NOW() - INTERVAL '1 hour') as coords_last_hour
  FROM inec_polling_units;"

# Estimate completion
docker-compose exec db psql -U postgres elex -c "
  WITH stats AS (
    SELECT 
      COUNT(*) FILTER (WHERE latitude IS NOT NULL) as done,
      COUNT(*) FILTER (WHERE latitude IS NULL AND inec_code != '--SELECT--') as remaining,
      COUNT(*) FILTER (WHERE scraped_at > NOW() - INTERVAL '1 hour' AND latitude IS NOT NULL) as rate_per_hour
    FROM inec_polling_units
  )
  SELECT 
    done,
    remaining,
    rate_per_hour,
    ROUND(remaining::numeric / NULLIF(rate_per_hour, 0), 1) as hours_remaining
  FROM stats;"
```

---

## Risk Mitigation

### 1. INEC Server Blocks
- Start with 5-10 workers
- Add delays between requests (already implemented)
- Use different IP if blocked (VPN/proxy)

### 2. Long Runtime (4+ days)
- Run on dedicated server, not laptop
- Use `screen` or `tmux` to survive disconnects
- Save progress after every 1000 PUs

### 3. Data Validation
- Check coordinates are within Nigeria bounds (4-14°N, 3-15°E)
- Flag outliers for manual review
- Keep INEC codes for future re-scraping

---

## After Completion

### 1. Data Comparison
```bash
# Compare INEC data with existing data
npm run compare:coords
```

### 2. Update Main Database
```sql
-- Update polling_units table with correct coordinates
UPDATE polling_units pu
SET 
  geom = ST_SetSRID(ST_MakePoint(ipu.longitude, ipu.latitude), 4326)::geography,
  updated_at = NOW()
FROM inec_polling_units ipu
WHERE pu.pu_code = ipu.inec_code
  AND ipu.latitude IS NOT NULL
  AND ipu.longitude IS NOT NULL
  AND ipu.verified = true;
```

### 3. Verify Map Display
- Check problematic LGAs like GAMAWA
- Verify PUs now appear within correct boundaries
- Test zoom levels work correctly

---

## Estimated Timeline

- **Day 1**: Harvest all metadata (8 hours)
- **Day 2-5**: Extract coordinates with 10 workers (4 days)
- **Day 6**: Data validation and comparison
- **Day 7**: Update main database and test

**Total: ~1 week** ✅

---

## Cost Analysis

**Infrastructure**:
- VPS with good bandwidth: ~$40/month
- Total cost: ~$10 for 1 week

**Labor**:
- Setup: 2 hours
- Monitoring: 1 hour/day × 7 days = 7 hours
- Total: ~9 hours

**Much cheaper than**:
- Google Geocoding API: $850
- Manual correction: Impossible

---

## Success Criteria

✅ All 170,000 PUs have INEC codes and names  
✅ >95% have coordinates (realistic for 170K dataset)  
✅ <5% coordinates outside Nigeria bounds  
✅ Map displays PUs within correct LGA boundaries  
✅ Data saved in inec_polling_units table for future use
