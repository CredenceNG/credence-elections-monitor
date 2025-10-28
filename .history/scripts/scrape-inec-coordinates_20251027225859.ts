#!/usr/bin/env ts-node
/**
 * INEC Polling Unit Coordinate Scraper
 * 
 * Scrapes polling unit data including coordinates from https://cvr.inecnigeria.org/pu
 * 
 * Usage:
 *   npm run scrape:inec -- --state=BAUCHI --lga=GAMAWA
 *   npm run scrape:inec -- --pu-code=NG-BAUCHI-GAMAWA-GAMAWA-20060
 *   npm run scrape:inec -- --batch=gamawa-units.json
 */

import * as puppeteer from 'puppeteer';
import * as fs from 'fs';
import * as path from 'path';
import { createConnection } from 'typeorm';
import { PollingUnit } from '../src/entities/polling-unit.entity';

interface INECPollingUnit {
  code: string;
  name: string;
  state: string;
  lga: string;
  ward: string;
  registrationArea: string;
  latitude?: number;
  longitude?: number;
  address?: string;
  delimitationCode?: string;
  scraped_at: string;
  success: boolean;
  error?: string;
}

class INECScraper {
  private browser: puppeteer.Browser | null = null;
  private baseUrl = 'https://cvr.inecnigeria.org/pu';
  private results: INECPollingUnit[] = [];
  private failedCodes: string[] = [];

