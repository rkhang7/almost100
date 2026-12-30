import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { startStaticServer } from './static-server-lib.mjs';

const outDir = path.resolve('out');
const shotDir = path.resolve('docs/screenshots/sprint-06');
mkdirSync(shotDir, { recursive: true });

const GAMES = [
  ['g01', 'perfect-circle'],
  ['g02', 'find-center'],
  ['g03', 'perfect-second'],
  ['g04', 'split-in-half'],
  ['g05', 'perfect-line'],
  ['g06', 'perfect-angle'],
  ['g07', 'invisible-ball'],
  ['g08', 'perfect-fill'],
  ['g09', 'color-match'],
  ['g10', 'same-size'],
];

const server = await startStaticServer({ outDir, host: '127.0.0.1', port: 0 });
console.log(`Sprint 06 screenshot server running at ${server.url}`);

const browser = await chromium.launch({ headless: true });
let count = 0;

async function snap(page, filename) {
  await page.screenshot({ path: path.join(shotDir, filename), fullPage: false });
  count++;
}

try {
  // Desktop (1280x800)
  const desktop = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const dp = await desktop.newPage();

  // Homepage & Records (desktop)
  for (const [route, filename] of [
    ['/', 'home-vi-desktop.png'],
    ['/en/', 'home-en-desktop.png'],
    ['/vi/best/', 'records-vi-desktop.png'],
    ['/en/best/', 'records-en-desktop.png'],
  ]) {
    await dp.goto(`${server.url}${route}`, { waitUntil: 'networkidle' });
    await snap(dp, filename);
  }

  // All 10 games VI & EN (desktop)
  for (const [code, slug] of GAMES) {
    await dp.goto(`${server.url}/vi/${slug}/`, { waitUntil: 'networkidle' });
    await snap(dp, `${code}-${slug}-vi-desktop.png`);
    await dp.goto(`${server.url}/en/${slug}/`, { waitUntil: 'networkidle' });
    await snap(dp, `${code}-${slug}-en-desktop.png`);
  }

  // Completed result, Cancellation, and Share card modal (Color Match VI & EN)
  for (const locale of ['vi', 'en']) {
    const prefix = locale === 'en' ? '/en' : '/vi';

    // Completed result + Share image modal
    await dp.goto(`${server.url}${prefix}/color-match/`, { waitUntil: 'networkidle' });
    await dp.waitForSelector('[data-testid="active-action-btn"]');
    await dp.click('[data-testid="active-action-btn"]');
    await dp.waitForSelector('[data-testid="color-match-summary"]');
    await snap(dp, `result-color-match-${locale}-desktop.png`);

    const shareBtn = dp.locator('[data-testid="share-card-btn"], button:has-text("Chia sẻ ảnh"), button:has-text("Share image")').first();
    if (await shareBtn.count() > 0 && await shareBtn.isVisible()) {
      await shareBtn.click();
      await dp.waitForTimeout(300);
      await snap(dp, `share-card-color-match-${locale}-desktop.png`);
    }

    // Cancellation
    await dp.goto(`${server.url}${prefix}/color-match/`, { waitUntil: 'networkidle' });
    await dp.waitForSelector('[data-testid="cancel-round-btn"]');
    await dp.click('[data-testid="cancel-round-btn"]');
    await dp.waitForTimeout(250);
    await snap(dp, `cancelled-color-match-${locale}-desktop.png`);
  }

  await desktop.close();

  // Mobile (390x844)
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const mp = await mobile.newPage();

  for (const [route, filename] of [
    ['/', 'home-vi-mobile.png'],
    ['/en/', 'home-en-mobile.png'],
    ['/vi/best/', 'records-vi-mobile.png'],
    ['/en/best/', 'records-en-mobile.png'],
  ]) {
    await mp.goto(`${server.url}${route}`, { waitUntil: 'networkidle' });
    await snap(mp, filename);
  }

  for (const [code, slug] of GAMES) {
    await mp.goto(`${server.url}/vi/${slug}/`, { waitUntil: 'networkidle' });
    await snap(mp, `${code}-${slug}-vi-mobile.png`);
    await mp.goto(`${server.url}/en/${slug}/`, { waitUntil: 'networkidle' });
    await snap(mp, `${code}-${slug}-en-mobile.png`);
  }

  await mobile.close();
  console.log(`Captured ${count} screenshots in ${shotDir}`);
} finally {
  await browser.close();
  await server.close();
}
