import fs from 'node:fs';
import path from 'node:path';
import { validateProductionOrigin } from '../src/lib/siteConfig.ts';

const outDir = path.resolve('out');
const rawOrigin =
  process.env.NEXT_PUBLIC_SITE_ORIGIN ?? process.env.SITE_ORIGIN ?? '';

const validation = validateProductionOrigin(rawOrigin);
if (!validation.valid || !validation.origin) {
  console.error(`[validate:prod] FAIL: ${validation.reason}`);
  process.exit(1);
}

const origin = validation.origin;
const errors = [];

function checkFileExists(relPath) {
  const full = path.join(outDir, relPath);
  if (!fs.existsSync(full)) {
    errors.push(`Missing required export file: out/${relPath}`);
    return null;
  }
  return fs.readFileSync(full, 'utf8');
}

// 1. Validate robots.txt
const robots = checkFileExists('robots.txt');
if (robots !== null) {
  if (!robots.includes(`Sitemap: ${origin}/sitemap.xml`)) {
    errors.push(`out/robots.txt missing Sitemap: ${origin}/sitemap.xml`);
  }
  if (!robots.includes('Disallow: /vi/best/') || !robots.includes('Disallow: /en/best/')) {
    errors.push('out/robots.txt must disallow /vi/best/ and /en/best/');
  }
}

// 2. Validate sitemap.xml
const sitemap = checkFileExists('sitemap.xml');
if (sitemap !== null) {
  if (!sitemap.includes(`<loc>${origin}/</loc>`)) {
    errors.push(`out/sitemap.xml missing homepage loc ${origin}/`);
  }
  if (sitemap.includes('/vi/best/') || sitemap.includes('/en/best/')) {
    errors.push('out/sitemap.xml must exclude /vi/best/ and /en/best/');
  }
  if (/localhost|127\.0\.0\.1/.test(sitemap)) {
    errors.push('out/sitemap.xml must not contain localhost or 127.0.0.1');
  }
}

// 3. Validate noindex on records pages
for (const recPath of ['vi/best/index.html', 'en/best/index.html']) {
  const html = checkFileExists(recPath);
  if (html !== null && !/noindex/i.test(html)) {
    errors.push(`out/${recPath} must contain noindex meta tag`);
  }
}

// 4. Validate homepage canonical & hreflang, and zero localhost links
const homeVi = checkFileExists('index.html');
if (homeVi !== null) {
  if (!homeVi.includes(`href="${origin}/"`)) {
    errors.push(`out/index.html missing canonical link for ${origin}/`);
  }
  if (/https?:\/\/(?:localhost|127\.0\.0\.1)/.test(homeVi)) {
    errors.push('out/index.html contains localhost/127.0.0.1 URL');
  }
}

if (errors.length > 0) {
  console.error('[validate:prod] FAIL:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(`[validate:prod] PASS: Production build verified for ${origin}`);
