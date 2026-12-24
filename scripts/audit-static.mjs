import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import {
  startStaticServer,
  validateStaticExportDir,
} from './static-server-lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const outDir = path.resolve(repoRoot, 'out');
const metricsOutputPath = path.resolve(
  repoRoot,
  'docs/testing/metrics/static-audit.json',
);

const ROUTES_TO_MEASURE = [
  { name: 'home', path: '/' },
  { name: 'perfect-circle', path: '/vi/perfect-circle/' },
  { name: 'find-center', path: '/vi/find-center/' },
  { name: 'perfect-second', path: '/vi/perfect-second/' },
  { name: 'best', path: '/vi/best/' },
  { name: 'about', path: '/vi/about/' },
];

const TIMING_SAMPLE_RUNS = 3;

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

function median(values) {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid];
  }
  return Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(2));
}

function summarizeAssetInventory(realOutDir) {
  const allFiles = walkFiles(realOutDir);
  let totalRawBytes = 0;
  let totalGzipBytes = 0;

  const htmlFiles = [];
  const cssFiles = [];
  const jsFiles = [];
  const rscFiles = [];
  const otherFiles = [];
  const allAssetRecords = [];

  for (const filePath of allFiles) {
    const relPath = path.relative(realOutDir, filePath).replace(/\\/g, '/');
    const buf = fs.readFileSync(filePath);
    const rawBytes = buf.byteLength;
    const gzipBytes = gzipSync(buf, { level: 9 }).byteLength;

    totalRawBytes += rawBytes;
    totalGzipBytes += gzipBytes;

    const record = { path: relPath, rawBytes, gzipBytes };
    allAssetRecords.push(record);

    const ext = path.extname(filePath).toLowerCase();
    if (ext === '.html') {
      htmlFiles.push(record);
    } else if (ext === '.css') {
      cssFiles.push(record);
    } else if (ext === '.js' || ext === '.mjs') {
      jsFiles.push(record);
    } else if (ext === '.txt') {
      rscFiles.push(record);
    } else {
      otherFiles.push(record);
    }
  }

  const sumRaw = (arr) => arr.reduce((acc, item) => acc + item.rawBytes, 0);
  const sumGzip = (arr) => arr.reduce((acc, item) => acc + item.gzipBytes, 0);

  const sortByRawDesc = (a, b) => b.rawBytes - a.rawBytes;
  htmlFiles.sort(sortByRawDesc);
  cssFiles.sort(sortByRawDesc);
  jsFiles.sort(sortByRawDesc);
  allAssetRecords.sort(sortByRawDesc);

  return {
    totalFileCount: allFiles.length,
    totalRawBytes,
    totalGzipBytes,
    categories: {
      html: {
        count: htmlFiles.length,
        rawBytes: sumRaw(htmlFiles),
        gzipBytes: sumGzip(htmlFiles),
        files: htmlFiles,
      },
      css: {
        count: cssFiles.length,
        rawBytes: sumRaw(cssFiles),
        gzipBytes: sumGzip(cssFiles),
        files: cssFiles,
      },
      js: {
        count: jsFiles.length,
        rawBytes: sumRaw(jsFiles),
        gzipBytes: sumGzip(jsFiles),
        files: jsFiles,
      },
      rscText: {
        count: rscFiles.length,
        rawBytes: sumRaw(rscFiles),
        gzipBytes: sumGzip(rscFiles),
      },
      other: {
        count: otherFiles.length,
        rawBytes: sumRaw(otherFiles),
        gzipBytes: sumGzip(otherFiles),
      },
    },
    largestClientAssets: allAssetRecords
      .filter((r) => !r.path.endsWith('.map'))
      .slice(0, 12),
  };
}

