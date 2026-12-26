import { test, expect } from '@playwright/test';

test.describe('Landing defaults & Scene opt-in', () => {
  test('Default landing loads directly into classic DOM nav without Enter overlay', async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.clear();
      localStorage.removeItem('errl_portal_settings_v1');
      localStorage.removeItem('errl_dev_unlock_v1');
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('body')).toHaveClass(/errl-nav-mode-dom/);
    await expect(page.locator('body')).toHaveClass(/errl-scene-main/);
    await expect(page.locator('body')).toHaveClass(/errl-phone-hidden/);
    await expect(page.locator('.errl-arrival')).toHaveCount(0);

    await page.waitForFunction(
      () => document.body.classList.contains('errl-layout-ready'),
      { timeout: 15000 },
    );
    const about = page.locator('#navOrbit .bubble[data-nav-bubble-key="about"], #navOrbitBehind .bubble[data-nav-bubble-key="about"]').first();
    await expect(about).toBeVisible({ timeout: 10000 });
    await about.click({ force: true });
    await page.waitForURL(/\/about\/?/, { timeout: 20000 });
    await expect(page.locator('.errl-header .errl-nav')).toBeVisible();
  });

  test('Stale metaball settings in localStorage always coerce back to dom default', async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.clear();
      localStorage.setItem(
        'errl_portal_settings_v1',
        JSON.stringify({
          version: 3,
          scene: { navRenderMode: 'metaball', preset: 'metaball' },
          ui: {},
        }),
      );
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toHaveClass(/errl-nav-mode-dom/);
    await expect(page.locator('body')).not.toHaveClass(/errl-nav-mode-metaball/);
  });

  test('Legacy ?intro=1 bypasses retired Arrival overlay and loads main scene', async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.clear();
    });
    await page.goto('/?intro=1', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('body')).toHaveClass(/errl-scene-main/);
    await expect(page.locator('.errl-arrival')).toHaveCount(0);
    await page.waitForFunction(() => document.body.classList.contains('errl-nav-intro-done'), {
      timeout: 15000,
    });
    await expect(page.locator('#navOrbit .bubble, #navOrbitBehind .bubble')).toHaveCount(4, { timeout: 10000 });
  });

  test('Phone Scene tab exposes Atmospheric/Portal presets without retired intro or metaball controls', async ({ page }) => {
    await page.goto('/?dev=1', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.body.classList.contains('errl-phone-unlocked'), {
      timeout: 15000,
    });

    await page.evaluate(() => {
      const panel = document.getElementById('errlPanel');
      if (panel?.classList.contains('minimized')) panel.click();
    });
    await page.locator('#panelTabsMoreToggle').click();
    const sceneTab = page.locator('#panelTabs button[data-tab="scene"]');
    await sceneTab.click();

    await expect(page.locator('#scenePresetAtmospheric')).toBeVisible();
    await expect(page.locator('#scenePresetPortal')).toBeVisible();
    await expect(page.locator('#scenePreviewIntro')).toHaveCount(0);
    await expect(page.locator('#sceneNavModeMetaball')).toHaveCount(0);
    await expect(page.locator('#scenePresetMetaball')).toHaveCount(0);
  });
});
