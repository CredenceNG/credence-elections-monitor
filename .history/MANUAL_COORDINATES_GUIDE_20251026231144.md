# 📍 Manual Coordinate Management Guide

**Version**: 1.0  
**Last Updated**: October 18, 2025

This guide explains how observers and administrators can manually add and update GPS coordinates for polling units in the election monitoring system.

---

## 🎯 Overview

The system now supports **manual coordinate collection** through two user roles:

| Role | Capabilities | Use Case |
|------|--------------|----------|
| **Observer** | Update coordinates for assigned polling units | Field data collection during setup |
| **Admin** | Update any polling unit + bulk imports | Corrections, missing data, batch imports |

### Why Manual Coordinates?

After analyzing the INEC CSV data source, we found:
- ❌ 57,326 records with no coordinates
- ❌ 1,500 records with invalid coordinates (outside Nigeria)
- ❌ 75,599 duplicate coordinates
- ✅ **Solution**: Manual collection from field observers and verified sources

---

## 👁️ Observer: Submit Coordinates

Observers can submit GPS coordinates for polling units they're assigned to.

### Prerequisites

1. ✅ Observer must be logged in
2. ✅ Observer must be assigned to the polling unit
3. ✅ Coordinates must be within Nigeria bounds (2-15°N, 2-16°E)

### API Endpoint

```
POST /observer/polling-unit/{pu_code}/coordinates
```

**Authentication**: Required (JWT Bearer token)

### Request Example

```bash
curl -X POST "https://api.example.com/observer/polling-unit/PU001/coordinates" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "latitude": 9.0820,
    "longitude": 8.6753,
    "accuracy_m": 10,
    "notes": "Coordinates taken from polling unit entrance using GPS"
  }'
```

### Request Body

```json
{
  "latitude": 9.0820,           // Required: Latitude (2-15°N)
  "longitude": 8.6753,          // Required: Longitude (2-16°E)
  "accuracy_m": 10,             // Optional: GPS accuracy in meters
  "notes": "Location details"   // Optional: How coordinates were obtained
}
```

### Response (Success)

```json
{
  "success": true,
  "message": "Coordinates updated successfully",
  "polling_unit": "PU001",
  "coordinates": {
    "latitude": 9.0820,
    "longitude": 8.6753,
    "accuracy_m": 10
  },
  "notes": "Coordinates taken from polling unit entrance using GPS",
  "updated_by": "observer-123",
  "updated_at": "2025-10-18T10:30:00.000Z"
}
```

### Error Responses

#### Not Assigned (403)
```json
{
  "statusCode": 400,
  "message": "You are not assigned to this polling unit",
  "error": "Bad Request"
}
```

#### Invalid Coordinates (400)
```json
{
  "statusCode": 400,
  "message": [
    "Latitude must be within Nigeria bounds (2°N to 15°N)",
    "Longitude must be within Nigeria bounds (2°E to 16°E)"
  ],
  "error": "Bad Request"
}
```

#### Polling Unit Not Found (404)
```json
{
  "statusCode": 404,
  "message": "Polling unit PU001 not found",
  "error": "Not Found"
}
```

---

## 👨‍💼 Admin: Update Coordinates

Administrators can update coordinates for **any** polling unit without assignment restrictions.

### Prerequisites

1. ✅ Admin must be logged in
2. ✅ User role must be `state_admin` or `national_admin`
3. ✅ Coordinates must be within Nigeria bounds

### API Endpoint

```
PUT /admin/polling-units/{pu_code}/coordinates
```

**Authentication**: Required (JWT Bearer token)  
**Authorization**: `state_admin` or `national_admin` role

### Request Example

```bash
curl -X PUT "https://api.example.com/admin/polling-units/PU001/coordinates" \
  -H "Authorization: Bearer ADMIN_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "latitude": 9.0820,
    "longitude": 8.6753,
    "accuracy_m": 5,
    "source": "Verified from Google Maps"
  }'
```

### Request Body

```json
{
  "latitude": 9.0820,                     // Required: Latitude (2-15°N)
  "longitude": 8.6753,                    // Required: Longitude (2-16°E)
  "accuracy_m": 5,                        // Optional: Estimated accuracy
  "source": "Verified from Google Maps"   // Optional: Data source
}
```

### Response (Success)

```json
{
  "success": true,
  "message": "Coordinates updated successfully",
  "polling_unit": {
    "code": "PU001",
    "name": "Sample Polling Unit",
    "ward": "Ward A",
    "lga": "Sample LGA",
    "state": "Sample State",
    "coordinates": {
      "latitude": 9.0820,
      "longitude": 8.6753,
      "accuracy_m": 5
    },
    "source": "Verified from Google Maps"
  },
  "updated_at": "2025-10-18T10:30:00.000Z"
}
```

