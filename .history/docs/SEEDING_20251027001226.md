# Database Seeding Guide

This guide explains how to seed the Credence Election Monitor database with Nigerian electoral data.

## Overview

The application requires reference data for Nigeria's administrative hierarchy:
- **37 States**
- **774 Local Government Areas (LGAs)**
- **8,813 Wards**
- **118,532 Polling Units**

This data enables location-based election monitoring with geofencing and geographic queries.

---

## Quick Start

### Prerequisites
- PostgreSQL database running (via Docker Compose)
- Application built (`npm run build`)
- Data file available in `./data/` directory

### Basic Seeding

```bash
# Fast seeding (recommended - completes in ~2-3 minutes)
npm run seed:fast -- --file ./data/states-and-lgas-and-wards-and-polling-units.json
```

---

## Seeding Options

### Option 1: Fast Batch Seeding (Recommended)

**Command:**
```bash
npm run seed:fast -- --file ./data/states-and-lgas-and-wards-and-polling-units.json
```

**Features:**
- ✅ Batch inserts (500 records at a time)
- ✅ Handles duplicate records automatically
- ✅ Progress indicators
- ✅ Completes in 2-3 minutes
- ✅ Memory efficient

**Output:**
```
Processing 37 states...
Collected: 37 states, 774 LGAs, 8813 wards, 118532 polling units
Starting batch inserts (ignoring duplicates)...
Inserting states...
Inserting LGAs...
Inserting wards...
Inserting polling units in batches (with conflict handling)...
  Inserted 500 / 118532 polling units
  Inserted 1000 / 118532 polling units
  ...
  Inserted 118532 / 118532 polling units

✅ Seed complete!
{
  "stateCount": 37,
  "lgaCount": 774,
  "wardCount": 8813,
  "puCount": 118532
}
```

### Option 2: Standard Seeding (Slower)

**Command:**
```bash
npm run seed:file -- --file ./data/states-and-lgas-and-wards-and-polling-units.json
```

**Features:**
- Individual record inserts
- Takes significantly longer (hours for 118k+ records)
- Use only for debugging or small datasets

---

## Data File Format

### Expected JSON Structure

```json
[
  {
    "state": "abia",
    "lgas": [
      {
        "lga": "aba-north",
        "wards": [
          {
            "ward": "ariaria-market",
            "polling_units": [
              "osusu-rd-prim-school-premises-i",
              "osusu-rd-prim-school-premises-ii",
              ...
            ]
          }
        ]
      }
    ]
  }
]
```

### Supported Field Names

The seeder supports multiple naming conventions:

**States:**
- `name`, `state`, `State`
- `code`, `state_code`

**LGAs:**
- `name`, `lga`, `LGA`
- `code`, `lga_code`
- Array: `lgas`, `LGAs`, `local_governments`

**Wards:**
- `name`, `ward`
- `code`, `ward_code`
- Array: `wards`, `Wards`

**Polling Units:**
- String: polling unit name
- Object: `{ name, code, latitude, longitude }`
- Array: `polling_units`, `pollingUnits`, `pus`

### Code Generation

If codes are not provided, they are auto-generated:
```
State:  NG-{SLUGIFIED_NAME}
LGA:    {STATE_CODE}-{SLUGIFIED_NAME}
Ward:   {LGA_CODE}-{SLUGIFIED_NAME}
PU:     {WARD_CODE}-{SLUGIFIED_NAME}
```

Example: `NG-ABIA-ABA-NORTH-ARIARIA-MARKET-OSUSU-RD-PRIM-SCHOOL-PREMISES-I`

---

## Database Management

### Clear All Data

```bash
# Using Docker Compose
docker-compose exec -T db psql -U postgres -d elex -c "TRUNCATE polling_units, wards, lgas, states CASCADE;"
```

⚠️ **Warning:** This will also delete:
- `observer_assignments` (due to CASCADE)
- Any related data

### Verify Seeded Data

```bash
# Check counts via API
curl http://localhost:3000/reference/states | jq '. | length'
curl http://localhost:3000/reference/lgas | jq '. | length'
curl http://localhost:3000/reference/wards | jq '. | length'
curl http://localhost:3000/reference/polling-units | jq '. | length'

# Sample polling units
curl 'http://localhost:3000/reference/polling-units?limit=5' | jq '.'
```

