#!/usr/bin/env ts-node
/**
 * INEC Polling Unit Coordinate Scraper v2
 * 
 * Scrapes polling unit data from INEC CVR form by filling out the cascading dropdowns
 */

import * as puppeteer from 'puppeteer';
import * as fs from 'fs';
import * as path from 'path';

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

class INECScraperV2 {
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
   * Parse polling unit code to extract state, LGA, ward info
   */
  parsePUCode(code: string): { state?: string; lga?: string; ward?: string; puName?: string } {
    // Format: NG-STATE-LGA-WARD-PUNUMBER
    // Example: NG-BAUCHI-GAMAWA-GAMAWA-20060
    const parts = code.split('-');
    if (parts.length < 5) {
      return {};
    }

    return {
      state: parts[1],
      lga: parts[2],
      ward: parts[3],
      puName: parts.slice(4).join('-'),
    };
  }

  /**
   * Scrape using the form interface
   */
  async scrapePollingUnitByForm(puCode: string): Promise<INECPollingUnit> {
    if (!this.browser) {
      throw new Error('Browser not initialized');
    }

    const page = await this.browser.newPage();
    
    try {
      console.log(`\n📍 Scraping: ${puCode}`);
      
      const parsed = this.parsePUCode(puCode);
      console.log(`   Parsed: State=${parsed.state}, LGA=${parsed.lga}, Ward=${parsed.ward}`);

      // Navigate to the page
      await page.goto(this.baseUrl, { waitUntil: 'networkidle2', timeout: 30000 });
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Select state
      console.log('   🔽 Selecting state...');
      const stateSelect = await page.$('select#SearchStateId');
      if (!stateSelect) {
        throw new Error('State select not found');
      }

      // Find the state option
      const stateOptions = await page.$$eval('select#SearchStateId option', (options, stateName) => {
        return options.map(opt => ({
          value: opt.getAttribute('value'),
          text: opt.textContent?.trim(),
        })).filter(o => o.text?.includes(stateName));
      }, parsed.state || '');

      if (stateOptions.length === 0) {
        throw new Error(`State not found: ${parsed.state}`);
      }

      await page.select('select#SearchStateId', stateOptions[0].value!);
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Select LGA
      console.log('   🔽 Selecting LGA...');
      const lgaOptions = await page.$$eval('select#SearchLocalGovernmentId option', (options, lgaName) => {
        return options.map(opt => ({
          value: opt.getAttribute('value'),
          text: opt.textContent?.trim(),
        })).filter(o => o.text?.includes(lgaName));
      }, parsed.lga || '');

      if (lgaOptions.length === 0) {
        throw new Error(`LGA not found: ${parsed.lga}`);
      }

      await page.select('select#SearchLocalGovernmentId', lgaOptions[0].value!);
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Select Registration Area (Ward)
      console.log('   🔽 Selecting Registration Area...');
      const raOptions = await page.$$eval('select#SearchRegistrationAreaId option', options => {
        return options.map(opt => ({
          value: opt.getAttribute('value'),
          text: opt.textContent?.trim(),
        }));
      });

      if (raOptions.length <= 1) { // First option is usually placeholder
        throw new Error('No registration areas found');
      }

      // Try to find matching ward
      const matchingRA = raOptions.find(opt => 
        opt.text?.toUpperCase().includes(parsed.ward?.toUpperCase() || '')
      );

      const raValue = matchingRA ? matchingRA.value : raOptions[1].value;
      await page.select('select#SearchRegistrationAreaId', raValue!);
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Select Polling Unit
      console.log('   🔽 Selecting Polling Unit...');
      const puOptions = await page.$$eval('select#SearchPollingUnitId option', (options, puCode) => {
        return options.map(opt => ({
          value: opt.getAttribute('value'),
          text: opt.textContent?.trim(),
        })).filter(o => o.text?.includes(puCode) || o.value?.includes(puCode));
      }, puCode);

      if (puOptions.length === 0) {
        throw new Error(`Polling unit not found in dropdown: ${puCode}`);
      }

      await page.select('select#SearchPollingUnitId', puOptions[0].value!);
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Extract data from the page after selection
      const data = await page.evaluate(() => {
        const getText = (selector: string): string | null => {
          const el = document.querySelector(selector);
          return el ? el.textContent?.trim() || null : null;
        };

        // Look for coordinate information in various places
        const bodyText = document.body.innerText;
        
        // Try to extract coordinates from text
        const latMatch = bodyText.match(/latitude[:\s]+(-?\d+\.?\d*)/i);
        const lonMatch = bodyText.match(/longitude[:\s]+(-?\d+\.?\d*)/i);
        
        return {
          latitude: latMatch ? latMatch[1] : null,
          longitude: lonMatch ? lonMatch[1] : null,
          pageText: bodyText,
        };
      });

      // Parse coordinates
      let latitude: number | undefined;
      let longitude: number | undefined;

      if (data.latitude && data.longitude) {
        latitude = parseFloat(data.latitude);
        longitude = parseFloat(data.longitude);
      }

      const result: INECPollingUnit = {
        code: puCode,
        name: puOptions[0].text || 'Unknown',
        state: parsed.state || '',
        lga: parsed.lga || '',
        ward: parsed.ward || '',
        registrationArea: raOptions.find(o => o.value === raValue)?.text || '',
        latitude: isFinite(latitude!) ? latitude : undefined,
        longitude: isFinite(longitude!) ? longitude : undefined,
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
}

// CLI Interface
async function main() {
  const puCode = process.argv[2];
  
  if (!puCode) {
    console.log(`
INEC Polling Unit Scraper v2

Usage:
  npx ts-node scripts/scrape-inec-v2.ts NG-BAUCHI-GAMAWA-GAMAWA-20060

This will navigate the INEC form and extract polling unit data.
    `);
    process.exit(1);
  }

  const scraper = new INECScraperV2();
  
  try {
    await scraper.init();
    await scraper.scrapePollingUnitByForm(puCode);
    
    const outputFile = `inec-scraped-${Date.now()}.json`;
    scraper.saveResults(outputFile);

    console.log('\n✅ Scraping complete!');

  } catch (error) {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  } finally {
    await scraper.close();
  }
}

if (require.main === module) {
  main().catch(console.error);
}

export { INECScraperV2 };
