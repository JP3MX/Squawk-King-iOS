#!/usr/bin/env node
/**
 * JP3 Aviation — Gold Master Promoter
 *
 * Run this ONLY when you have intentionally changed the visual design
 * and want to accept the new screenshots as the new gold master reference.
 *
 * Usage:
 *   node .visual-regression/promote-to-gold.js             # promote all pages
 *   node .visual-regression/promote-to-gold.js dashboard   # promote one page
 *
 * After promoting, commit the updated gold/ images:
 *   git add .visual-regression/gold/
 *   git commit -m "chore: update gold masters [intentional]"
 */

import fs   from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const GOLD_DIR   = path.join(__dirname, 'gold');
const ACTUAL_DIR = path.join(__dirname, 'actual');

const target = process.argv[2];

if (!fs.existsSync(ACTUAL_DIR)) {
  console.error('No actual/ directory found. Run the test suite first:');
  console.error('  node .visual-regression/run-tests.js');
  process.exit(1);
}

const actuals  = fs.readdirSync(ACTUAL_DIR).filter(f => f.endsWith('.png'));
let promoted   = 0;

for (const file of actuals) {
  const pageName = file.replace('.png', '');
  if (target && pageName !== target) continue;

  const src  = path.join(ACTUAL_DIR, file);
  const dest = path.join(GOLD_DIR, file);
  fs.copyFileSync(src, dest);
  console.log(`✓ Promoted: ${pageName}`);
  promoted++;
}

if (promoted === 0) {
  console.warn('No screenshots promoted.');
  if (target) console.warn(`Page "${target}" not found in actual/ — check the page name.`);
} else {
  console.log(`\n${promoted} page(s) promoted to gold master.`);
  console.log('Next: git add .visual-regression/gold/ && git commit -m "chore: update gold masters [intentional]"');
}