### Check Database Directly

```bash
# Via Docker
docker-compose exec db psql -U postgres -d elex

# Run queries
SELECT COUNT(*) FROM states;
SELECT COUNT(*) FROM lgas;
SELECT COUNT(*) FROM wards;
SELECT COUNT(*) FROM polling_units;

# Sample data
SELECT * FROM states LIMIT 5;
SELECT * FROM polling_units WHERE state_code = 'NG-LAGOS' LIMIT 10;
```

---

## Implementation Details

### Fast Seeder Architecture

**File:** `src/seed/loader-fast.ts`

**Process:**
1. **Read & Parse:** Load JSON file into memory
2. **Collect Entities:** Build arrays of all entities with generated codes
3. **Batch Insert:** Insert in batches with conflict resolution
   - States → all at once
   - LGAs → all at once
   - Wards → all at once
   - Polling Units → 500 at a time

**Key Features:**
```typescript
// Duplicate handling
await ds.createQueryBuilder()
  .insert()
  .into(PollingUnit)
  .values(batch)
  .orIgnore() // Skip duplicates
  .execute();
```

### Geographic Data

**PostGIS Format:**
```typescript
const geom = (lat != null && lon != null) 
  ? `SRID=4326;POINT(${lon} ${lat})` 
  : null;
```

**Default Geofence:** 75 meters

---

## Troubleshooting

### Issue: "Duplicate key value violates unique constraint"

**Cause:** Data file contains duplicate codes

**Solution:** Use `seed:fast` which handles duplicates with `orIgnore()`

### Issue: Seeding takes too long / appears stuck

**Cause:** Using `seed:file` for large datasets

**Solution:** Use `seed:fast` instead:
```bash
npm run seed:fast -- --file ./data/states-and-lgas-and-wards-and-polling-units.json
```

### Issue: Out of memory

**Cause:** Processing 118k+ records in memory

**Solutions:**
- Increase Node.js heap size:
  ```bash
  NODE_OPTIONS="--max-old-space-size=4096" npm run seed:fast -- --file ./data/file.json
  ```
- Split data file into smaller chunks
- Reduce batch size in `loader-fast.ts`

### Issue: Missing data file

**Error:** `ENOENT: no such file or directory`

**Solution:** Clone the data repository:
```bash
git clone https://github.com/CredenceNG/nigerian-state-lgas-wards-polling-units
cp nigerian-state-lgas-wards-polling-units/states-and-lgas-and-wards-and-polling-units.json ./data/
```

---

## Custom Data Sources

### Adding Geographic Coordinates

If your data includes GPS coordinates:

```json
{
  "ward": "ward-name",
  "polling_units": [
    {
      "name": "polling-unit-name",
      "latitude": 6.5244,
      "longitude": 3.3792
    }
  ]
}
```

The seeder will automatically convert to PostGIS format.

### Custom Geofence Radius

Default is 75 meters. To customize, edit `src/seed/loader-fast.ts`:

```typescript
puEntities.push({
  code: puCode,
  name: puName,
  wardCode,
  lgaCode,
  stateCode,
  geom: (lat != null && lon != null) ? `SRID=4326;POINT(${lon} ${lat})` : null,
  geofenceM: 100 // Change this value
});
```

---

## Performance Benchmarks

**Dataset:** 118,532 polling units, 8,813 wards, 774 LGAs, 37 states

| Method | Time | Records/sec |
|--------|------|-------------|
| `seed:file` (individual inserts) | ~2-4 hours | ~10-15 |
| `seed:fast` (batch inserts) | ~2-3 minutes | ~600-1000 |

**System:** MacBook Pro, PostgreSQL 16 (Docker), 16GB RAM

---

## API Endpoints for Reference Data

After seeding, these endpoints become available:

### States
```
GET /reference/states
```

### LGAs
```
GET /reference/lgas?state_code=NG-LAGOS
```

### Wards
```
GET /reference/wards?lga_code=NG-LAGOS-ALIMOSHO
```