---

## 📦 Admin: Bulk Import

Import coordinates for multiple polling units at once from CSV or other sources.

### API Endpoint

```
POST /admin/polling-units/coordinates/bulk
```

**Authentication**: Required (JWT Bearer token)  
**Authorization**: `state_admin` or `national_admin` role

### Request Example

```bash
curl -X POST "https://api.example.com/admin/polling-units/coordinates/bulk" \
  -H "Authorization: Bearer ADMIN_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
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
  }'
```

### Request Body

```json
{
  "coordinates": [
    {
      "pu_code": "PU001",         // Required: Polling unit code
      "latitude": 9.0820,         // Required: Latitude
      "longitude": 8.6753,        // Required: Longitude
      "source": "INEC Official"   // Optional: Data source
    },
    // ... more coordinates
  ]
}
```

### Response (Success)

```json
{
  "success": true,
  "message": "Bulk import completed",
  "stats": {
    "total": 100,
    "updated": 95,
    "failed": 5,
    "errors": [
      "Polling unit PU999 not found",
      "Invalid coordinates for PU888: outside Nigeria bounds",
      "Error updating PU777: Connection timeout"
    ]
  }
}
```

### CSV Format for Import

If you have coordinates in a CSV file, format it like this:

```csv
pu_code,latitude,longitude,source
PU001,9.0820,8.6753,INEC Official
PU002,9.0825,8.6758,Field Survey
PU003,9.0830,8.6760,Google Maps
```

Then convert to JSON format before submitting.

---

## 🛠️ Implementation Guide

### For Observers (Mobile App)

```javascript
// 1. Get user's current GPS location
navigator.geolocation.getCurrentPosition(async (position) => {
  const { latitude, longitude, accuracy } = position.coords;
  
  // 2. Submit to API
  const response = await fetch(
    `/observer/polling-unit/${puCode}/coordinates`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${jwtToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        latitude,
        longitude,
        accuracy_m: accuracy,
        notes: 'Auto-captured from mobile device'
      })
    }
  );
  
  const result = await response.json();
  if (result.success) {
    alert('Coordinates saved successfully!');
  }
});
```

### For Admins (Bulk Import from CSV)

```python
import csv
import json
import requests

# Read CSV file
coordinates = []
with open('polling_units_coordinates.csv', 'r') as file:
    reader = csv.DictReader(file)
    for row in reader:
        coordinates.append({
            'pu_code': row['pu_code'],
            'latitude': float(row['latitude']),
            'longitude': float(row['longitude']),
            'source': row['source']
        })

# Bulk import
response = requests.post(
    'https://api.example.com/admin/polling-units/coordinates/bulk',
    headers={
        'Authorization': f'Bearer {admin_token}',
        'Content-Type': 'application/json'
    },
    json={'coordinates': coordinates}
)

result = response.json()
print(f"Updated: {result['stats']['updated']}")
print(f"Failed: {result['stats']['failed']}")
```

---

## ✅ Validation Rules

All coordinate submissions are validated against these rules:

| Rule | Requirement | Error Message |
|------|-------------|---------------|
| **Latitude Range** | 2°N to 15°N | "Latitude must be within Nigeria bounds" |
| **Longitude Range** | 2°E to 16°E | "Longitude must be within Nigeria bounds" |
| **Data Type** | Valid decimal number | "latitude must be a latitude string or number" |
| **Observer Assignment** | Must be assigned to PU | "You are not assigned to this polling unit" |
| **Polling Unit Exists** | PU code must exist in DB | "Polling unit {code} not found" |

### Nigeria Geographic Bounds

```
Northern boundary:  15° N (Near Chad/Niger border)
Southern boundary:   2° N (Gulf of Guinea)
Western boundary:    2° E (Benin border)
Eastern boundary:   16° E (Cameroon border)
```

**Example Valid Coordinates:**
- Lagos: 6.5244°N, 3.3792°E ✅
- Abuja: 9.0765°N, 7.3986°E ✅
- Kano: 12.0022°N, 8.5919°E ✅

**Example Invalid Coordinates:**
- Toronto: 43.6532°N, -79.3832°W ❌ (Outside Nigeria)
- Hawaii: 21.3099°N, -157.8581°W ❌ (Outside Nigeria)

---

## 📊 Verification & Monitoring

### Check Coverage Status

