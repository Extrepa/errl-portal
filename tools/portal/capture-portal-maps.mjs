#!/usr/bin/env node
/**
 * Captures auto-labeled UI map screenshots using `?inspect=1` and Playwright.
 * Output: docs/reference/maps/*.png
 *
 * Usage:
 *   npm run portal:map-shots
 * (Requires dev server running on http://127.0.0.1:5174, or pass BASE_URL=...)
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5174';
const OUT_DIR = path.resolve(process.cwd(), 'docs/reference/maps');
fs.mkdirSync(OUT_DIR, { recursive: true });

const SHOTS = [
  { name: 'landing-desktop.png', url: '/?dev=1&inspect=1', viewport: { width: 1280, height: 800 } },
  { name: 'landing-mobile.png', url: '/?dev=1&inspect=1', viewport: { width: 390, height: 844 } },
  { name: 'errl-designer.png', url: '/errl-designer/?inspect=1', viewport: { width: 1280, height: 800 } },
  { name: 'gallery.png', url: '/gallery/?inspect=1', viewport: { width: 1280, height: 800 } },
  { name: 'studio.png', url: '/studio/?inspect=1', viewport: { width: 1280, height: 800 } },
];

const browser = await chromium.launch();
try {
  for (const shot of SHOTS) {
    const context = await browser.newContext({ viewport: shot.viewport });
    const page = await context.newPage();
    await page.goto(`${BASE_URL}${shot.url}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    const outPath = path.join(OUT_DIR, shot.name);
    await page.screenshot({ path: outPath, fullPage: false });
    console.log(`Saved ${path.relative(process.cwd(), outPath)}`);
    await context.close();
  }
} finally {
  await browser.close();
}
