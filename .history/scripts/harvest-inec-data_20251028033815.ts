#!/usr/bin/env ts-node
/**
 * INEC Data Harvester - Systematic Collection
 * 
 * This script navigates the INEC form systematically to harvest ALL polling unit data
 * by going through each State → LGA → Registration Area → Polling Unit
 * 
 * Usage:
 *   npm run harvest:inec -- --state=BAUCHI --limit=10
 *   npm run harvest:inec -- --state=BAUCHI --lga=GAMAWA
 *   npm run harvest:inec -- --all
 */

import * as puppeteer from 'puppeteer';
import * as fs from 'fs';
import * as path from 'path';
import { createConnection } from 'typeorm';
import { InecPollingUnit } from '../src/entities/inec-polling-unit.entity';

interface DropdownOption {
  value: string;
  text: string;
}

interface HarvestStats {
  states_processed: number;
  lgas_processed: number;
  ras_processed: number;
  pus_scraped: number;
  pus_with_coords: number;
  pus_failed: number;
  started_at: string;
  completed_at?: string;
}

class INECHarvester {
  private browser: puppeteer.Browser | null = null;
  private page: puppeteer.Page | null = null;
  private baseUrl = 'https://cvr.inecnigeria.org/pu';
  private stats: HarvestStats = {
    states_processed: 0,
    lgas_processed: 0,
    ras_processed: 0,
    pus_scraped: 0,
    pus_with_coords: 0,
    pus_failed: 0,
    started_at: new Date().toISOString(),
  };
  private connection: any = null;
  private results: any[] = [];

