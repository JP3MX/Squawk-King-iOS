// Self-contained: starts server, takes screenshots, kills server
const { chromium } = require('playwright');
const http = require('http');
const { execSync, spawn } = require('child_process');
const path = require('path');

async function waitForServer(url, maxWait = 15000) {
  const start = Date.now();
  while (Date.now() - start < maxWait) {
    try {
      await new Promise((resolve, reject) => {
        const req = http.get(url, (res) => { resolve(res); });
        req.on('error', reject);
        req.setTimeout(1000);
      });
      return true;
    } catch (e) {
      await new Promise(r => setTimeout(r, 500));
    }
  }
  return false;
}

async function main() {
  // Start server
  console.log('Starting server...');
  const server = spawn('node', ['dist/index.cjs'], {
    cwd: '/home/user/workspace/jp3aviation',
    detached: false,
    stdio: 'pipe'
  });
  server.stderr.on('data', d => process.stderr.write(d));
  server.stdout.on('data', d => process.stderr.write(d));

  // Wait for server
  const ready = await waitForServer('http://localhost:5000/api/auth/me');
  if (!ready) {
    console.error('Server did not start');
    process.exit(1);
  }
  console.log('Server ready');

  // Launch browser
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 800 });

  try {
    // ── SCREENSHOT 1: Login page ──────────────────────────────
    await page.goto('http://localhost:5000/#/');
    await page.waitForTimeout(2500);
    
    // Handle intro video if present
    const hasVideo = await page.$('video') !== null;
    if (hasVideo) {
      console.log('Video overlay detected, waiting for it to finish or clicking to skip...');
      // Force video to end
      await page.evaluate(() => {
        const v = document.querySelector('video');
        if (v) { v.currentTime = v.duration || 999; v.dispatchEvent(new Event('ended')); }
      });
      await page.waitForTimeout(2000);
    }
    
    await page.screenshot({ path: '/tmp/qa_login_page.png' });
    console.log('LOGIN screenshot saved');

    // ── SCREENSHOT 2: Register tab ────────────────────────────
    // Click "Create Account" tab
    try {
      await page.click('text=Create Account');
      await page.waitForTimeout(400);
    } catch(e) {
      console.log('Create Account click failed:', e.message);
    }
    await page.screenshot({ path: '/tmp/qa_register_tab.png' });
    console.log('REGISTER TAB screenshot saved');

    // ── REGISTER a test user via UI ───────────────────────────
    const testEmail = `uiqa_${Date.now()}@test.com`;
    try {
      await page.fill('input[placeholder="Your name"]', 'QA Pilot');
    } catch(e) {
      await page.fill('input[placeholder*="name" i]', 'QA Pilot');
    }
    await page.fill('input[type="email"]', testEmail);
    const pwFields = await page.$$('input[type="password"]');
    await pwFields[0].fill('QaPass1234!');
    await pwFields[1].fill('QaPass1234!');
    
    await page.screenshot({ path: '/tmp/qa_register_filled.png' });
    console.log('REGISTER FILLED screenshot saved');
    
    await page.click('button[type="submit"]');
    await page.waitForTimeout(3000);
    
    const urlAfter = page.url();
    console.log('URL after register:', urlAfter);
    await page.screenshot({ path: '/tmp/qa_dashboard.png' });
    console.log('POST-REGISTER screenshot saved');
    
    // Check if navigated to dashboard
    if (urlAfter.includes('dashboard')) {
      console.log('✓ Register -> Dashboard navigation WORKS');
    } else {
      const text = await page.evaluate(() => document.body.innerText);
      console.log('Still on:', text.substring(0, 200));
    }

    // ── SCREENSHOT 3: Navigate to Logbook ────────────────────
    if (urlAfter.includes('dashboard')) {
      await page.goto('http://localhost:5000/#/logbook');
      await page.waitForTimeout(1500);
      await page.screenshot({ path: '/tmp/qa_logbook.png' });
      console.log('LOGBOOK screenshot saved');

      // ── SCREENSHOT 4: Troubleshooter ─────────────────────
      await page.goto('http://localhost:5000/#/troubleshooter');
      await page.waitForTimeout(1500);
      await page.screenshot({ path: '/tmp/qa_troubleshooter.png' });
      console.log('TROUBLESHOOTER screenshot saved');
    }

    // ── LOGIN page with login tab ─────────────────────────────
    // Logout first, then screenshot login page
    await page.goto('http://localhost:5000/#/');
    await page.waitForTimeout(1500);
    // If redirected to login, take screenshot
    await page.screenshot({ path: '/tmp/qa_login_logintab.png' });
    console.log('LOGIN TAB screenshot saved');

  } finally {
    await browser.close();
    server.kill();
    console.log('Done');
  }
}

main().catch(e => { console.error(e); process.exit(1); });
