#!/usr/bin/env ts-node
/**
 * Import INEC CSV Data
 * 
 * Imports the existing inec-polling-units.csv file (176K+ records) into the database.
 * This is much faster than scraping and gives us official INEC coordinates.
 * 
 * Usage:
 *   npm run import:inec:csv
 */

import * as fs from 'fs';
import * as path from 'path';
import * as csv from 'csv-parser';
import { createConnection, Repository } from 'typeorm';
import { InecPollingUnit } from '../src/entities/inec-polling-unit.entity';

interface CSVRow {
  name: string;
  ward_name: string;
  local_government_name: string;
  state_name: string;
  'location.latitude': string;
  'location.longitude': string;
}

interface ImportStats {
  total_rows: number;
  imported: number;
  skipped: number;
  failed: number;
  duplicates: number;
  missing_coords: number;
  invalid_coords: number;
}

class INECCSVImporter {
  private connection: any = null;
  private repo: Repository<InecPollingUnit> | null = null;
  private stats: ImportStats = {
    total_rows: 0,
    imported: 0,
    skipped: 0,
    failed: 0,
    duplicates: 0,
    missing_coords: 0,
    invalid_coords: 0,
  };

  async init() {
    console.log('🚀 Initializing INEC CSV Importer...');
    
    this.connection = await createConnection({
      type: 'postgres',
      url: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/elex',
      entities: [InecPollingUnit],
      synchronize: false,
    });
    
    this.repo = this.connection.getRepository(InecPollingUnit);
    
    console.log('✅ Database connected');
  }

  async close() {
    if (this.connection) await this.connection.close();
  }

  /**
   * Import CSV file
   */
  async import(filePath: string) {
    console.log(`📄 Reading CSV file: ${filePath}`);
    
    const batchSize = 1000;
    let batch: InecPollingUnit[] = [];
    
    return new Promise<void>((resolve, reject) => {
      fs.createReadStream(filePath)
        .pipe(csv())
        .on('data', async (row: CSVRow) => {
          this.stats.total_rows++;
          
          try {
            const lat = parseFloat(row['location.latitude']);
            const lon = parseFloat(row['location.longitude']);
            
            // Validate coordinates
            if (!row['location.latitude'] || !row['location.longitude']) {
              this.stats.missing_coords++;
              return;
            }
            
            if (!isFinite(lat) || !isFinite(lon)) {
              this.stats.invalid_coords++;
              return;
            }
            
            // Validate coordinate ranges (Nigeria: lat 4-14, lon 3-15)
            if (lat < 4 || lat > 14 || lon < 3 || lon > 15) {
              this.stats.invalid_coords++;
              console.log(`   ⚠️  Invalid coords for ${row.name}: (${lat}, ${lon})`);
              return;
            }
            
            // Create a unique code from the data
            const inecCode = this.generateCode(row);
            
            // Check if already exists
            const existing = await this.repo!.findOne({ where: { inecCode } });
            if (existing) {
              this.stats.duplicates++;
              return;
            }
            
            const pu = this.repo!.create({
              inecCode,
              puName: row.name,
              state: row.state_name,
              stateCode: this.getStateCode(row.state_name),
              lga: row.local_government_name,
              lgaCode: null,
              registrationArea: row.ward_name,
              ward: row.ward_name,
              latitude: lat,
              longitude: lon,
              scrapedAt: new Date(),
              dataSource: 'INEC_CSV',
              verified: true, // CSV data is considered verified
            });
            
            batch.push(pu);
            
            // Save batch
            if (batch.length >= batchSize) {
              await this.saveBatch(batch);
              batch = [];
            }
            
          } catch (error) {
            this.stats.failed++;
            console.error(`   ❌ Error processing row: ${error.message}`);
          }
        })
        .on('end', async () => {
          // Save remaining batch
          if (batch.length > 0) {
            await this.saveBatch(batch);
          }
          
          console.log('\n✅ Import complete!');
          console.log('\n📊 Statistics:');
          console.log(JSON.stringify(this.stats, null, 2));
          resolve();
        })
        .on('error', (error) => {
          console.error('❌ CSV read error:', error);
          reject(error);
        });
    });
  }

  private async saveBatch(batch: InecPollingUnit[]) {
    try {
      await this.repo!.save(batch);
      this.stats.imported += batch.length;
      
      if (this.stats.imported % 10000 === 0) {
        const percentage = ((this.stats.imported / this.stats.total_rows) * 100).toFixed(1);
        console.log(`📊 Progress: ${this.stats.imported} imported (${percentage}%)`);
      }
    } catch (error) {
      console.error(`❌ Batch save error: ${error.message}`);
      this.stats.failed += batch.length;
    }
  }

  private generateCode(row: CSVRow): string {
    // Create a unique code from state-lga-ward-name
    const parts = [
      row.state_name,
      row.local_government_name,
      row.ward_name,
      row.name,
    ];
    return parts.join('|').substring(0, 255);
  }

  private getStateCode(stateName: string): string {
    // Map state names to codes (simplified version)
    const stateMap: Record<string, string> = {
      'ABIA': '01',
      'ADAMAWA': '02',
      'AKWA IBOM': '03',
      'ANAMBRA': '04',
      'BAUCHI': '05',
      'BAYELSA': '06',
      'BENUE': '07',
      'BORNO': '08',
      'CROSS RIVER': '09',
      'DELTA': '10',
      'EBONYI': '11',
      'EDO': '12',
      'EKITI': '13',
      'ENUGU': '14',
      'GOMBE': '15',
      'IMO': '16',
      'JIGAWA': '17',
      'KADUNA': '18',
      'KANO': '19',
      'KATSINA': '20',
      'KEBBI': '21',
      'KOGI': '22',
      'KWARA': '23',
      'LAGOS': '24',
      'NASARAWA': '25',
      'NIGER': '26',
      'OGUN': '27',
      'ONDO': '28',
      'OSUN': '29',
      'OYO': '30',
      'PLATEAU': '31',
      'RIVERS': '32',
      'SOKOTO': '33',
      'TARABA': '34',
      'YOBE': '35',
      'ZAMFARA': '36',
      'FCT': '37',
    };
    
    return stateMap[stateName.toUpperCase()] || '00';
  }
}

// Main execution
async function main() {
  const csvPath = path.join(process.cwd(), 'data', 'inec-polling-units.csv');
  
  if (!fs.existsSync(csvPath)) {
    console.error(`❌ CSV file not found: ${csvPath}`);
    process.exit(1);
  }
  
  const importer = new INECCSVImporter();
  
  try {
    await importer.init();
    await importer.import(csvPath);
  } catch (error) {
    console.error('❌ Fatal error:', error);
  } finally {
    await importer.close();
  }
}

main();
