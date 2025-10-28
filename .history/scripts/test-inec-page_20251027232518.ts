#!/usr/bin/env ts-node
/**
 * Test script to inspect INEC page structure
 */

import * as puppeteer from 'puppeteer';
import * as fs from 'fs';

async function testPage() {
  const puCode = process.argv[2] || 'NG-BAUCHI-GAMAWA-GAMAWA-20060';
  
  console.log(`Testing INEC page for: ${puCode}`);
  
  const browser = await puppeteer.launch({ 
    headless: false,  // Show browser for debugging
    slowMo: 50 
  });
  
  const page = await browser.newPage();
  
  const url = `https://cvr.inecnigeria.org/pu?polling_unit_code=${encodeURIComponent(puCode)}`;
  console.log(`Navigating to: ${url}`);
  
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
  
  // Wait a bit for JavaScript to render
  await new Promise(resolve => setTimeout(resolve, 3000));
  
  // Get page content
  const html = await page.content();
  const text = await page.evaluate(() => document.body.innerText);
  
  // Save for inspection
  fs.writeFileSync('data/inec-page.html', html);
  fs.writeFileSync('data/inec-page.txt', text);
  
  console.log('\n📄 Page content saved to:');
  console.log('   - data/inec-page.html');
  console.log('   - data/inec-page.txt');
  
  console.log('\n📋 First 500 chars of text:');
  console.log(text.substring(0, 500));
  
  // Take a screenshot
  await page.screenshot({ path: 'data/inec-page.png', fullPage: true });
  console.log('   - data/inec-page.png');
  
  // Try to find common elements
  console.log('\n🔍 Looking for common elements...');
  
  const selectors = [
    'h1', 'h2', 'h3', '.title', '.name', 
    'table', '.table', '.data',
    '.latitude', '.longitude', '.coordinates',
    'label', '.label', '.field'
  ];
  
  for (const selector of selectors) {
    const count = await page.$$eval(selector, els => els.length);
    if (count > 0) {
      console.log(`  ✓ Found ${count}x ${selector}`);
      const firstText = await page.$eval(selector, el => el.textContent?.substring(0, 100)).catch(() => '');
      if (firstText) {
        console.log(`    First: "${firstText}..."`);
      }
    }
  }
  
  console.log('\n⏸️  Browser will stay open for 30 seconds for manual inspection...');
  await new Promise(resolve => setTimeout(resolve, 30000));
  
  await browser.close();
  console.log('✅ Done');
}

testPage().catch(console.error);