async function measureRouteRun(browser, baseUrl, routePath) {
  const context = await browser.newContext({
    viewport: { width: 1366, height: 768 },
  });
  const page = await context.newPage();

  const requests = [];
  const externalRequests = [];
  const failedRequests = [];
  const errorResponses = [];
  const pageErrors = [];
  const consoleErrors = [];
  let totalEncodedBodyBytes = 0;

  await page.addInitScript(() => {
    const longTasks = [];
    if (typeof PerformanceObserver !== 'undefined') {
      try {
        const supported = PerformanceObserver.supportedEntryTypes ?? [];
        if (supported.includes('longtask')) {
          const observer = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              longTasks.push({
                startTime: Number(entry.startTime.toFixed(2)),
                duration: Number(entry.duration.toFixed(2)),
              });
            }
          });
          observer.observe({ type: 'longtask', buffered: true });
        }
      } catch {
        // Ignore unsupported longtask observer
      }
    }
    Object.defineProperty(window, '__almost100LongTasks', {
      value: longTasks,
      configurable: true,
    });
  });

  const allowedOrigin = new URL(baseUrl).origin;

  page.on('request', (req) => {
    const url = req.url();
    if (url.startsWith('http://') || url.startsWith('https://')) {
      if (new URL(url).origin !== allowedOrigin) {
        externalRequests.push(url);
      }
    }
    requests.push({
      url: url.replace(allowedOrigin, ''),
      resourceType: req.resourceType(),
    });
  });

  page.on('requestfailed', (req) => {
    failedRequests.push({
      url: req.url(),
      reason: req.failure()?.errorText ?? 'unknown',
    });
  });

  page.on('response', async (res) => {
    const status = res.status();
    if (status >= 400) {
      errorResponses.push({ url: res.url(), status });
    }
    try {
      const headers = res.headers();
      const len = Number(headers['content-length'] ?? '0');
      if (Number.isFinite(len) && len > 0) {
        totalEncodedBodyBytes += len;
      }
    } catch {
      // Ignore header read failures
    }
  });

  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  await page.goto(`${baseUrl}${routePath}`, { waitUntil: 'networkidle' });

  const perfMetrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const paints = performance.getEntriesByType('paint');
    const fp = paints.find((p) => p.name === 'first-paint');
    const fcp = paints.find((p) => p.name === 'first-contentful-paint');
    const resources = performance.getEntriesByType('resource');
    const longTasks = window.__almost100LongTasks ?? [];

    const scriptPaths = Array.from(
      document.querySelectorAll('script[src]'),
    ).map((el) => el.getAttribute('src') ?? '');

    return {
      domContentLoadedMs: nav ? Number(nav.domContentLoadedEventEnd.toFixed(2)) : null,
      loadEventMs: nav ? Number(nav.loadEventEnd.toFixed(2)) : null,
      firstPaintMs: fp ? Number(fp.startTime.toFixed(2)) : null,
      firstContentfulPaintMs: fcp ? Number(fcp.startTime.toFixed(2)) : null,
      resourceTransferBytes: resources.reduce(
        (acc, r) => acc + (Number.isFinite(r.transferSize) ? r.transferSize : 0),
        0,
      ) + (nav && Number.isFinite(nav.transferSize) ? nav.transferSize : 0),
      longTaskCount: longTasks.length,
      maxLongTaskMs:
        longTasks.length > 0
          ? Math.max(...longTasks.map((t) => t.duration))
          : 0,
      scriptPaths,
    };
  });

  await context.close();

  return {
    requestCount: requests.length,
    jsRequestPaths: requests
      .filter((r) => r.resourceType === 'script')
      .map((r) => r.url),
    totalTransferredBytes:
      totalEncodedBodyBytes > 0
        ? totalEncodedBodyBytes
        : perfMetrics.resourceTransferBytes,
    domContentLoadedMs: perfMetrics.domContentLoadedMs,
    loadEventMs: perfMetrics.loadEventMs,
    firstPaintMs: perfMetrics.firstPaintMs,
    firstContentfulPaintMs: perfMetrics.firstContentfulPaintMs,
    longTaskCount: perfMetrics.longTaskCount,
    maxLongTaskMs: perfMetrics.maxLongTaskMs,
    scriptPaths: perfMetrics.scriptPaths,
    externalRequests,
    failedRequests,
    errorResponses,
    pageErrors,
    consoleErrors,
  };
}

