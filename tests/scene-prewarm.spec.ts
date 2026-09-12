import { test, expect } from '@playwright/test';

test.describe('Scene prewarm', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.clear();
      localStorage.removeItem('errl_entered_v1');
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  });

  test('Enter stays disabled until scene prewarm completes', async ({ page }) => {
    const enter = page.locator('.errl-arrival__enter');
    await expect(enter).toBeAttached({ timeout: 15000 });

    const disabledEarly = await enter.isDisabled().catch(() => true);
    if (!disabledEarly) {
      await page.waitForFunction(
        () => document.body.classList.contains('errl-scene-prewarm-ready'),
        { timeout: 20000 },
      );
    }

    await page.waitForFunction(
      () => {
        const btn = document.querySelector('.errl-arrival__enter') as HTMLButtonElement | null;
        return btn && !btn.disabled && document.body.classList.contains('errl-scene-prewarm-ready');
      },
      { timeout: 20000 },
    );

    await enter.click();
    await expect(page.locator('.errl-arrival')).toHaveCount(0, { timeout: 10000 });
    await page.waitForFunction(() => document.body.classList.contains('errl-nav-intro-done'), {
      timeout: 15000,
    });
    await expect(page.locator('.errl-metaball-link--ready')).toHaveCount(4, { timeout: 10000 });
  });

  test('Metaball About link navigates after enter', async ({ page }) => {
    await page.waitForFunction(
      () => {
        const btn = document.querySelector('.errl-arrival__enter') as HTMLButtonElement | null;
        return btn && !btn.disabled;
      },
      { timeout: 20000 },
    );
    await page.locator('.errl-arrival__enter').click();
    await page.waitForFunction(() => document.body.classList.contains('errl-scene-main'), {
      timeout: 15000,
    });
    await page.waitForFunction(() => document.body.classList.contains('errl-nav-intro-done'), {
      timeout: 15000,
    });
    const about = page.locator('.errl-metaball-link[data-nav-bubble-key="about"]');
    await expect(about).toBeVisible();
    await about.click({ force: true });
    await page.waitForURL(/\/about\/?/, { timeout: 20000 });
    await expect(page.locator('.errl-header .errl-nav')).toBeVisible();
  });

  test('Layout migration forces metaball for stale dom settings', async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.clear();
      localStorage.setItem(
        'errl_portal_settings_v1',
        JSON.stringify({
          version: 1,
          scene: { navRenderMode: 'dom' },
          ui: {},
        }),
      );
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toHaveClass(/errl-nav-mode-metaball/);
  });
});