  async init() {
    console.log('🚀 Initializing INEC Harvester...');
    
    // Initialize browser
    this.browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
      protocolTimeout: 120000, // 2 minutes timeout
    });
    
    this.page = await this.browser.newPage();
    await this.page.setViewport({ width: 1280, height: 800 });
    await this.page.setDefaultTimeout(60000); // 60 second timeout for page operations
    
    // Initialize database connection
    this.connection = await createConnection({
      type: 'postgres',
      url: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/elex',
      entities: [InecPollingUnit],
      synchronize: false,
    });
    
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
    await this.page.goto(this.baseUrl, { waitUntil: 'networkidle2', timeout: 30000 });
    await this.sleep(1000);
  }

  /**
   * Get all states from the dropdown
   */
  async getStates(): Promise<DropdownOption[]> {
    if (!this.page) throw new Error('Page not initialized');
    
    const states = await this.page.$$eval('select#SearchStateId option', options => {
      return options
        .map(opt => ({
          value: opt.getAttribute('value') || '',
          text: opt.textContent?.trim() || '',
        }))
        .filter(o => o.value !== ''); // Skip "SELECT STATE" placeholder
    });
    
    console.log(`📋 Found ${states.length} states`);
    return states;
  }

  /**
   * Select a state and get its LGAs
   */
  async selectStateAndGetLGAs(stateValue: string, stateName: string): Promise<DropdownOption[]> {
    if (!this.page) throw new Error('Page not initialized');
    
    console.log(`\n🏛️  STATE: ${stateName}`);
    await this.page.select('select#SearchStateId', stateValue);
    await this.sleep(2000); // Wait for LGAs to load
    
    const lgas = await this.page.$$eval('select#SearchLocalGovernmentId option', options => {
      return options
        .map(opt => ({
          value: opt.getAttribute('value') || '',
          text: opt.textContent?.trim() || '',
        }))
        .filter(o => o.value !== '');
    });
    
    console.log(`   📋 Found ${lgas.length} LGAs`);
    return lgas;
  }

  /**
   * Select an LGA and get its Registration Areas
   */
  async selectLGAAndGetRAs(lgaValue: string, lgaName: string): Promise<DropdownOption[]> {
    if (!this.page) throw new Error('Page not initialized');
    
    console.log(`   🏘️  LGA: ${lgaName}`);
    await this.page.select('select#SearchLocalGovernmentId', lgaValue);
    await this.sleep(2000); // Wait for RAs to load
    
    const ras = await this.page.$$eval('select#SearchRegistrationAreaId option', options => {
      return options
        .map(opt => ({
          value: opt.getAttribute('value') || '',
          text: opt.textContent?.trim() || '',
        }))
        .filter(o => o.value !== '');
    });
    
    console.log(`      📋 Found ${ras.length} Registration Areas`);
    return ras;
  }

  /**
   * Select an RA and get its Polling Units
   */
  async selectRAAndGetPUs(raValue: string, raName: string): Promise<DropdownOption[]> {
    if (!this.page) throw new Error('Page not initialized');
    
    console.log(`      📍 RA: ${raName}`);
    await this.page.select('select#SearchRegistrationAreaId', raValue);
    await this.sleep(2000); // Wait for PUs to load
    
    const pus = await this.page.$$eval('select#SearchPollingUnitId option', options => {
      return options
        .map(opt => ({
          value: opt.getAttribute('value') || '',
          text: opt.textContent?.trim() || '',
        }))
        .filter(o => o.value !== '');
    });
    
    console.log(`         📋 Found ${pus.length} Polling Units`);
    return pus;
  }

  /**
   * Select a PU and extract its data (fast version - just save metadata)
   */
  async scrapePU(
    puValue: string, 
    puName: string, 
    context: { state: string; stateCode: string; lga: string; lgaCode: string; ra: string }
  ): Promise<void> {
    if (!this.page) throw new Error('Page not initialized');
    
    try {
      // Save to database without coordinates for now (fast collection)
      const repo = this.connection.getRepository(InecPollingUnit);
      
      // Check if already exists
      const existing = await repo.findOne({ where: { inecCode: puValue } });
      if (existing) {
        console.log(`         ⏭️  ${puName} → Already exists`);
        this.stats.pus_scraped++;
        return;
      }
      
      const pu = repo.create({
        inecCode: puValue,
        puName: puName,
        state: context.state,
        stateCode: context.stateCode,
        lga: context.lga,
        lgaCode: context.lgaCode || null,
        registrationArea: context.ra,
        ward: null,
        latitude: null,
        longitude: null,
        scrapedAt: new Date(),
        dataSource: 'INEC_CVR',
        verified: false,
      });
      
      await repo.save(pu);
      
      this.stats.pus_scraped++;
      console.log(`         ✅ ${puName} → Saved (coordinates pending)`);
      
      this.results.push(pu);
      
    } catch (error) {
      console.error(`         ❌ Error scraping ${puName}: ${error.message}`);
      this.stats.pus_failed++;
    }
  }

  /**
   * Harvest all data systematically
   */
  async harvest(options: { 
    stateFilter?: string; 
    lgaFilter?: string; 
    limit?: number;
  } = {}) {
    try {
      await this.loadForm();
      const states = await this.getStates();
      
      let puCount = 0;
      const limitReached = () => options.limit && puCount >= options.limit;
      
      for (const state of states) {
        if (limitReached()) break;
        
        // Filter by state if specified
        if (options.stateFilter && !state.text.toUpperCase().includes(options.stateFilter.toUpperCase())) {
          continue;
        }
        
        const lgas = await this.selectStateAndGetLGAs(state.value, state.text);
        this.stats.states_processed++;
        
        for (const lga of lgas) {
          if (limitReached()) break;
          
          // Filter by LGA if specified
          if (options.lgaFilter && !lga.text.toUpperCase().includes(options.lgaFilter.toUpperCase())) {
            continue;
          }
          
          const ras = await this.selectLGAAndGetRAs(lga.value, lga.text);
          this.stats.lgas_processed++;
          
          for (const ra of ras) {
            if (limitReached()) break;
            
            const pus = await this.selectRAAndGetPUs(ra.value, ra.text);
            this.stats.ras_processed++;
            
            for (const pu of pus) {
              if (limitReached()) break;
              
              await this.scrapePU(pu.value, pu.text, {
                state: state.text,
                stateCode: state.value,
                lga: lga.text,
                lgaCode: lga.value,
                ra: ra.text,
              });
              
              puCount++;
              
              // Progress indicator
              if (puCount % 10 === 0) {
                console.log(`\n📊 Progress: ${puCount} PUs scraped, ${this.stats.pus_with_coords} with coordinates\n`);
              }
            }
          }
        }
      }
      
      console.log('\n✅ Harvest complete!');
      this.saveResults();
      
    } catch (error) {
      console.error('❌ Fatal error:', error);
      throw error;
    }
  }

  /**
   * Save results to JSON file
   */
  saveResults() {
    const filename = `inec-harvest-${Date.now()}.json`;
    const filepath = path.join(process.cwd(), 'data', filename);
    
    fs.writeFileSync(filepath, JSON.stringify({
      stats: this.stats,
      results: this.results,
    }, null, 2));
    
    console.log(`💾 Results saved to: ${filepath}`);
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
    params[key.replace('--', '')] = value || 'true';
  });

  const harvester = new INECHarvester();
  
  try {
    await harvester.init();
    
    const options: any = {};
    
    if (params['state']) {
      options.stateFilter = params['state'];
    }
    
    if (params['lga']) {
      options.lgaFilter = params['lga'];
    }
    
    if (params['limit']) {
      options.limit = parseInt(params['limit']);
    }
    
    if (params['all']) {
      console.log('🌍 Harvesting ALL polling units from INEC...');
      console.log('⚠️  This will take several hours!');
    }
    
    await harvester.harvest(options);
    
  } catch (error) {
    console.error('❌ Fatal error:', error);
    process.exit(1);
  } finally {
    await harvester.close();
  }
}

if (require.main === module) {
  main().catch(console.error);
}

export { INECHarvester };
