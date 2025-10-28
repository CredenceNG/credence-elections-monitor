# 🎯 Quick Reference: Manual Coordinates

## Observer: Submit Coordinates

```bash
POST /observer/polling-unit/{pu_code}/coordinates

{
  "latitude": 9.0820,
  "longitude": 8.6753,
  "accuracy_m": 10,
  "notes": "Optional details"
}
```

**Requirements**:
- ✅ Observer must be assigned to polling unit
- ✅ Coordinates within Nigeria (2-15°N, 2-16°E)

---

## Admin: Update Single Polling Unit

```bash
PUT /admin/polling-units/{pu_code}/coordinates

{
  "latitude": 9.0820,
  "longitude": 8.6753,
  "source": "Google Maps"
}
```

**Requirements**:
- ✅ Admin role (state_admin or national_admin)
- ✅ Valid polling unit code

---

## Admin: Bulk Import

```bash
POST /admin/polling-units/coordinates/bulk

{
  "coordinates": [
    {
      "pu_code": "PU001",
      "latitude": 9.0820,
      "longitude": 8.6753,
      "source": "INEC Official"
    },
    {
      "pu_code": "PU002",
      "latitude": 9.0825,
      "longitude": 8.6758,
      "source": "Field Survey"
    }
  ]
}
```

**Returns**: Stats with total/updated/failed counts

---

## Check Coverage

```bash
GET /maps/sync/status

Response:
{
  "totalPollingUnits": 118532,
  "withCoordinates": 45000,
  "coverage": "38.0%"
}
```

---

## Validation Bounds

| Parameter | Min | Max | Example |
|-----------|-----|-----|---------|
| Latitude | 2°N | 15°N | 9.0820 |
| Longitude | 2°E | 16°E | 8.6753 |

---

## Common Errors

| Error | Cause | Solution |
|-------|-------|----------|
| 403 Forbidden | Not assigned | Admin must assign observer first |
| 400 Bad Request | Outside bounds | Check lat/lon values |
| 404 Not Found | Invalid PU code | Verify polling unit exists |

---

## CSV Format for Import

```csv
pu_code,latitude,longitude,source
PU001,9.0820,8.6753,INEC
PU002,9.0825,8.6758,GPS
```

Convert to JSON array before submitting to bulk endpoint.

---

**Full Documentation**: See `MANUAL_COORDINATES_GUIDE.md`
