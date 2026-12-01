// Renders the app icons from assets/brand/*.svg (run: node scripts/make-icons.mjs).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync } from 'node:fs';

const mark = readFileSync('assets/brand/mark.svg', 'utf8');
const square = readFileSync('assets/brand/icon.svg', 'utf8');
const page = async (browser, size, html) => {
  const p = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await p.setContent(`<html><body style="margin:0;background:transparent">${html}</body></html>`);
  return p;
};
const browser = await chromium.launch();
const jobs = [
  ['assets/icon.png', 1024, `<div style="width:1024px;height:1024px">${square.replace('<svg ', '<svg width="1024" height="1024" ')}</div>`, false],
  ['assets/favicon.png', 48, `<div style="width:48px;height:48px;display:flex;align-items:center">${mark.replace('<svg ', '<svg width="48" height="44" ')}</div>`, true],
  // Android crops the outer third: keep the mark inside the safe zone
  ['assets/android-icon-foreground.png', 1024, `<div style="width:1024px;height:1024px;display:flex;align-items:center;justify-content:center">${mark.replace('<svg ', '<svg width="640" height="582" ')}</div>`, true],
  ['assets/splash-icon.png', 512, `<div style="width:512px;height:512px;display:flex;align-items:center">${mark.replace('<svg ', '<svg width="512" height="465" ')}</div>`, true],
];
for (const [out, size, html, transparent] of jobs) {
  const p = await page(browser, size, html);
  await p.screenshot({ path: out, omitBackground: transparent });
  await p.close();
}
await browser.close();
console.log('icons written');
