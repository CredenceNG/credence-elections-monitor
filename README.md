# Credence Election Monitor (API‑First, Nigeria)

NestJS + TypeORM + PostGIS backend for **location-based election monitoring** at **Polling Unit (PU)** and **Ward** levels. 
Designed for API-first mobile apps and dashboards, with agentic automation (triage, OCR queue, sitreps), real-time mapping, and strict auditability.

---

## ✨ Key Features

- **Auth & Roles**: JWT, role guards (`observer`, `supervisor`, `state_admin`, `national_admin`)
- **Reference Data**: States, LGAs, Wards, PUs (PostGIS `geography(Point,4326)`)
- **Observer Ops**: check‑in with **geofence** validation; incidents (media); results submission (EC8A + tallies)
- **Agentic Layer**: BullMQ queues (OCR, triage), policy-based escalation, flags, approvals
- **Webhooks**: HMAC‑signed delivery with retries
- **Data Quality**: results consistency checks (sum, turnout threshold)
- **Deduplication**: incident de‑dupe (100 m / 10 min + cosine similarity)
- **Sitreps**: daily LGA situation reports
- **Maps**: GeoJSON endpoints + **Leaflet viewer** with Incidents, PUs, Check‑ins, Results, Heatmap, and **Geofences**

---

## 🧰 Tech Stack

- **Runtime**: Node 18+, NestJS 10, TypeScript 5
- **DB**: PostgreSQL + **PostGIS**
- **Queues**: Redis + BullMQ
- **Storage**: MinIO (S3-compatible)
- **Docs**: Swagger at `/docs`
- **Static**: Leaflet map at `/map.html`

---

## 🧑‍💻 Local Development (Docker)

1) **Clone & env**
```bash
cp .env.example .env
```

2) **Infra**
```bash
docker-compose up -d          # PostGIS, MinIO, Redis
```

3) **Install & Run**
```bash
npm i
npm run build
npm run start:dev             # API on :3000
npm run start:queues          # OCR + triage workers
open http://localhost:3000/docs
open http://localhost:3000/map.html
```

### Seed Nigerian Admin Boundaries & PUs

**Quick (Recommended - 2-3 minutes):**
```bash
git clone https://github.com/CredenceNG/nigerian-state-lgas-wards-polling-units
cp nigerian-state-lgas-wards-polling-units/states-and-lgas-and-wards-and-polling-units.json ./data/
npm run seed:fast -- --file ./data/states-and-lgas-and-wards-and-polling-units.json
```

**Standard (Slower):**
```bash
npm run seed:file -- --file ./data/states-and-lgas-and-wards-and-polling-units.json
```

> **📖 See [Seeding Documentation](docs/SEEDING.md) for detailed guide, troubleshooting, and performance tips.**

**Expected Output:**
- 37 States
- 774 LGAs (Local Government Areas)
- 8,813 Wards
- 118,532 Polling Units

### Sync GPS Coordinates from INEC

Once polling units are seeded, add GPS coordinates from the official INEC dataset:

```bash
npm run sync:coordinates
```

This will:
- ✅ Download polling unit coordinates from INEC
- ✅ Match with existing records using fuzzy matching
- ✅ Filter invalid coordinates (outside Nigeria bounds)
- ✅ Update database with PostGIS geometry
- ✅ Enable geofencing, heatmaps, and location-based features on the map

**Expected Output:**
- ~70% coverage (85,000+ polling units with GPS coordinates)
- Duplicate coordinates flagged (will be reviewed later)
- Ready for interactive mapping

> **📖 See [Coordinate Sync Guide](docs/COORDINATES_SYNC.md) for detailed setup, data quality notes, and troubleshooting.**

> ⚠️ **Data Quality Notice**: The INEC CSV source has significant data quality issues (invalid coordinates, duplicates). See `SYNC_RESULTS.md` for analysis. Consider using **manual coordinate collection** instead (see below).

### 📍 Manual Coordinate Collection (Recommended)

Due to data quality issues with automated sync, the system now supports **manual coordinate submission** by observers and admins:

#### For Observers (Field Collection)
```bash
POST /observer/polling-unit/{pu_code}/coordinates
{
  "latitude": 9.0820,
  "longitude": 8.6753,
  "accuracy_m": 10,
  "notes": "GPS reading from polling unit entrance"
}
```

#### For Admins (Single Update)
```bash
PUT /admin/polling-units/{pu_code}/coordinates
{
  "latitude": 9.0820,
  "longitude": 8.6753,
  "source": "Verified from Google Maps"
}
```

