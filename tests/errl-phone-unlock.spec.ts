import { test, expect } from '@playwright/test';

test.describe('Errl phone unlock', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.removeItem('errl_dev_unlock_v1');
      sessionStorage.setItem('errl_entered_v1', '1');
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => document.body.classList.contains('errl-scene-main'),
      { timeout: 15000 },
    );
    await page.waitForFunction(
      () => document.body.classList.contains('errl-scene-prewarm-ready'),
      { timeout: 20000 },
    );
  });

  test('Desktop long-press on Errl unlocks phone panel', async ({ page }) => {
    await expect(page.locator('body')).toHaveClass(/errl-phone-hidden/);

    await page.evaluate(async () => {
      const errl = document.getElementById('errl');
      if (!errl) throw new Error('missing #errl');
      const r = errl.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      document.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          clientX: cx,
          clientY: cy,
          pointerId: 1,
          pointerType: 'mouse',
          isPrimary: true,
        }),
      );
      await new Promise((resolve) => setTimeout(resolve, 900));
      document.dispatchEvent(
        new PointerEvent('pointerup', {
          bubbles: true,
          clientX: cx,
          clientY: cy,
          pointerId: 1,
          pointerType: 'mouse',
          isPrimary: true,
        }),
      );
    });

    await expect(page.locator('body')).toHaveClass(/errl-phone-unlocked/, { timeout: 5000 });
    const panel = page.locator('#errlPanel');
    await expect(panel).toBeVisible();

    // Open phone as a Guest (no ?dev=1, not signed in) and verify guest-gated tabs & unlock card
    await panel.click();
    await expect(panel).not.toHaveClass(/minimized/);
    await expect(panel).toHaveAttribute('data-access-tier', 'guest');
    await expect(panel.locator('.phone-app-tile:not([hidden])')).toHaveCount(4);
    await expect(panel.locator('#phoneGuestUnlockCard')).toBeVisible();
    await expect(panel.locator('#phoneDockIndicator')).toBeVisible();
  });
});
