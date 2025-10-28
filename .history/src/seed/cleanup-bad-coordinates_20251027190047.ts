import { AppDataSource } from '../data-source';

/**
 * Nigeria's approximate geographical boundaries:
 * Latitude: 4°N to 14°N
 * Longitude: 2.5°E to 15°E
 * 
 * This script removes coordinates that fall outside these boundaries.
 */

const NIGERIA_BOUNDS = {
  minLat: 4.0,
  maxLat: 14.0,
  minLon: 2.5,
  maxLon: 15.0
};

async function cleanupBadCoordinates() {
  try {
    console.log('🚀 Starting bad coordinates cleanup...\n');
    
    await AppDataSource.initialize();
    console.log('✅ Database connected\n');
    
    // Check current statistics
    const beforeStats = await AppDataSource.query(`
      SELECT 
        COUNT(*) as total_units,
        COUNT(*) FILTER (WHERE geom IS NOT NULL) as with_coords,
        COUNT(*) FILTER (WHERE geom IS NOT NULL AND (
          latitude < $1 OR latitude > $2 OR longitude < $3 OR longitude > $4
        )) as bad_coords
      FROM polling_units
    `, [NIGERIA_BOUNDS.minLat, NIGERIA_BOUNDS.maxLat, NIGERIA_BOUNDS.minLon, NIGERIA_BOUNDS.maxLon]);
    
    console.log('📊 BEFORE CLEANUP:');
    console.log('==================');
    console.log(`Total Units:          ${beforeStats[0].total_units}`);
    console.log(`With Coordinates:     ${beforeStats[0].with_coords}`);
    console.log(`Bad Coordinates:      ${beforeStats[0].bad_coords}`);
    console.log(`Valid Coordinates:    ${beforeStats[0].with_coords - beforeStats[0].bad_coords}`);
    console.log('');
    
    if (beforeStats[0].bad_coords === '0') {
      console.log('✅ No bad coordinates found. Nothing to clean up.');
      await AppDataSource.destroy();
      return;
    }
    
    // Show some examples of bad coordinates
    const badExamples = await AppDataSource.query(`
      SELECT id, code, name, latitude, longitude, state_id
      FROM polling_units 
      WHERE geom IS NOT NULL 
        AND (latitude < $1 OR latitude > $2 OR longitude < $3 OR longitude > $4)
      LIMIT 5
    `, [NIGERIA_BOUNDS.minLat, NIGERIA_BOUNDS.maxLat, NIGERIA_BOUNDS.minLon, NIGERIA_BOUNDS.maxLon]);
    
    console.log('❌ EXAMPLES OF BAD COORDINATES:');
    console.log('================================');
    badExamples.forEach((unit: any) => {
      console.log(`ID: ${unit.id}`);
      console.log(`Code: ${unit.code}`);
      console.log(`Name: ${unit.name}`);
      console.log(`Location: ${unit.latitude}, ${unit.longitude}`);
      console.log(`State ID: ${unit.state_id}`);
      console.log('---');
    });
    console.log('');
    
    // Perform cleanup
    console.log('🔧 Removing bad coordinates...');
    
    const result = await AppDataSource.query(`
      UPDATE polling_units 
      SET 
        geom = NULL,
        latitude = NULL,
        longitude = NULL,
        google_place_id = NULL,
        formatted_address = NULL,
        google_map_url = NULL,
        viewport = NULL
      WHERE geom IS NOT NULL 
        AND (latitude < $1 OR latitude > $2 OR longitude < $3 OR longitude > $4)
    `, [NIGERIA_BOUNDS.minLat, NIGERIA_BOUNDS.maxLat, NIGERIA_BOUNDS.minLon, NIGERIA_BOUNDS.maxLon]);
    
    console.log(`✅ Cleaned up ${beforeStats[0].bad_coords} polling units\n`);
    
    // Check after statistics
    const afterStats = await AppDataSource.query(`
      SELECT 
        COUNT(*) as total_units,
        COUNT(*) FILTER (WHERE geom IS NOT NULL) as with_coords,
        COUNT(*) FILTER (WHERE geom IS NOT NULL AND (
          latitude < $1 OR latitude > $2 OR longitude < $3 OR longitude > $4
        )) as bad_coords
      FROM polling_units
    `, [NIGERIA_BOUNDS.minLat, NIGERIA_BOUNDS.maxLat, NIGERIA_BOUNDS.minLon, NIGERIA_BOUNDS.maxLon]);
    
    console.log('📊 AFTER CLEANUP:');
    console.log('=================');
    console.log(`Total Units:          ${afterStats[0].total_units}`);
    console.log(`With Coordinates:     ${afterStats[0].with_coords}`);
    console.log(`Bad Coordinates:      ${afterStats[0].bad_coords}`);
    console.log(`Valid Coordinates:    ${afterStats[0].with_coords}`);
    console.log('');
    
    // Show geographical distribution
    const distribution = await AppDataSource.query(`
      SELECT 
        MIN(latitude) as min_lat,
        MAX(latitude) as max_lat,
        MIN(longitude) as min_lon,
        MAX(longitude) as max_lon
      FROM polling_units 
      WHERE geom IS NOT NULL
    `);
    
    console.log('🗺️  GEOGRAPHICAL DISTRIBUTION:');
    console.log('==============================');
    console.log(`Latitude Range:  ${distribution[0].min_lat} to ${distribution[0].max_lat}`);
    console.log(`Longitude Range: ${distribution[0].min_lon} to ${distribution[0].max_lon}`);
    console.log('');
    
    // Show coverage by state
    const coverageByState = await AppDataSource.query(`
      SELECT 
        s.name as state_name,
        COUNT(pu.id) as total_units,
        COUNT(pu.geom) as with_coords,
        ROUND(100.0 * COUNT(pu.geom) / COUNT(pu.id), 1) as coverage_pct
      FROM states s
      LEFT JOIN polling_units pu ON s.id = pu.state_id
      GROUP BY s.name
      ORDER BY coverage_pct DESC
      LIMIT 10
    `);
    
    console.log('📍 TOP 10 STATES BY COORDINATE COVERAGE:');
    console.log('=========================================');
    coverageByState.forEach((row: any, index: number) => {
      console.log(`${index + 1}. ${row.state_name.padEnd(25)} ${row.with_coords}/${row.total_units} (${row.coverage_pct}%)`);
    });
    console.log('');
    
    console.log('✨ Cleanup complete!');
    
    await AppDataSource.destroy();
    
  } catch (error) {
    console.error('❌ Error during cleanup:', error);
    process.exit(1);
  }
}

cleanupBadCoordinates();