```bash
curl "https://api.example.com/maps/sync/status" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Response:**
```json
{
  "totalPollingUnits": 118532,
  "withCoordinates": 45000,
  "coverage": "38.0%",
  "readyForMapping": true,
  "enabledFeatures": {
    "geofencing": "enabled",
    "heatmap": "enabled",
    "proximitySearch": "enabled"
  }
}
```

### View Updated Coordinates

Visit the interactive map to see polling units with coordinates:
```
https://your-domain.com/map.html
```

### SQL Query (Database Admin)

```sql
-- Check total coordinates
SELECT 
  COUNT(*) as total_pus,
  COUNT(geom) as with_coordinates,
  ROUND(COUNT(geom)::numeric / COUNT(*)::numeric * 100, 2) as coverage_pct
FROM polling_units;

-- View recent updates (if you add a timestamp column)
SELECT code, name, ST_AsText(geom) as coordinates
FROM polling_units
WHERE geom IS NOT NULL
ORDER BY updated_at DESC
LIMIT 10;
```

---

## 🚀 Best Practices

### For Observers

1. **Use Device GPS**: Enable location services for accurate coordinates
2. **Stand at Entrance**: Take reading from main polling unit entrance
3. **Check Accuracy**: GPS accuracy should be < 20 meters ideally
4. **Add Context**: Note landmarks or details in the notes field
5. **Verify Location**: Double-check you're at the correct polling unit

### For Admins

1. **Verify Sources**: Use authoritative sources (INEC, Google Maps, field surveys)
2. **Batch Import**: Use bulk import for large datasets (faster)
3. **Document Sources**: Always specify the `source` field for traceability
4. **Review Errors**: Check the errors array after bulk imports
5. **Validate Before Import**: Pre-validate coordinates are in Nigeria bounds

### Data Quality Checklist

- [ ] Coordinates are within Nigeria (2-15°N, 2-16°E)
- [ ] Latitude and longitude are not swapped
- [ ] Decimal degrees format (not DMS)
- [ ] No duplicate coordinates (unless legitimately same location)
- [ ] Source documented for audit trail
- [ ] Accuracy noted if known

---

## 🐛 Troubleshooting

### "You are not assigned to this polling unit"

**Solution**: Only observers assigned to a polling unit can update its coordinates. Admin must assign observer first:

```bash
POST /admin/assignments
{
  "observer_id": "user-123",
  "pu_code": "PU001",
  "start_at": "2025-10-18T00:00:00Z",
  "end_at": "2025-10-19T23:59:59Z"
}
```

### "Invalid coordinates outside Nigeria bounds"

**Solution**: Check that:
- Latitude is between 2 and 15
- Longitude is between 2 and 16
- You haven't swapped latitude and longitude

### "Polling unit not found"

**Solution**: Verify:
- Polling unit code is correct (case-sensitive)
- Polling unit exists in database
- Check `/reference/polling-units` endpoint for valid codes

### Bulk Import Shows Many Failures

**Solution**:
1. Review the `errors` array in response
2. Fix issues in source data
3. Re-submit only failed records
4. Check CSV format matches expected structure

---

## 📈 Progress Tracking

### Daily Monitoring

Track coordinate collection progress:

```bash
# Morning check
curl /maps/sync/status

# Log results
echo "$(date): Coverage at $(coverage)%" >> coordinate_progress.log
```

### Target Coverage Goals

| Phase | Target | Timeline |
|-------|--------|----------|
| **Phase 1** | 25% (30K PUs) | Week 1 |
| **Phase 2** | 50% (60K PUs) | Week 2 |
| **Phase 3** | 75% (90K PUs) | Week 3 |
| **Phase 4** | 85% (100K+ PUs) | Week 4 |

---

## 🎓 Training Materials

### Observer Training Script

> "Hello observers! Today you'll learn to add GPS coordinates for your polling unit:
> 
> 1. Open the mobile app
> 2. Navigate to your assigned polling unit
> 3. Tap 'Add Coordinates'
> 4. Allow GPS access when prompted
> 5. Stand at the polling unit entrance
> 6. Wait for GPS accuracy below 20 meters
> 7. Tap 'Submit' to save coordinates
> 8. Verify on the map that your location appears
> 
> Remember: Accurate coordinates help monitor the election effectively!"

### Admin Training

1. **Single Update**: Use PUT endpoint for corrections
2. **Bulk Import**: Use POST bulk endpoint for large datasets
3. **Verification**: Always check map after updates
4. **Documentation**: Log all coordinate sources

---

## 📚 Related Documentation

- **API Reference**: `/docs` (Swagger UI)
- **Sync Results**: `SYNC_RESULTS.md`
- **Coordinate Sync Guide**: `docs/COORDINATES_SYNC.md`
- **Architecture**: `ARCHITECTURE.md`

---

## 🆘 Support

For assistance:
- Technical issues: Create issue in GitHub
- Data questions: Contact data@example.com
- Training: Contact training@example.com

---

**Next Steps**: Start collecting coordinates from field observers! 🚀
