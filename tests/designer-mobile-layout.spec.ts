import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test, expect } from '@playwright/test';

const SHOT = path.join(os.tmpdir(), 'errl-designer-layout-shots');
fs.mkdirSync(SHOT, { recursive: true });

async function boxOf(page: any, selector: string) {
  return page.evaluate((sel: string) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
  }, selector);
}

test('full designer: stage left, controls right at every width', async ({ page }) => {
  for (const vp of [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(vp);
    await page.goto('/errl-designer/', { waitUntil: 'networkidle' });
    const frame = page.frameLocator('iframe[src*="errl-designer.html"]');
    await expect(frame.locator('#modeFullErrl')).toBeVisible({ timeout: 15000 });
    const stage = await frame.locator('.stage').evaluate((el: any) => {
      const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right };
    });
    const panel = await frame.locator('#leftPanel').evaluate((el: any) => {
      const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right };
    });
    console.log(`full designer ${vp.width}x${vp.height} stage=${JSON.stringify(stage)} panel=${JSON.stringify(panel)}`);
    // Left-to-right at every width: stage on the left, controls on the right.
    expect(stage.x).toBeLessThan(panel.x);
    expect(stage.right).toBeLessThanOrEqual(panel.x + 1);
    expect(Math.abs(stage.y - panel.y)).toBeLessThanOrEqual(2);
    expect(panel.width).toBeGreaterThan(140);
    if (vp.width === 390) await page.screenshot({ path: `${SHOT}/full-designer-390.png` });
    if (vp.width === 1440) await page.screenshot({ path: `${SHOT}/full-designer-1440.png` });
  }
});

test('full designer desktop: dragging the splitter left widens the right-hand controls', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/errl-designer/', { waitUntil: 'networkidle' });
  const frame = page.frameLocator('iframe[src*="errl-designer.html"]');
  await expect(frame.locator('#modeFullErrl')).toBeVisible({ timeout: 15000 });
  const before = await frame.locator('#leftPanel').evaluate((el: any) => el.getBoundingClientRect().width);
  const splitterBox = await frame.locator('#splitter').boundingBox();
  expect(splitterBox).not.toBeNull();
  const cx = splitterBox!.x + splitterBox!.width / 2;
  const cy = splitterBox!.y + splitterBox!.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx - 80, cy, { steps: 8 });
  await page.mouse.up();
  const after = await frame.locator('#leftPanel').evaluate((el: any) => el.getBoundingClientRect().width);
  console.log(`splitter drag: panel width ${before} -> ${after}`);
  expect(after).toBeGreaterThan(before + 60);
});

test('pin widget: split stays left-to-right at 390x844; region panel is a right sheet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/studio/pin-widget/ErrlPin.Widget/designer.html', { waitUntil: 'networkidle' });
  await expect(page.locator('#splitBtn')).toBeVisible({ timeout: 15000 });
  await page.locator('#splitBtn').click();
  await expect(page.locator('#pinCard')).toHaveClass(/is-split/);
  await page.waitForTimeout(400); // ctx slide-in
  const stage = await boxOf(page, '.stage');
  const ctx = await boxOf(page, '#ctx');
  console.log(`pin split 390 stage=${JSON.stringify(stage)} ctx=${JSON.stringify(ctx)}`);
  expect(stage).not.toBeNull();
  expect(ctx).not.toBeNull();
  expect(stage!.x).toBeLessThan(ctx!.x);
  expect(stage!.right).toBeLessThanOrEqual(ctx!.x + 1);
  expect(ctx!.width).toBeLessThan(390);
  expect(ctx!.width).toBeGreaterThan(150);
  await page.screenshot({ path: `${SHOT}/pin-widget-split-390.png` });

  // Non-split: tapping a region chip opens the panel on the right, not full-width.
  await page.locator('#splitBtn').click();
  await page.locator('#ctxClose').click(); // close the split panel so the dock is reachable
  await page.waitForTimeout(400);
  await page.locator('[data-pin-region="face"]').click();
  await page.waitForTimeout(400);
  const ctx2 = await boxOf(page, '#ctx');
  console.log(`pin ctx sheet 390 ctx=${JSON.stringify(ctx2)}`);
  expect(ctx2).not.toBeNull();
  expect(ctx2!.width).toBeLessThan(390);
  expect(ctx2!.x).toBeGreaterThan(100); // right-hand sheet, stage visible on the left
  await page.screenshot({ path: `${SHOT}/pin-widget-ctx-390.png` });
});

test('pin widget: split stacks again below 360px (phone at smallest size)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/studio/pin-widget/ErrlPin.Widget/designer.html', { waitUntil: 'networkidle' });
  await expect(page.locator('#splitBtn')).toBeVisible({ timeout: 15000 });
  await page.locator('#splitBtn').click();
  await expect(page.locator('#pinCard')).toHaveClass(/is-split/);
  await page.waitForTimeout(400);
  const stage = await boxOf(page, '.stage');
  const ctx = await boxOf(page, '#ctx');
  console.log(`pin split 320 stage=${JSON.stringify(stage)} ctx=${JSON.stringify(ctx)}`);
  expect(stage).not.toBeNull();
  expect(ctx).not.toBeNull();
  expect(ctx!.x).toBeLessThanOrEqual(1); // full-width below the stage
  expect(ctx!.y).toBeGreaterThan(stage!.y);
  expect(ctx!.width).toBeGreaterThan(280);
});