### Polling Units
```
GET /reference/polling-units?ward_code=NG-LAGOS-ALIMOSHO-AGBADO-I
GET /reference/polling-units?lga_code=NG-LAGOS-ALIMOSHO
GET /reference/polling-units?state_code=NG-LAGOS
```

---

## Production Considerations

### Initial Deployment

1. **Seed during deployment:**
   ```bash
   npm run build
   npm run seed:fast -- --file ./data/states-and-lgas-and-wards-and-polling-units.json
   npm run start:prod
   ```

2. **Verify data loaded:**
   ```bash
   curl http://localhost:3000/reference/states | jq 'length'
   ```

### Updates & Migrations

**For data updates:**
1. Backup existing data
2. Clear old data with TRUNCATE
3. Run seed with new data file
4. Verify counts and sample records

**For schema changes:**
1. Create TypeORM migration
2. Run `npm run migration:run`
3. Re-seed if needed

### Backup Strategy

```bash
# Backup reference data
docker-compose exec db pg_dump -U postgres -d elex \
  -t states -t lgas -t wards -t polling_units \
  > backup-reference-data.sql

# Restore
docker-compose exec -T db psql -U postgres -d elex < backup-reference-data.sql
```

---

## Related Documentation

- [Architecture Guide](../ARCHITECTURE.md)
- [README](../README.md)
- [Copilot Instructions](../.github/copilot-instructions.md)

---

## Support

For issues or questions:
- Check existing issues: https://github.com/CredenceNG/credence-election-monitor/issues
- Data source: https://github.com/CredenceNG/nigerian-state-lgas-wards-polling-units

---

## Testing with Single State (Kogi Example)

### Fetching Real Data from inec-polling-units

