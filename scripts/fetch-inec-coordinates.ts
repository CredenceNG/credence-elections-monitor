#!/usr/bin/env ts-node
/**
 * INEC Coordinate Fetcher
 * 
 * Fetches coordinates for polling units that were harvested but don't have coordinates yet.
 * This script navigates to each PU's detail page and extracts lat/lon from the INEC portal.
 * 
 * Usage:
 *   npm run fetch:coords -- --state=BAUCHI --lga=GAMAWA --limit=10
 *   npm run fetch:coords -- --all
 */

import * as puppeteer from 'puppeteer';
import { createConnection, Repository } from 'typeorm';
import { InecPollingUnit } from '../src/entities/inec-polling-unit.entity';

interface FetchStats {
  total_pus: number;
  pus_processed: number;
  coords_found: number;
  coords_failed: number;
  started_at: string;
  completed_at?: string;
}

class CoordinateFetcher {
  private browser: puppeteer.Browser | null = null;
  private page: puppeteer.Page | null = null;
  private connection: any = null;
  private repo: Repository<InecPollingUnit> | null = null;
  private baseUrl = 'https://cvr.inecnigeria.org/pu';
  private stats: FetchStats = {
    total_pus: 0,
    pus_processed: 0,
    coords_found: 0,
    coords_failed: 0,
    started_at: new Date().toISOString(),
  };

