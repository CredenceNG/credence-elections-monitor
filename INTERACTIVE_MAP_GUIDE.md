# 🗺️ Interactive Nigeria Polling Units Map

## Overview

The interactive map provides hierarchical navigation of Nigeria's 142,043 polling units across 37 states, 774 LGAs, and 8,458 wards.

## Access

Open the map at: **http://localhost:3000/map-nigeria.html**

## Features

### 📍 Hierarchical Navigation

Navigate through four levels:
1. **Country Level** - View all of Nigeria
2. **State Level** - Select any of the 37 states
3. **LGA Level** - Select Local Government Areas within a state
4. **Ward Level** - Select wards within an LGA

### 🎯 How to Use

#### Method 1: Using Dropdowns
1. Select a **State** from the dropdown
2. Once loaded, select an **LGA**
3. Once loaded, select a **Ward** (optional)
4. Click **"📍 Load Polling Units"** to display polling units on the map

#### Method 2: Using Breadcrumb
- Click any level in the breadcrumb (top-left) to navigate back
- Example: `🇳🇬 Nigeria › KOGI › LOKOJA › ADANKOLO WARD`

### 🔄 Controls

**📍 Load Polling Units** - Loads and displays polling units for current selection
**🔄 Reset View** - Returns to country view and clears all selections

### 📊 Statistics Panel

Displays real-time stats for the current selection:
- **Polling Units** - Total count
- **With Coordinates** - Units that have GPS coordinates
- **Coverage** - Percentage with coordinates

### 🗺️ Map Features

#### Clustering
- Polling units are clustered for better performance
- Clusters show the count of units
- Click a cluster to zoom in and expand
- Green clusters: 2-50 units
- Yellow clusters: 51-200 units
- Orange clusters: 200+ units

#### Individual Markers
- **Orange circles** represent individual polling units
- Click any marker to see detailed information:
  - Full name
  - Code (e.g., NG-KOGI-LOKOJA-ADANKOLO-1)
  - Delimitation code (e.g., 22/07/01/001)
  - Ward, LGA, and State codes
  - Full address (if available)

#### Auto-Zoom
- Map automatically zooms to show all loaded polling units
- Zoom level adjusts based on selection:
  - Ward level: Zoom 15 (street level)
  - LGA level: Zoom 12 (district level)
  - State level: Zoom 10 (regional level)

## Examples

### Example 1: View All Kogi State Polling Units
1. Select **State**: KOGI
2. Click **"📍 Load Polling Units"**
3. Result: 2,730 polling units displayed (2,236 with coordinates)

### Example 2: Zoom into Lokoja LGA
1. Select **State**: KOGI
2. Select **LGA**: LOKOJA
3. Click **"📍 Load Polling Units"**
4. Result: Detailed view of Lokoja polling units

### Example 3: Focus on a Specific Ward
1. Select **State**: KOGI
2. Select **LGA**: LOKOJA
3. Select **Ward**: ADANKOLO
4. Click **"📍 Load Polling Units"**
5. Result: Street-level view of ward polling units

### Example 4: Navigate Lagos State
1. Select **State**: LAGOS
2. Click **"📍 Load Polling Units"**
3. Result: 5,698 polling units (5,175 with coordinates = 90.8% coverage)

## Coverage Statistics

### National Overview
- **Total Polling Units**: 142,043
- **With Coordinates**: 96,252
- **Coverage**: 67.76%

### Top States by Coverage
1. **Lagos**: 90.8% (5,175/5,698)
2. **Anambra**: 90.8% (5,065/5,579)
3. **Kano**: 86.9% (9,737/11,200)
4. **Kogi**: 81.9% (2,236/2,730)

### States Needing Coordinate Updates
- **Plateau**: 0% (0/4,831) - No coordinates available
- Some rural areas have lower coverage

## Technical Details

### Performance
- Uses **Leaflet.js** for mapping
- **MarkerCluster** plugin for efficient rendering
- Can handle thousands of markers smoothly
- Responsive design works on desktop and mobile

### Data Source
- Official INEC (Independent National Electoral Commission) data
- Hierarchical structure: State → LGA → Ward → Polling Unit
- Each polling unit includes:
  - INEC ID and code
  - Delimitation code
  - GPS coordinates (when available)
  - Administrative hierarchy
  - Google Maps data (some units)

### API Endpoints Used
```
GET /reference/states          - List all states
GET /reference/lgas?state_id=  - List LGAs in a state
GET /reference/wards?lga_id=   - List wards in an LGA
GET /maps/geojson/pus?[filters] - Get polling units GeoJSON
```

## Tips

1. **Start Broad, Then Narrow**: Begin at state level, then drill down
2. **Use Clustering**: Don't zoom in too early - let clusters help navigate
3. **Check Statistics**: Monitor coverage percentages for data quality
4. **Breadcrumb Navigation**: Quick way to go back up hierarchy
5. **Mobile Friendly**: Works on tablets and phones for field use

## Future Enhancements

Potential additions:
- Search by polling unit name/code
- Filter by coordinate availability
- Export visible units to CSV/GeoJSON
- Draw custom boundaries
- Integration with election results
- Real-time incident overlays
- Observer check-in locations

## Troubleshooting

**Map doesn't load?**
- Ensure server is running: `npm run start:dev`
- Check console for errors (F12 in browser)

**No polling units showing?**
- Verify you clicked "📍 Load Polling Units"
- Check if selected area has coordinates
- Look at statistics panel for data availability

**Markers not clustered?**
- Zoom out to see clustering effect
- Clusters appear when many markers are close

**Slow performance?**
- Reduce selection scope (use ward instead of state)
- Close other browser tabs
- Clear browser cache

## Support

For issues or questions:
- Check server logs: `npm run start:dev`
- Verify database has data: `docker exec credence-election-monitor-db-1 psql -U postgres -d elex -c "SELECT COUNT(*) FROM polling_units;"`
- Review API responses in browser Network tab (F12)
