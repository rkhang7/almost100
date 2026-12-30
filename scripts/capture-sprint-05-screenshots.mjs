import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { startStaticServer } from '../scripts/static-server-lib.mjs';

const outDir = path.resolve('out');
const shotDir = path.resolve('docs/screenshots/sprint-05');
mkdirSync(shotDir, { recursive: true });

const server = await startStaticServer({ outDir, host: '127.0.0.1', port: 0 });
console.log(`Screenshot server running at ${server.url}`);

const browser = await chromium.launch({ headless: true });

try {
  // Desktop screenshots (1366x768)
  const desktop = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const dp = await desktop.newPage();

  const desktopShots = [
    ['/', 'home-vi-desktop.png'],
    ['/en/', 'home-en-desktop.png'],
    ['/vi/about/', 'about-vi-desktop.png'],
    ['/en/about/', 'about-en-desktop.png'],
    ['/vi/best/', 'records-vi-desktop.png'],
    ['/en/best/', 'records-en-desktop.png'],
    ['/vi/perfect-circle/', 'g01-perfect-circle-vi-desktop.png'],
    ['/en/perfect-circle/', 'g01-perfect-circle-en-desktop.png'],
    ['/en/find-center/', 'g02-find-center-en-desktop.png'],
    ['/en/perfect-second/', 'g03-perfect-second-en-desktop.png'],
    ['/en/split-in-half/', 'g04-split-in-half-en-desktop.png'],
    ['/en/perfect-line/', 'g05-perfect-line-en-desktop.png'],
    ['/en/perfect-angle/', 'g06-perfect-angle-en-desktop.png'],
    ['/en/invisible-ball/', 'g07-invisible-ball-en-desktop.png'],
    ['/en/perfect-fill/', 'g08-perfect-fill-en-desktop.png'],
    ['/en/color-match/', 'g09-color-match-en-desktop.png'],
    ['/en/same-size/', 'g10-same-size-en-desktop.png'],
  ];

  for (const [route, filename] of desktopShots) {
    await dp.goto(`${server.url}${route}`, { waitUntil: 'networkidle' });
    await dp.screenshot({ path: path.join(shotDir, filename), fullPage: false });
  }

  // Test language switch preserving route
  await dp.goto(`${server.url}/vi/perfect-second/`, { waitUntil: 'networkidle' });
  await dp.click('[data-testid="lang-switch-en"]');
  await dp.waitForURL('**/en/perfect-second/');
  await dp.screenshot({ path: path.join(shotDir, 'lang-switch-en-desktop.png'), fullPage: false });

  await desktop.close();

  // Mobile screenshots (390x844)
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const mp = await mobile.newPage();

  const mobileShots = [
    ['/', 'home-vi-mobile.png'],
    ['/en/', 'home-en-mobile.png'],
    ['/en/perfect-circle/', 'g01-perfect-circle-en-mobile.png'],
    ['/en/color-match/', 'g09-color-match-en-mobile.png'],
    ['/en/best/', 'records-en-mobile.png'],
  ];

  for (const [route, filename] of mobileShots) {
    await mp.goto(`${server.url}${route}`, { waitUntil: 'networkidle' });
    await mp.screenshot({ path: path.join(shotDir, filename), fullPage: false });
  }

  await mobile.close();

  // Responsive overflow check across all 8 required viewports
  const viewports = [320, 375, 390, 430, 768, 1024, 1366, 1920];
  let overflowCount = 0;
  for (const w of viewports) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 } });
    const p = await ctx.newPage();
    for (const r of ['/', '/en/', '/en/perfect-circle/', '/en/color-match/', '/en/about/', '/en/best/']) {
      await p.goto(`${server.url}${r}`, { waitUntil: 'domcontentloaded' });
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      if (overflow) {
        console.log(`OVERFLOW at ${w}px on ${r}`);
        overflowCount++;
      }
    }
    await ctx.close();
  }
  console.log(`Responsive overflow check complete: ${overflowCount} overflows across ${viewports.length} viewports.`);
} finally {
  await browser.close();
  await server.close();
}
console.log('All Sprint 05 screenshots captured successfully.');