  async init() {
    console.log('🚀 Initializing Coordinate Fetcher...');
    
    // Initialize browser
    this.browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
      protocolTimeout: 120000,
    });
    
    this.page = await this.browser.newPage();
    await this.page.setViewport({ width: 1280, height: 800 });
    await this.page.setDefaultTimeout(60000);
    
    // Initialize database connection
    this.connection = await createConnection({
      type: 'postgres',
      url: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/elex',
      entities: [InecPollingUnit],
      synchronize: false,
    });
    
    this.repo = this.connection.getRepository(InecPollingUnit);
    
    console.log('✅ Browser and database initialized');
  }

  async close() {
    if (this.page) await this.page.close();
    if (this.browser) await this.browser.close();
    if (this.connection) await this.connection.close();
    
    this.stats.completed_at = new Date().toISOString();
    console.log('\n📊 Final Statistics:');
    console.log(JSON.stringify(this.stats, null, 2));
  }

  /**
   * Load the INEC form page
   */
  async loadForm() {
    if (!this.page) throw new Error('Page not initialized');
    
    console.log('📄 Loading INEC form...');
    await this.page.goto(this.baseUrl, { waitUntil: 'networkidle0' });
    await this.sleep(2000);
  }

  /**
   * Fetch coordinates for a single polling unit
   */
  async fetchCoordinates(pu: InecPollingUnit, currentState?: string, currentLga?: string): Promise<boolean> {
    if (!this.page) throw new Error('Page not initialized');
    
    try {
      // Only reload form if we're switching state or LGA
      const needsReload = currentState !== pu.stateCode || currentLga !== pu.lgaCode;
      
      if (needsReload) {
        await this.loadForm();
        
        // Select state
        await this.page.select('select#SearchStateId', pu.stateCode);
        await this.sleep(1500);
        
        // Select LGA
        await this.page.select('select#SearchLocalGovernmentId', pu.lgaCode || '');
        await this.sleep(1500);
      }
      
      // Select Registration Area
      const raOptions = await this.page.evaluate(() => {
        const select = document.querySelector('select#SearchRegistrationAreaId') as HTMLSelectElement;
        return Array.from(select.options)
          .map(opt => ({ value: opt.value, text: opt.textContent?.trim() || '' }))
          .filter(o => o.value !== '');
      });
      
      // Find matching RA (match by text since we don't have the code)
      const matchingRA = raOptions.find(ra => 
        pu.registrationArea.includes(ra.text) || ra.text.includes(pu.registrationArea)
      );
      
      if (!matchingRA) {
        console.log(`   ⚠️  ${pu.puName} → RA not found`);
        return false;
      }
      
      await this.page.select('select#SearchRegistrationAreaId', matchingRA.value);
      await this.sleep(1500);
      
      // Get PU options to find exact match
      const puOptions = await this.page.evaluate(() => {
        const select = document.querySelector('select#SearchPollingUnitId') as HTMLSelectElement;
        return Array.from(select.options)
          .map(opt => ({ value: opt.value, text: opt.textContent?.trim() || '' }))
          .filter(o => o.value !== '' && o.value !== '--SELECT--');
      });
      
      // Find matching PU by code
      const matchingPU = puOptions.find(opt => opt.value === pu.inecCode);
      
      if (!matchingPU) {
        console.log(`   ⚠️  ${pu.puName} → PU code not found in dropdown`);
        return false;
      }
      
      // Select Polling Unit
      await this.page.select('select#SearchPollingUnitId', matchingPU.value);
      await this.sleep(1500);
      
      // Click "GET DIRECTIONS" button and wait for navigation
      await Promise.all([
        this.page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 30000 }),
        this.page.click('input[type="submit"][value="GET DIRECTIONS"]'),
      ]);
      
      await this.sleep(2000);
      
      // Extract coordinates from the result page
      const data = await this.page.evaluate(() => {
        const bodyText = document.body.innerText;
        
        // Try multiple patterns to extract coordinates
        const latMatch = bodyText.match(/latitude[:\s]+(-?\d+\.?\d*)/i) ||
                        bodyText.match(/lat[:\s]+(-?\d+\.?\d*)/i);
        const lonMatch = bodyText.match(/longitude[:\s]+(-?\d+\.?\d*)/i) ||
                        bodyText.match(/lon[g]?[:\s]+(-?\d+\.?\d*)/i);
        
        // Try to extract from Google Maps embed
        const mapIframe = document.querySelector('iframe[src*="google.com/maps"]');
        let mapLat, mapLon;
        if (mapIframe) {
          const src = mapIframe.getAttribute('src');
          const coordMatch = src?.match(/q=(-?\d+\.?\d*),(-?\d+\.?\d*)/);
          if (coordMatch) {
            mapLat = coordMatch[1];
            mapLon = coordMatch[2];
          }
        }
        
        // Try to extract from script tags with coordinates
        const scripts = Array.from(document.querySelectorAll('script'));
        let scriptLat, scriptLon;
        for (const script of scripts) {
          const content = script.textContent || '';
          const latMatch = content.match(/latitude[:\s]*['"]*(-?\d+\.?\d*)/i);
          const lonMatch = content.match(/longitude[:\s]*['"]*(-?\d+\.?\d*)/i);
          if (latMatch) scriptLat = latMatch[1];
          if (lonMatch) scriptLon = lonMatch[1];
        }
        
        return {
          latitude: latMatch?.[1] || mapLat || scriptLat,
          longitude: lonMatch?.[1] || mapLon || scriptLon,
        };
      });
      
      if (data.latitude && data.longitude) {
        // Update the database
        const lat = parseFloat(data.latitude);
        const lon = parseFloat(data.longitude);
        
        if (isFinite(lat) && isFinite(lon)) {
          await this.repo!.update(pu.id, {
            latitude: lat,
            longitude: lon,
            verified: true,
          });
          
          this.stats.coords_found++;
          console.log(`   ✅ ${pu.puName} → (${lat}, ${lon})`);
          return true;
        }
      }
      
      console.log(`   ⚠️  ${pu.puName} → No coordinates found`);
      this.stats.coords_failed++;
      return false;
      
    } catch (error) {
      console.error(`   ❌ ${pu.puName} → ${error.message}`);
      this.stats.coords_failed++;
      return false;
    }
  }

  /**
   * Fetch coordinates for all PUs without coordinates
   */
  async fetchAll(options: {
    stateFilter?: string;
    lgaFilter?: string;
    limit?: number;
  } = {}) {
    try {
      // Build query - order by state, lga, registration_area for efficiency
      const query = this.repo!.createQueryBuilder('pu')
        .where('pu.latitude IS NULL')
        .andWhere('pu.inecCode != :placeholder', { placeholder: '--SELECT--' })
        .orderBy('pu.stateCode', 'ASC')
        .addOrderBy('pu.lgaCode', 'ASC')
        .addOrderBy('pu.registrationArea', 'ASC');
      
      if (options.stateFilter) {
        query.andWhere('pu.state LIKE :state', { state: `%${options.stateFilter}%` });
      }
      
      if (options.lgaFilter) {
        query.andWhere('pu.lga LIKE :lga', { lga: `%${options.lgaFilter}%` });
      }
      
      if (options.limit) {
        query.limit(options.limit);
      }
      
      const pus = await query.getMany();
      this.stats.total_pus = pus.length;
      
      console.log(`\n📍 Found ${pus.length} polling units without coordinates\n`);
      
      let currentState: string | undefined;
      let currentLga: string | undefined;
      
      for (const pu of pus) {
        await this.fetchCoordinates(pu, currentState, currentLga);
        
        currentState = pu.stateCode;
        currentLga = pu.lgaCode || undefined;
        
        this.stats.pus_processed++;
        
        // Progress indicator
        if (this.stats.pus_processed % 10 === 0) {
          const percentage = ((this.stats.pus_processed / this.stats.total_pus) * 100).toFixed(1);
          console.log(`\n📊 Progress: ${this.stats.pus_processed}/${this.stats.total_pus} (${percentage}%) - ${this.stats.coords_found} coordinates found\n`);
        }
        
        // Small delay between requests
        await this.sleep(300);
      }
      
      console.log('\n✅ Coordinate fetching complete!');
      
    } catch (error) {
      console.error('❌ Fatal error:', error);
      throw error;
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Main execution
async function main() {
  const args = process.argv.slice(2);
  const options: any = {};
  
  // Parse command line arguments
  for (const arg of args) {
    if (arg.startsWith('--state=')) {
      options.stateFilter = arg.split('=')[1];
    } else if (arg.startsWith('--lga=')) {
      options.lgaFilter = arg.split('=')[1];
    } else if (arg.startsWith('--limit=')) {
      options.limit = parseInt(arg.split('=')[1]);
    } else if (arg === '--all') {
      // No filters
    }
  }
  
  const fetcher = new CoordinateFetcher();
  
  try {
    await fetcher.init();
    await fetcher.fetchAll(options);
  } catch (error) {
    console.error('❌ Fatal error:', error);
  } finally {
    await fetcher.close();
  }
}

main();
