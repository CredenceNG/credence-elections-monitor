#!/usr/bin/env ts-node
/**
 * Test script to inspect INEC coordinate page
 */

import * as puppeteer from 'puppeteer';
import * as fs from 'fs';

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function test() {
  const browser = await puppeteer.launch({
    headless: false, // Run in visible mode to see what happens
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  
  console.log('Loading INEC form...');
  await page.goto('https://cvr.inecnigeria.org/pu', { waitUntil: 'networkidle0' });
  await page.waitForTimeout(2000);
  
  // Select Bauchi state (05)
  console.log('Selecting state...');
  await page.select('select#SearchStateId', '05');
  await page.waitForTimeout(2000);
  
  // Select Gamawa LGA (07)
  console.log('Selecting LGA...');
  await page.select('select#SearchLocalGovernmentId', '07');
  await page.waitForTimeout(2000);
  
  // Get Registration Areas
  const ras = await page.evaluate(() => {
    const select = document.querySelector('select#SearchRegistrationAreaId') as HTMLSelectElement;
    return Array.from(select.options)
      .map(opt => ({ value: opt.value, text: opt.textContent?.trim() || '' }))
      .filter(o => o.value !== '');
  });
  
  console.log('Registration Areas:', ras);
  
  // Select first real RA (skip --SELECT--)
  const firstRA = ras.find(ra => ra.value !== '--SELECT--' && ra.text !== '--SELECT--');
  if (firstRA) {
    console.log(`Selecting RA: ${firstRA.text}`);
    await page.select('select#SearchRegistrationAreaId', firstRA.value);
    await page.waitForTimeout(2000);
    
    // Get polling units
    const pus = await page.evaluate(() => {
      const select = document.querySelector('select#SearchPollingUnitId') as HTMLSelectElement;
      return Array.from(select.options)
        .map(opt => ({ value: opt.value, text: opt.textContent?.trim() || '' }))
        .filter(o => o.value !== '' && o.value !== '--SELECT--');
    });
    
    console.log('First 3 Polling Units:', pus.slice(0, 3));
    
    if (pus.length > 0) {
      const firstPU = pus[0];
      console.log(`\nSelecting PU: ${firstPU.text}`);
      await page.select('select#SearchPollingUnitId', firstPU.value);
      await page.waitForTimeout(2000);
      
      console.log('Clicking GET DIRECTIONS...');
      await page.click('input[type="submit"][value="GET DIRECTIONS"]');
      
      // Wait for either navigation or content change
      try {
        await page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 10000 });
        console.log('Navigation completed');
      } catch (e) {
        console.log('No navigation, checking for content update...');
        await page.waitForTimeout(3000);
      }
      
      // Save screenshot
      await page.screenshot({ path: 'inec-result.png', fullPage: true });
      console.log('Screenshot saved to inec-result.png');
      
      // Save HTML
      const html = await page.content();
      fs.writeFileSync('inec-result.html', html);
      console.log('HTML saved to inec-result.html');
      
      // Try to extract coordinates
      const data = await page.evaluate(() => {
        const bodyText = document.body.innerText;
        console.log('Body text (first 500 chars):', bodyText.substring(0, 500));
        
        // Try multiple patterns
        const latMatch = bodyText.match(/latitude[:\s]+(-?\d+\.?\d*)/i) ||
                        bodyText.match(/lat[:\s]+(-?\d+\.?\d*)/i);
        const lonMatch = bodyText.match(/longitude[:\s]+(-?\d+\.?\d*)/i) ||
                        bodyText.match(/lon[g]?[:\s]+(-?\d+\.?\d*)/i);
        
        // Check for Google Maps iframe
        const mapIframe = document.querySelector('iframe[src*="google.com/maps"]');
        let mapSrc = null;
        if (mapIframe) {
          mapSrc = mapIframe.getAttribute('src');
        }
        
        return {
          latitude: latMatch?.[1],
          longitude: lonMatch?.[1],
          mapSrc,
          hasMap: !!mapIframe,
          bodyTextPreview: bodyText.substring(0, 500),
        };
      });
      
      console.log('\nExtracted data:', JSON.stringify(data, null, 2));
    }
  }
  
  console.log('\nPress Ctrl+C to close browser...');
  await new Promise(() => {}); // Keep browser open
}

test().catch(console.error);