async function main() {
  const realOutDir = validateStaticExportDir(outDir);
  const assetInventory = summarizeAssetInventory(realOutDir);

  const server = await startStaticServer({
    outDir: realOutDir,
    host: '127.0.0.1',
    port: 0,
  });

  const routeMetrics = {};
  let browser;
  try {
    browser = await chromium.launch({ headless: true });

    for (const route of ROUTES_TO_MEASURE) {
      const runs = [];
      for (let i = 0; i < TIMING_SAMPLE_RUNS; i += 1) {
        runs.push(await measureRouteRun(browser, server.url, route.path));
      }

      const dclSamples = runs
        .map((r) => r.domContentLoadedMs)
        .filter((v) => v !== null);
      const loadSamples = runs
        .map((r) => r.loadEventMs)
        .filter((v) => v !== null);
      const fpSamples = runs
        .map((r) => r.firstPaintMs)
        .filter((v) => v !== null);
      const fcpSamples = runs
        .map((r) => r.firstContentfulPaintMs)
        .filter((v) => v !== null);

      routeMetrics[route.name] = {
        path: route.path,
        sampleRuns: TIMING_SAMPLE_RUNS,
        requestCount: runs[0].requestCount,
        totalTransferredBytes: runs[0].totalTransferredBytes,
        jsRequestPaths: runs[0].jsRequestPaths,
        scriptTagPaths: runs[0].scriptPaths,
        medians: {
          domContentLoadedMs: median(dclSamples),
          loadEventMs: median(loadSamples),
          firstPaintMs: median(fpSamples),
          firstContentfulPaintMs: median(fcpSamples),
          longTaskCount: median(runs.map((r) => r.longTaskCount)),
          maxLongTaskMs: median(runs.map((r) => r.maxLongTaskMs)),
        },
        samples: {
          domContentLoadedMs: dclSamples,
          loadEventMs: loadSamples,
          firstPaintMs: fpSamples,
          firstContentfulPaintMs: fcpSamples,
        },
        externalRequestCount: runs.reduce(
          (acc, r) => acc + r.externalRequests.length,
          0,
        ),
        failedRequestCount: runs.reduce(
          (acc, r) => acc + r.failedRequests.length,
          0,
        ),
        errorResponseCount: runs.reduce(
          (acc, r) => acc + r.errorResponses.length,
          0,
        ),
        pageErrorCount: runs.reduce((acc, r) => acc + r.pageErrors.length, 0),
        consoleErrorCount: runs.reduce(
          (acc, r) => acc + r.consoleErrors.length,
          0,
        ),
      };
    }
  } finally {
    if (browser) {
      await browser.close();
    }
    await server.close();
  }

  // Verify homepage does not eagerly load any game-specific route script or controller
  const homeScripts = new Set(routeMetrics.home.jsRequestPaths);
  const gameSpecificScripts = [
    ...routeMetrics['perfect-circle'].jsRequestPaths,
    ...routeMetrics['find-center'].jsRequestPaths,
    ...routeMetrics['perfect-second'].jsRequestPaths,
  ].filter((src) => src.includes('/vi/'));

  const eagerGameChunksOnHome = gameSpecificScripts.filter((src) =>
    homeScripts.has(src),
  );

  // Also verify zero game rules/controller implementation symbols appear in homepage JS payloads
  // (excluding lazy `loadController` dynamic import wrappers in game definitions).
  const eagerControllerHits = [];
  for (const scriptUrlPath of routeMetrics.home.jsRequestPaths) {
    const cleanRel = scriptUrlPath.replace(/^\//, '');
    const diskPath = path.join(realOutDir, cleanRel);
    if (fs.existsSync(diskPath)) {
      const content = fs.readFileSync(diskPath, 'utf8');
      for (const symbol of [
        'MAX_SAMPLES_EXCEEDED',
        'RADIUS_TOO_SMALL',
        'generateFindCenterChallenge',
        'FIND_CENTER_INITIAL_KEYBOARD_AIM',
        'Bạn đã tìm đúng tâm tuyệt đối!',
        'Đang ẩn đồng hồ',
      ]) {
        if (content.includes(symbol)) {
          eagerControllerHits.push({ script: cleanRel, symbol });
        }
      }
    }
  }

  const cpus = os.cpus();
  const auditReport = {
    generatedAt: new Date().toISOString(),
    disclaimer:
      'Local Chromium headless measurements against 127.0.0.1 static HTTP server. Not real-user Core Web Vitals or Lighthouse/PageSpeed scores.',
    environment: {
      platform: process.platform,
      arch: process.arch,
      osRelease: os.release(),
      nodeVersion: process.version,
      cpuModel: cpus[0]?.model ?? 'unknown',
      cpuLogicalCores: cpus.length,
      totalMemoryMb: Math.round(os.totalmem() / (1024 * 1024)),
    },
    outInventory: assetInventory,
    routes: routeMetrics,
    eagerLoadingCheck: {
      eagerGameChunksOnHome,
      eagerControllerHits,
      pass:
        eagerGameChunksOnHome.length === 0 && eagerControllerHits.length === 0,
    },
  };

  fs.mkdirSync(path.dirname(metricsOutputPath), { recursive: true });
  fs.writeFileSync(
    metricsOutputPath,
    `${JSON.stringify(auditReport, null, 2)}\n`,
    'utf8',
  );

  const hasNetworkOrRuntimeFailure = Object.values(routeMetrics).some(
    (m) =>
      m.externalRequestCount > 0 ||
      m.failedRequestCount > 0 ||
      m.errorResponseCount > 0 ||
      m.pageErrorCount > 0 ||
      m.consoleErrorCount > 0,
  );

  process.stdout.write(
    `Static audit complete -> ${metricsOutputPath}\n` +
      `out/ total: ${assetInventory.totalFileCount} files, ${assetInventory.totalRawBytes} B raw (${assetInventory.totalGzipBytes} B gzip)\n` +
      `Home requests: ${routeMetrics.home.requestCount}, transferred: ${routeMetrics.home.totalTransferredBytes} B, median FCP: ${routeMetrics.home.medians.firstContentfulPaintMs} ms\n` +
      `Eager game chunks on home: ${eagerGameChunksOnHome.length}, controller hits: ${eagerControllerHits.length}\n`,
  );

  if (hasNetworkOrRuntimeFailure || !auditReport.eagerLoadingCheck.pass) {
    process.exit(1);
  }
}

main().catch((err) => {
  process.stderr.write(
    `Static audit error: ${err instanceof Error ? err.message : String(err)}\n`,
  );
  process.exit(1);
});
