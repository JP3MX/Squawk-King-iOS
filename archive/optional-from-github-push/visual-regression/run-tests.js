#!/usr/bin/env node
/**
 * JP3 Aviation — Visual Regression Test Suite
 *
 * Run:  node .visual-regression/run-tests.js
 *
 * What it does:
 *   1. Starts the production server (dist/index.cjs) on port 5001
 *   2. Screenshots every page at 1280×800
 *   3. Pixel-diffs each screenshot against the gold master in ./gold/
 *   4. Flags any page whose diff exceeds THRESHOLD (0.5%)
 *   5. Writes a JSON report to ./report.json
 *   6. Exits 1 (CI failure) if any priority page is flagged
 *
 * Priority pages (cockpit-critical — Slack alert on drift):
 *   dashboard, diagnostics, troubleshooter, logbook
 */

import { chromium }      from 'playwright';
import { PNG }           from 'pngjs';
import pixelmatch        from 'pixelmatch';
import fs                from 'fs';
import path              from 'path';
import { fileURLToPath } from 'url';
import { spawn }         from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ─── Config ───────────────────────────────────────────────────────────────────
const THRESHOLD   = 0.005;   // 0.5% pixel diff tolerance
const VIEWPORT    = { width: 1280, height: 800 };
const PORT        = 5001;    // use 5001 so it doesn't clash with dev server
const BASE_URL    = `http://127.0.0.1:${PORT}`;
const GOLD_DIR    = path.join(__dirname, 'gold');
const ACTUAL_DIR  = path.join(__dirname, 'actual');
const DIFF_DIR    = path.join(__dirname, 'diff');
const REPORT_PATH = path.join(__dirname, 'report.json');

const PRIORITY_PAGES = ['dashboard', 'diagnostics', 'troubleshooter', 'logbook'];

const ROUTES = [
  { name: 'landing',        hash: '/home',           waitMs: 1500 },
  { name: 'dashboard',      hash: '/dashboard',      waitMs: 2000 },
  { name: 'diagnostics',    hash: '/diagnostics',    waitMs: 1500 },
  { name: 'troubleshooter', hash: '/troubleshooter', waitMs: 1500 },
  { name: 'logbook',        hash: '/logbook',        waitMs: 1500 },
  { name: 'pricing',        hash: '/pricing',        waitMs: 1500 },
  { name: 'design-system',  hash: '/design-system',  waitMs: 1500 },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function readPng(filePath) {
  return new Promise((resolve, reject) => {
    fs.createReadStream(filePath)
      .pipe(new PNG())
      .on('parsed', function () { resolve(this); })
      .on('error', reject);
  });
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

// ─── Server management ────────────────────────────────────────────────────────
let serverProcess;

async function startServer() {
  console.log(`[server] Starting production server on port ${PORT}...`);
  const projectRoot = path.join(__dirname, '..');
  serverProcess = spawn(
    'node', ['dist/index.cjs'],
    {
      cwd: projectRoot,
      env: { ...process.env, PORT: String(PORT), NODE_ENV: 'production' },
      stdio: 'pipe',
    }
  );

  serverProcess.stderr.on('data', d => process.stderr.write(d));

  // Wait until the server is listening
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Server start timeout')), 20000);
    serverProcess.stdout.on('data', (data) => {
      const msg = data.toString();
      if (msg.includes('serving on port') || msg.includes('listening')) {
        clearTimeout(timeout);
        resolve();
      }
    });
  });

  await sleep(500);
  console.log(`[server] Ready at ${BASE_URL}`);
}

function stopServer() {
  if (serverProcess) {
    serverProcess.kill('SIGTERM');
    console.log('[server] Stopped.');
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  [ACTUAL_DIR, DIFF_DIR].forEach(d => fs.mkdirSync(d, { recursive: true }));

  await startServer();

  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const ctx     = await browser.newContext({ viewport: VIEWPORT });
  const page    = await ctx.newPage();

  const results = [];

  for (const route of ROUTES) {
    console.log(`\n[test] Capturing ${route.name}...`);
    const goldPath   = path.join(GOLD_DIR,   `${route.name}.png`);
    const actualPath = path.join(ACTUAL_DIR, `${route.name}.png`);
    const diffPath   = path.join(DIFF_DIR,   `${route.name}.png`);

    if (!fs.existsSync(goldPath)) {
      console.warn(`  ⚠ No gold master for "${route.name}" — skipping`);
      results.push({ name: route.name, status: 'skipped', reason: 'no-gold-master' });
      continue;
    }

    await page.goto(`${BASE_URL}/#${route.hash}`, { waitUntil: 'networkidle', timeout: 15000 });
    await page.waitForTimeout(route.waitMs);
    await page.screenshot({ path: actualPath });

    const [gold, actual] = await Promise.all([readPng(goldPath), readPng(actualPath)]);

    if (gold.width !== actual.width || gold.height !== actual.height) {
      console.warn(`  ⚠ Size mismatch: gold ${gold.width}x${gold.height} vs actual ${actual.width}x${actual.height}`);
    }

    const width    = Math.min(gold.width,  actual.width);
    const height   = Math.min(gold.height, actual.height);
    const diffPng  = new PNG({ width, height });

    const diffPixels = pixelmatch(
      gold.data, actual.data, diffPng.data,
      width, height,
      { threshold: 0.1, alpha: 0.1, diffColor: [255, 0, 0] }
    );

    const totalPixels = width * height;
    const diffPercent = diffPixels / totalPixels;
    const passed      = diffPercent <= THRESHOLD;
    const isPriority  = PRIORITY_PAGES.includes(route.name);

    fs.writeFileSync(diffPath, PNG.sync.write(diffPng));

    const result = {
      name:        route.name,
      status:      passed ? 'pass' : 'fail',
      diffPixels,
      totalPixels,
      diffPercent: +(diffPercent * 100).toFixed(3),
      threshold:   +(THRESHOLD * 100).toFixed(1),
      isPriority,
    };

    results.push(result);

    const icon        = passed ? '✅' : '❌';
    const priorityTag = isPriority ? ' [PRIORITY]' : '';
    console.log(
      `  ${icon} ${route.name}${priorityTag}: ${result.diffPercent}% diff` +
      ` (${diffPixels}/${totalPixels} px, threshold ${result.threshold}%)`
    );
  }

  await browser.close();
  stopServer();

  const failed         = results.filter(r => r.status === 'fail');
  const priorityFailed = failed.filter(r => r.isPriority);
  const passed         = results.filter(r => r.status === 'pass');

  const report = {
    timestamp: new Date().toISOString(),
    summary: {
      total:          results.length,
      passed:         passed.length,
      failed:         failed.length,
      priorityFailed: priorityFailed.length,
      overallStatus:  priorityFailed.length > 0 ? 'FAIL' : failed.length > 0 ? 'WARN' : 'PASS',
    },
    results,
  };

  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
  console.log(`\n[report] Written to ${REPORT_PATH}`);
  console.log(`[summary] ${report.summary.overallStatus}: ${passed.length} passed, ${failed.length} failed (${priorityFailed.length} priority)`);

  process.exit(priorityFailed.length > 0 ? 1 : 0);
}

main().catch(err => {
  console.error('[fatal]', err);
  if (serverProcess) serverProcess.kill('SIGTERM');
  process.exit(1);
});
