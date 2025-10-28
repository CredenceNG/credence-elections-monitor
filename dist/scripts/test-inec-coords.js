#!/usr/bin/env ts-node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const puppeteer = require("puppeteer");
const fs = require("fs");
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
async function test() {
    const browser = await puppeteer.launch({
        headless: false,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    console.log('Loading INEC form...');
    await page.goto('https://cvr.inecnigeria.org/pu', { waitUntil: 'networkidle0' });
    await sleep(2000);
    console.log('Selecting state...');
    await page.select('select#SearchStateId', '05');
    await sleep(2000);
    console.log('Selecting LGA...');
    await page.select('select#SearchLocalGovernmentId', '07');
    await sleep(2000);
    const ras = await page.evaluate(() => {
        const select = document.querySelector('select#SearchRegistrationAreaId');
        return Array.from(select.options)
            .map(opt => { var _a; return ({ value: opt.value, text: ((_a = opt.textContent) === null || _a === void 0 ? void 0 : _a.trim()) || '' }); })
            .filter(o => o.value !== '');
    });
    console.log('Registration Areas:', ras);
    const firstRA = ras.find(ra => ra.value !== '--SELECT--' && ra.text !== '--SELECT--');
    if (firstRA) {
        console.log(`Selecting RA: ${firstRA.text}`);
        await page.select('select#SearchRegistrationAreaId', firstRA.value);
        await sleep(2000);
        const pus = await page.evaluate(() => {
            const select = document.querySelector('select#SearchPollingUnitId');
            return Array.from(select.options)
                .map(opt => { var _a; return ({ value: opt.value, text: ((_a = opt.textContent) === null || _a === void 0 ? void 0 : _a.trim()) || '' }); })
                .filter(o => o.value !== '' && o.value !== '--SELECT--');
        });
        console.log('First 3 Polling Units:', pus.slice(0, 3));
        if (pus.length > 0) {
            const firstPU = pus[0];
            console.log(`\nSelecting PU: ${firstPU.text}`);
            await page.select('select#SearchPollingUnitId', firstPU.value);
            await sleep(2000);
            console.log('Clicking GET DIRECTIONS...');
            await page.click('input[type="submit"][value="GET DIRECTIONS"]');
            try {
                await page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 10000 });
                console.log('Navigation completed');
            }
            catch (e) {
                console.log('No navigation, checking for content update...');
                await sleep(3000);
            }
            await page.screenshot({ path: 'inec-result.png', fullPage: true });
            console.log('Screenshot saved to inec-result.png');
            const html = await page.content();
            fs.writeFileSync('inec-result.html', html);
            console.log('HTML saved to inec-result.html');
            const data = await page.evaluate(() => {
                const bodyText = document.body.innerText;
                console.log('Body text (first 500 chars):', bodyText.substring(0, 500));
                const latMatch = bodyText.match(/latitude[:\s]+(-?\d+\.?\d*)/i) ||
                    bodyText.match(/lat[:\s]+(-?\d+\.?\d*)/i);
                const lonMatch = bodyText.match(/longitude[:\s]+(-?\d+\.?\d*)/i) ||
                    bodyText.match(/lon[g]?[:\s]+(-?\d+\.?\d*)/i);
                const mapIframe = document.querySelector('iframe[src*="google.com/maps"]');
                let mapSrc = null;
                if (mapIframe) {
                    mapSrc = mapIframe.getAttribute('src');
                }
                return {
                    latitude: latMatch === null || latMatch === void 0 ? void 0 : latMatch[1],
                    longitude: lonMatch === null || lonMatch === void 0 ? void 0 : lonMatch[1],
                    mapSrc,
                    hasMap: !!mapIframe,
                    bodyTextPreview: bodyText.substring(0, 500),
                };
            });
            console.log('\nExtracted data:', JSON.stringify(data, null, 2));
        }
    }
    console.log('\nPress Ctrl+C to close browser...');
    await new Promise(() => { });
}
test().catch(console.error);
