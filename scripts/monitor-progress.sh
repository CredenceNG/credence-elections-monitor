#!/bin/bash
# INEC Scraping Progress Monitor
# Shows real-time progress with ETA

while true; do
  clear
  echo "╔════════════════════════════════════════════════════════════════╗"
  echo "║          INEC POLLING UNITS SCRAPING PROGRESS                  ║"
  echo "╚════════════════════════════════════════════════════════════════╝"
  echo ""
  
  # Get current timestamp
  echo "⏰ Current Time: $(date '+%Y-%m-%d %H:%M:%S')"
  echo ""
  
  # Overall Progress
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "📊 OVERALL PROGRESS"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  
  docker-compose exec -T db psql -U postgres elex -c "
    SELECT 
      COUNT(*) as total_pus,
      COUNT(*) FILTER (WHERE latitude IS NOT NULL) as with_coords,
      COUNT(*) FILTER (WHERE latitude IS NULL AND inec_code != '--SELECT--') as pending,
      ROUND(100.0 * COUNT(*) FILTER (WHERE latitude IS NOT NULL) / NULLIF(COUNT(*), 0), 2) as percent_complete
    FROM inec_polling_units
    WHERE inec_code != '--SELECT--';" 2>/dev/null | grep -v "^(" | grep -v "^-"
  
  echo ""
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "⚡ PERFORMANCE METRICS"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  
  docker-compose exec -T db psql -U postgres elex -c "
    WITH hourly_rate AS (
      SELECT COUNT(*) FILTER (WHERE scraped_at > NOW() - INTERVAL '1 hour' AND latitude IS NOT NULL) as last_hour
      FROM inec_polling_units
    ),
    daily_rate AS (
      SELECT COUNT(*) FILTER (WHERE scraped_at > NOW() - INTERVAL '24 hours' AND latitude IS NOT NULL) as last_day
      FROM inec_polling_units
    ),
    remaining AS (
      SELECT COUNT(*) as pending
      FROM inec_polling_units
      WHERE latitude IS NULL AND inec_code != '--SELECT--'
    )
    SELECT 
      h.last_hour as coords_last_hour,
      d.last_day as coords_last_24hrs,
      r.pending as remaining_pus,
      CASE 
        WHEN h.last_hour > 0 THEN ROUND(r.pending::numeric / h.last_hour, 1)
        ELSE NULL
      END as hours_to_completion
    FROM hourly_rate h, daily_rate d, remaining r;" 2>/dev/null | grep -v "^(" | grep -v "^-"
  
  echo ""
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "🗺️  PROGRESS BY STATE (Top 10)"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  
  docker-compose exec -T db psql -U postgres elex -c "
    SELECT 
      SUBSTRING(state, 6, 20) as state_name,
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE latitude IS NOT NULL) as complete,
      ROUND(100.0 * COUNT(*) FILTER (WHERE latitude IS NOT NULL) / COUNT(*), 1) as pct
    FROM inec_polling_units
    WHERE inec_code != '--SELECT--'
    GROUP BY state
    ORDER BY complete DESC
    LIMIT 10;" 2>/dev/null | grep -v "^(" | grep -v "^-"
  
  echo ""
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "📈 RECENT ACTIVITY (Last 10 coordinates)"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  
  docker-compose exec -T db psql -U postgres elex -c "
    SELECT 
      SUBSTRING(pu_name, 1, 40) as polling_unit,
      SUBSTRING(state, 6, 15) as state,
      latitude,
      longitude,
      TO_CHAR(scraped_at, 'HH24:MI:SS') as time
    FROM inec_polling_units
    WHERE latitude IS NOT NULL
    ORDER BY scraped_at DESC
    LIMIT 10;" 2>/dev/null | grep -v "^(" | grep -v "^-"
  
  echo ""
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo ""
  echo "🔄 Refreshing in 30 seconds... (Press Ctrl+C to exit)"
  echo ""
  
  sleep 30
done