The [inec-polling-units repository](https://github.com/mykeels/inec-polling-units) contains real INEC data with GPS coordinates.

**Step 1: Download Kogi State data**

```bash
# Create data directory if it doesn't exist
mkdir -p ./data

# Download Kogi State JSON (replace with actual file structure from repo)
curl -o ./data/kogi-state.json \
  https://raw.githubusercontent.com/mykeels/inec-polling-units/master/data/states/kogi.json

# OR clone the entire repository
git clone https://github.com/mykeels/inec-polling-units
cp inec-polling-units/data/states/kogi.json ./data/
```

**Step 2: Seed Kogi State**

```bash
npm run seed:fast -- --file ./data/kogi-state.json
```

**Step 3: Verify the data**

```bash
# Check Kogi State was seeded
curl 'http://localhost:3000/reference/states' | jq '.[] | select(.name | test("Kogi"; "i"))'

# Get Kogi polling units with coordinates
curl 'http://localhost:3000/reference/polling-units?state_code=NG-KOGI&limit=10' | jq '.'

# Count polling units in Kogi
curl 'http://localhost:3000/reference/polling-units?state_code=NG-KOGI' | jq 'length'
```

### Visualizing Polling Units on a Map

**Step 4: Create a simple map viewer**

Create `public/kogi-map.html`:

```html
<!DOCTYPE html>
<html>
<head>
  <title>Kogi State Polling Units</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    body { margin: 0; padding: 0; }
    #map { height: 100vh; width: 100%; }
    .info { padding: 6px 8px; background: white; box-shadow: 0 0 15px rgba(0,0,0,0.2); border-radius: 5px; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const map = L.map('map').setView([7.7333, 6.7333], 9);
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap'
    }).addTo(map);

    // Fetch Kogi polling units
    fetch('http://localhost:3000/reference/polling-units?state_code=NG-KOGI')
      .then(r => r.json())
      .then(pus => {
        let count = 0;
        pus.forEach(pu => {
          // Extract coordinates from PostGIS POINT
          if (pu.geom) {
            const match = pu.geom.match(/POINT\(([^ ]+) ([^ ]+)\)/);
            if (match) {
              const lon = parseFloat(match[1]);
              const lat = parseFloat(match[2]);
              
              L.marker([lat, lon])
                .bindPopup(`<b>${pu.name}</b><br>Code: ${pu.code}<br>Ward: ${pu.wardCode}`)
                .addTo(map);
              count++;
            }
          }
        });
        
        const info = L.control({position: 'topright'});
        info.onAdd = function() {
          const div = L.DomUtil.create('div', 'info');
          div.innerHTML = `<h4>Kogi State</h4>Polling Units: ${pus.length}<br>With GPS: ${count}`;
          return div;
        };
        info.addTo(map);
      });
  </script>
</body>
</html>
```

**Step 5: Serve the map viewer**

```bash
# Option 1: Using the NestJS app (if static serving is configured)
# Access http://localhost:3000/kogi-map.html

# Option 2: Using a simple HTTP server
cd public
python3 -m http.server 8080
# Access http://localhost:8080/kogi-map.html

# Option 3: Using npx
npx http-server public -p 8080
```

### Data Structure Notes

The inec-polling-units repository structure may vary. Common formats include:

```json
{
  "state": "Kogi",
  "state_code": "KO",
  "lgas": [
    {
      "name": "Lokoja",
      "wards": [
        {
          "name": "Lokoja A",
          "polling_units": [
            {
              "name": "Lokoja Township Primary School",
              "lat": 7.7974,
              "lon": 6.7400
            }
          ]
        }
      ]
    }
  ]
}
```

Our seeder handles multiple coordinate field names (see "Compatibility with inec-polling-units" section above).

---

## Compatibility with inec-polling-units (https://github.com/mykeels/inec-polling-units)

Short answer: Yes — the inec-polling-units structure is aligned with our expected hierarchy and will work with the seeder after minor field-mapping/normalization.

Why it aligns
- Both use the hierarchical model: State -> LGA -> Ward -> Polling Unit.
- Polling units are typically represented either as strings (name only) or as objects containing name and optional coordinates.

Common differences you may encounter
- Field names: state / name / State, lgas / LGAs / local_governments, wards / Wards, polling_units / pollingUnits / pus.
- Polling unit coordinates: may appear as
  - { latitude, longitude }
  - { lat, lon } or { lat, lng } or { latitude, long }
  - { location: { lat, lng } }
  - Strings instead of numbers (e.g. "6.5244")

Mapping rules for our seeder
- Polling unit objects with coordinates should be converted to PostGIS geography Points using the order: longitude then latitude.
- Accept and normalize common key names before seeding.
- If coordinates are missing or invalid, geom should be set to null and seeder will still import the PU (no geofence geometry).

Minimal conversion snippet (TypeScript)
- Use this normalization when building the PollingUnit entities to insert:

```typescript
// filepath: /Users/itops/Downloads/credence-election-monitor/docs/SEEDING.md (example snippet)
// ...existing code...
const raw = /* polling unit object from file */;
const latStr = raw.latitude ?? raw.lat ?? raw.location?.lat ?? raw.lat_str ?? raw.Latitude;
const lonStr = raw.longitude ?? raw.lon ?? raw.lng ?? raw.location?.lng ?? raw.long ?? raw.Longitude;

const lat = latStr != null ? parseFloat(String(latStr)) : NaN;
const lon = lonStr != null ? parseFloat(String(lonStr)) : NaN;

const geom = (isFinite(lat) && isFinite(lon))
  ? `SRID=4326;POINT(${lon} ${lat})` // IMPORTANT: lon before lat
  : null;

// then push entity
// puEntities.push({ code: puCode, name: puName, wardCode, lgaCode, stateCode, geom, geofenceM: 75 });
```

Notes and gotchas
- Always parse coordinate strings with parseFloat and test isFinite.
- Keep the longitude/latitude order (PostGIS expects lon first).
- If the inec repo uses nested location objects (e.g., location: { lat, lng }), normalize those keys to the top-level before conversion.
- Codes are generated if absent (see "Code Generation" above); ensure slugification rules match your expectations for consistent deduplication.

Example JSON that maps directly
```json
{
  "state": "lagos",
  "lgas": [
    {
      "lga": "alimosho",
      "wards": [
        {
          "ward": "agbado-i",
          "polling_units": [
            {
              "name": "Agbado Primary School",
              "latitude": 6.589,
              "longitude": 3.372
            }
          ]
        }
      ]
    }
  ]
}
```

If your copy of the inec data uses slightly different key names, a tiny normalization script (see snippet above) is sufficient — no schema changes required in the seeder.