  async init() {
    console.log('🚀 Initializing browser...');
    this.browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    console.log('✅ Browser initialized');
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
      console.log('🔒 Browser closed');
    }
  }

  /**
   * Scrape a single polling unit by code
   */
  async scrapePollingUnit(puCode: string): Promise<INECPollingUnit> {
    if (!this.browser) {
      throw new Error('Browser not initialized. Call init() first.');
    }

    const page = await this.browser.newPage();
    
    try {
      console.log(`\n📍 Scraping: ${puCode}`);
      
      // Navigate to the polling unit page
      const url = `${this.baseUrl}?polling_unit_code=${encodeURIComponent(puCode)}`;
      await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });

      // Wait for content to load
      await page.waitForSelector('body', { timeout: 10000 });

      // Extract data from the page
      const data = await page.evaluate(() => {
        const getText = (selector: string): string | null => {
          const el = document.querySelector(selector);
          return el ? el.textContent?.trim() || null : null;
        };

        const getByLabel = (label: string): string | null => {
          const labels = Array.from(document.querySelectorAll('label, .label, strong, b'));
          const labelEl = labels.find(el => el.textContent?.toLowerCase().includes(label.toLowerCase()));
          if (labelEl) {
            let sibling = labelEl.nextSibling;
            if (!sibling && labelEl.parentElement) {
              sibling = labelEl.parentElement.nextSibling;
            }
            if (sibling && sibling.textContent) {
              return sibling.textContent.trim();
            }
            const parent = labelEl.parentElement;
            if (parent && parent.textContent) {
              const text = parent.textContent.replace(labelEl.textContent, '').trim();
              return text || null;
            }
          }
          return null;
        };

        // Try multiple methods to extract data
        return {
          name: getText('.pu-name') || getText('.polling-unit-name') || getByLabel('Polling Unit Name') || getByLabel('Name'),
          state: getText('.state') || getByLabel('State'),
          lga: getText('.lga') || getByLabel('LGA') || getByLabel('Local Government'),
          ward: getText('.ward') || getByLabel('Ward'),
          registrationArea: getText('.ra') || getByLabel('Registration Area') || getByLabel('RA'),
          latitude: getText('.latitude') || getByLabel('Latitude'),
          longitude: getText('.longitude') || getByLabel('Longitude'),
          address: getText('.address') || getByLabel('Address') || getByLabel('Location'),
          delimitationCode: getText('.delimitation') || getByLabel('Delimitation'),
          fullText: document.body.innerText, // Fallback: get all text for manual parsing
        };
      });

      // Parse coordinates
      let latitude: number | undefined;
      let longitude: number | undefined;

      if (data.latitude && data.longitude) {
        latitude = parseFloat(data.latitude);
        longitude = parseFloat(data.longitude);
      }

      // Check if we got valid data
      if (!data.name && !data.fullText.includes(puCode)) {
        throw new Error('Polling unit not found or page structure changed');
      }

      const result: INECPollingUnit = {
        code: puCode,
        name: data.name || 'Unknown',
        state: data.state || '',
        lga: data.lga || '',
        ward: data.ward || '',
        registrationArea: data.registrationArea || '',
        latitude: isFinite(latitude!) ? latitude : undefined,
        longitude: isFinite(longitude!) ? longitude : undefined,
        address: data.address || '',
        delimitationCode: data.delimitationCode || '',
        scraped_at: new Date().toISOString(),
        success: true,
      };

      console.log(`  ✅ Found: ${result.name}`);
      if (result.latitude && result.longitude) {
        console.log(`  📍 Coordinates: ${result.latitude}, ${result.longitude}`);
      } else {
        console.log(`  ⚠️  No coordinates found`);
      }

      this.results.push(result);
      return result;

    } catch (error) {
      console.error(`  ❌ Error: ${error.message}`);
      
      const failedResult: INECPollingUnit = {
        code: puCode,
        name: '',
        state: '',
        lga: '',
        ward: '',
        registrationArea: '',
        scraped_at: new Date().toISOString(),
        success: false,
        error: error.message,
      };

      this.results.push(failedResult);
      this.failedCodes.push(puCode);
      return failedResult;

    } finally {
      await page.close();
    }
  }

  /**
   * Scrape multiple polling units with rate limiting
   */
  async scrapeMultiple(puCodes: string[], delayMs = 2000): Promise<INECPollingUnit[]> {
    console.log(`\n🔄 Starting batch scrape of ${puCodes.length} polling units`);
    console.log(`⏱️  Delay between requests: ${delayMs}ms\n`);

    for (let i = 0; i < puCodes.length; i++) {
      const code = puCodes[i];
      console.log(`[${i + 1}/${puCodes.length}]`);
      
      await this.scrapePollingUnit(code);
      
      // Rate limiting - wait between requests
      if (i < puCodes.length - 1) {
        await this.sleep(delayMs);
      }
    }

    return this.results;
  }

  /**
   * Save results to JSON file
   */
  saveResults(filename: string) {
    const filepath = path.join(process.cwd(), 'data', filename);
    const dir = path.dirname(filepath);
    
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(filepath, JSON.stringify({
      scraped_at: new Date().toISOString(),
      total_count: this.results.length,
      success_count: this.results.filter(r => r.success).length,
      failed_count: this.failedCodes.length,
      with_coordinates: this.results.filter(r => r.latitude && r.longitude).length,
      results: this.results,
      failed_codes: this.failedCodes,
    }, null, 2));

    console.log(`\n💾 Results saved to: ${filepath}`);
  }

  /**
   * Update database with scraped coordinates
   */
  async updateDatabase() {
    console.log('\n🔄 Connecting to database...');
    
    const connection = await createConnection({
      type: 'postgres',
      url: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/elex',
      entities: [PollingUnit],
      synchronize: false,
    });

    console.log('✅ Connected to database');

    const repo = connection.getRepository(PollingUnit);
    let updated = 0;
    let notFound = 0;

    for (const result of this.results) {
      if (!result.success || !result.latitude || !result.longitude) {
        continue;
      }

      try {
        const pu = await repo.findOne({ where: { code: result.code } });
        
        if (!pu) {
          console.log(`  ⚠️  Polling unit not found in DB: ${result.code}`);
          notFound++;
          continue;
        }

        // Update coordinates
        const geom = `SRID=4326;POINT(${result.longitude} ${result.latitude})`;
        await repo.query(
          `UPDATE polling_units SET geom = ST_GeogFromText($1) WHERE code = $2`,
          [geom, result.code]
        );

        console.log(`  ✅ Updated: ${result.code} -> (${result.latitude}, ${result.longitude})`);
        updated++;

      } catch (error) {
        console.error(`  ❌ Error updating ${result.code}: ${error.message}`);
      }
    }

    await connection.close();

    console.log(`\n📊 Database Update Summary:`);
    console.log(`   Updated: ${updated}`);
    console.log(`   Not found: ${notFound}`);
    console.log(`   Total processed: ${this.results.length}`);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// CLI Interface
async function main() {
  const args = process.argv.slice(2);
  const params: { [key: string]: string } = {};
  
  args.forEach(arg => {
    const [key, value] = arg.split('=');
    params[key.replace('--', '')] = value;
  });

  const scraper = new INECScraper();
  
  try {
    await scraper.init();

    // Mode 1: Scrape a single polling unit
    if (params['pu-code']) {
      await scraper.scrapePollingUnit(params['pu-code']);
    }
    
    // Mode 2: Scrape from a batch file (JSON array of codes)
    else if (params['batch']) {
      const batchFile = path.join(process.cwd(), params['batch']);
      const codes = JSON.parse(fs.readFileSync(batchFile, 'utf-8'));
      await scraper.scrapeMultiple(codes, parseInt(params['delay'] || '2000'));
    }
    
    // Mode 3: Scrape from database query (units without coordinates)
    else if (params['state'] || params['lga']) {
      console.log('🔍 Fetching polling units from database...');
      
      // Connect to get polling unit codes
      const connection = await createConnection({
        type: 'postgres',
        url: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/elex',
        entities: [PollingUnit],
        synchronize: false,
      });

      let query = connection.getRepository(PollingUnit).createQueryBuilder('pu')
        .select('pu.code')
        .leftJoin('pu.lga', 'l')
        .leftJoin('l.state', 's')
        .where('pu.geom IS NULL'); // Only units without coordinates

      if (params['state']) {
        query = query.andWhere('s.name = :state', { state: params['state'] });
      }

      if (params['lga']) {
        query = query.andWhere('l.name = :lga', { lga: params['lga'] });
      }

      const limit = parseInt(params['limit'] || '50');
      query = query.limit(limit);

      const units = await query.getMany();
      await connection.close();

      console.log(`📋 Found ${units.length} polling units without coordinates`);

      if (units.length === 0) {
        console.log('✅ All polling units already have coordinates!');
        return;
      }

      const codes = units.map(u => u.code);
      await scraper.scrapeMultiple(codes, parseInt(params['delay'] || '2000'));
    }
    
    else {
      console.log(`
INEC Polling Unit Coordinate Scraper

Usage:
  npm run scrape:inec -- --pu-code=NG-BAUCHI-GAMAWA-GAMAWA-20060
  npm run scrape:inec -- --state=BAUCHI --lga=GAMAWA --limit=10
  npm run scrape:inec -- --batch=codes.json --delay=3000
  npm run scrape:inec -- --state=KOGI --update-db

Options:
  --pu-code      Single polling unit code to scrape
  --state        State name to filter
  --lga          LGA name to filter
  --batch        JSON file with array of codes
  --limit        Maximum units to scrape (default: 50)
  --delay        Delay between requests in ms (default: 2000)
  --update-db    Update database with scraped coordinates
  --output       Output filename (default: inec-scraped-TIMESTAMP.json)
      `);
      process.exit(1);
    }

    // Save results
    const outputFile = params['output'] || `inec-scraped-${Date.now()}.json`;
    scraper.saveResults(outputFile);

    // Optionally update database
    if (params['update-db'] === 'true' || params['update-db'] === '') {
      await scraper.updateDatabase();
    }

    console.log('\n✅ Scraping complete!');

  } catch (error) {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  } finally {
    await scraper.close();
  }
}

// Run if called directly
if (require.main === module) {
  main().catch(console.error);
}

export { INECScraper };