#### For Admins (Bulk Import)
```bash
POST /admin/polling-units/coordinates/bulk
{
  "coordinates": [
    {"pu_code": "PU001", "latitude": 9.0820, "longitude": 8.6753, "source": "INEC"},
    {"pu_code": "PU002", "latitude": 9.0825, "longitude": 8.6758, "source": "GPS"}
  ]
}
```

> **📖 See [Manual Coordinates Guide](MANUAL_COORDINATES_GUIDE.md) for complete documentation including mobile app integration, validation rules, and bulk import instructions.**
>
> **🎯 Quick Reference**: See [Coordinates Quick Ref](COORDINATES_QUICK_REF.md) for API examples.

---

## ☁️ Deploy to DigitalOcean

### Option A — Single Droplet (Docker Compose)

1) **Create Droplet** (Ubuntu 22.04+, 2 vCPU / 4GB RAM suggested).
2) **Install Docker**
```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
```
3) **Clone project & env**
```bash
git clone <your-fork> credence-election-monitor && cd $_
cp .env.example .env
```
4) **Configure ports** in `.env` (e.g., `PORT=3000`) and open firewall:
```bash
sudo ufw allow 3000/tcp
sudo ufw allow 9000,9001,5432,6379/tcp   # restrict via VPC/security groups in production
```
5) **Run**
```bash
docker-compose up -d
npm i
npm run build
npm run start:dev &
npm run start:queues &
```
6) **Reverse proxy** (optional): put Nginx/Caddy in front; add TLS via Let’s Encrypt.

> **Production tip:** Prefer **Managed PostgreSQL** (with PostGIS), **Managed Redis**, and **Spaces** (S3) for durability. Point env vars to managed services, and disable local containers for those services.

### Option B — App Platform + Managed Services (recommended)

- Provision **Managed PostgreSQL** (enable PostGIS extension), **Managed Redis**, **Spaces**.
- In App Platform, deploy **Node** service from your repo; set env vars to managed endpoints.
- Run workers as a **second service** executing `node dist/workers/main.js`.
- Add health checks to `/docs` or a new `/health` endpoint.

---

## 🔐 Environment Variables (excerpt)

- `PORT`, `NODE_ENV`
- **DB**: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_NAME`
- **JWT**: `JWT_SECRET`, `JWT_EXPIRES`
- **S3/MinIO**: `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET`, `S3_REGION`
- **Redis**: `REDIS_HOST`, `REDIS_PORT`, or `REDIS_URL`
- **Policies**: `POLICY_FILE` (default `./policies/default.policy.yaml`)
- **Results**: `RESULT_MAX_TURNOUT_RATIO` (default `0.95`)

---

## 📚 APIs (high level)

- **Auth**: `POST /auth/token`
- **Reference**: `/reference/states|lgas|wards|polling-units`
- **Observer**: `GET /observer/profile`, `POST /observer/check-in`
- **Reports**: `POST /reports/incidents` (media + `coords` optional)
- **Results**: `POST /results/submit` (image + `tallies_json`); auto-checks + flags
- **Admin**: assignments, webhooks, approvals, CSV import, sitreps
- **Agent Tools**: `/agent/tools/get-pu|create-flag|notify|enqueue-ocr|validate-result|approve-result`
- **Maps**:
  - GeoJSON: `/maps/geojson/pus|incidents|checkins|results`
  - Heatmap: `/maps/heat/incidents`
  - **Geofence**: `/maps/geofence?pu_code=...`, `/maps/geojson/geofence?pu_code=...`

See **Swagger** at `/docs` for full schemas.

---

## 🗺️ Map Viewer

Open `http://localhost:3000/map.html`. Buttons:
- **Incidents**, **Polling Units**, **Check-ins**, **Results**, **Heat**
- **Geofence controls**:
  - Enter **PU code** → *Show PU Geofence*
  - Paste **Observer JWT** → *My Geofence* (uses `/observer/profile`)

---

## 🧪 Dev Workflow

```bash
npm run lint
npm run test
npm run build
npm run start:dev
npm run start:queues
```

---

## 🆘 Troubleshooting

- **No GeoJSON points?** Ensure PUs have `geom` (seed JSON with `lat/lon`), incidents include `coords`, and results link to existing PUs.
- **ST_DWithin error?** Confirm **PostGIS** is enabled and `polling_units.geom` is a `geography(Point,4326)`.
- **Queues not running?** Check `REDIS_HOST/URL` and `npm run start:queues` logs.

---

## 📝 License & Attribution

© Credence. For use with Nigeria‑specific election monitoring workflows.
