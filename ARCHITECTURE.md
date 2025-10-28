# Credence Election Monitor — Architecture

## 1. Overview

An **API-first** backend enabling field observers to submit **check-ins**, **incidents**, and **results** from Polling Units (PUs). 
Backed by **PostGIS** for geofencing/queries; **Redis + BullMQ** for agentic automation (triage, OCR, sitreps); **MinIO/S3** for media; **Swagger** for contracts; and **GeoJSON** + **Leaflet** for mapping.

```
Mobile App → API (NestJS)
           → Postgres + PostGIS
           → Redis (BullMQ queues)
           → MinIO (media)
           → Webhooks (HMAC)
Dashboards → Maps (GeoJSON) + Sitrep endpoints
```

## 2. Modules

- **Auth**: JWT strategy + guards; roles (`observer`, `supervisor`, `state_admin`, `national_admin`)
- **Reference**: States, LGAs, Wards, PUs (+ geospatial columns)
- **Observer**: check‑in (geofence validation), assignment profile
- **Reports**: incidents (media), coordinates optional
- **Results**: EC8A upload + `tallies_json`; consistency checks; status workflow
- **Admin**: assignments, webhooks (HMAC), approvals, CSV import
- **Agent**: tool endpoints (get PU, create flag, notify, enqueue OCR, validate/approve result)
- **Workers**: OCR (stub), triage (dedupe), sitrep (aggregation)
- **Sitreps**: daily per‑LGA stats and summary
- **Maps**: GeoJSON endpoints (PUs, Incidents, Check‑ins, Results, Heat), geofence API, Leaflet viewer

## 3. Data Model (selected)

- `states(code, name)`
- `lgas(code, name, state_code)`
- `wards(code, name, lga_code)`
- `polling_units(code, name, ward_code, lga_code, state_code, geom geography(Point,4326), geofence_m int)`
- `users(id, display_name, email, password_hash, roles[], is_active)`
- `observer_assignments(id, user_id, pu_code, start_at, end_at)`
- `incidents(id, pu_code, category, severity, description, device_ts, server_ts, coords geography(Point,4326), ward_code?, lga_code?, duplicate_of?)`
- `results(id, pu_code, tallies jsonb, device_ts, server_ts, status)`
- `flags(id, target_type, target_id, reason, details?, severity, created_at, created_by?)`
- `audit_events(id, actor_user_id, action, target_type?, target_id?, meta, created_at)`
- `webhooks(id, org_id, url, secret, event_types[], is_active)`
- `approvals(id, target_type, target_id, action, status, note?, decided_by?, decided_at?)`
- `checkins(id, user_id, pu_code, coords geography(Point,4326), device_ts, server_ts, notes?)`
- `sitreps(id, lga_code, report_date, stats jsonb, summary, created_at)`

## 4. Agentic Pipeline

- **Events**: `incident.created`, `result.submitted`, `observer.checkin` (emitted/logged)
- **Queues**: 
  - `ocr`: extract tallies from EC8A (stubbed) → set `results.status`
  - `triage`: de‑dup incidents (spatio‑temporal + cosine similarity)
  - *(optional)* `escalations`: evaluate policy for routing
- **Policy Engine**: YAML/JSON (`policies/default.policy.yaml`):
  - incident keywords → `critical|high|...`
  - escalation matrix → who to notify
  - results turnout threshold (`RESULT_MAX_TURNOUT_RATIO`)

**Human‑in‑the‑loop**: approvals (`/admin/approvals`) drive state changes for sensitive actions (e.g., verify results).

## 5. Security & Governance

- **JWT** per request; **role guards** on Admin & Agent tools; least‑privilege design
- **HMAC webhooks** for outbound notifications
- **Audit trail**: every tool/action writes an `audit_events` row
- **PII/Media**: store in S3/MinIO; generate signed URLs for access (future)
- **No political persuasion**: classification, validation, routing only

## 6. Mapping

- **GeoJSON endpoints**: PUs, Incidents, Check‑ins, Results; Heatmap points
- **Geofence**: per‑PU radius (buffered) returned as center+radius or GeoJSON polygon
- **Viewer**: Leaflet `/map.html` as a dev-friendly reference client
- **Scalability**: upgrade path to **MVT/vector tiles** (Tegola/tileserver-gl) for millions of points

## 7. Deployment Topology (DigitalOcean)

### Local Compose (dev)
- Single host runs API + workers; PostGIS, Redis, MinIO via Docker Compose

### DigitalOcean (recommended)
- App Platform: **API service** (Node) + **Worker service** (queues)
- Managed: Postgres (enable **postgis**), Redis, Spaces (S3)
- Private networking, firewall‑restricted ingress
- Nginx/Caddy for TLS and compression if running on Droplets

## 8. Extensibility Roadmap

- **OIDC** (Auth0/Keycloak) for organization‑scoped projects
- **Photo forensics** (EXIF, blur/edge detection) for EC8A quality
- **Analytics**: time‑series endpoints, LGA/ward dashboards
- **Realtime**: SSE/WebSocket for live map updates
- **RAG** on audit/flags for smarter triage suggestions

