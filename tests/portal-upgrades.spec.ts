import { test, expect } from '@playwright/test';

test.describe('Portal upgrades: Atmospheric default, Comfort A11y, Rising Bubbles modes, Errl/Avatar sync', () => {
  test('Comfort popover is always visible on / even when Phone is hidden and toggles A11y cleanly', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.body.classList.contains('errl-boot-ready'), { timeout: 15000 });

    await expect(page.locator('body')).toHaveClass(/errl-phone-hidden/);
    const trigger = page.locator('#errlComfortTrigger');
    await expect(trigger).toBeVisible();

    await trigger.click();
    await expect(page.locator('#errlComfortPanel')).toBeVisible();
    // No stray status text like "Normal colors restored." on initial open
    await expect(page.locator('#comfortLiveStatus')).toBeHidden();

    await page.locator('#comfortReduce').check();
    await expect(page.locator('body')).toHaveClass(/reduced-motion/);

    // Errl stays centered when Pause / Reduce Motion stops the float animation
    const box = await page.locator('#errl').boundingBox();
    const vp = page.viewportSize();
    expect(box).not.toBeNull();
    expect(vp).not.toBeNull();
    if (box && vp) {
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;
      expect(Math.abs(cx - vp.width / 2)).toBeLessThan(20);
      expect(Math.abs(cy - vp.height / 2)).toBeLessThan(20);
    }

    await page.locator('#comfortContrast').check();
    await expect(page.locator('html')).toHaveAttribute('data-errl-contrast', 'true');

    await page.locator('#comfortInvert').check();
    await expect(page.locator('html')).toHaveAttribute('data-ui-invert', 'true');
    // Unified invert lives on <html>, never duplicating body.invert-colors
    await expect(page.locator('body')).not.toHaveClass(/invert-colors/);

    // Direct jump from Comfort popover opens Errl Phone to HUD tab
    await page.locator('#comfortOpenPhoneSettings').click();
    await expect(page.locator('#errlPanel')).not.toHaveClass(/minimized/);
    await expect(page.locator('#errlPanel')).toHaveAttribute('data-active-tab', 'hud');
  });

  test('Atmospheric is the default and RB tab exposes Ambient, Drag & Fling, and Pop modes', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.goto('/?dev=1', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.body.classList.contains('errl-phone-unlocked'), { timeout: 15000 });

    await page.evaluate(() => {
      const panel = document.getElementById('errlPanel');
      if (panel?.classList.contains('minimized')) panel.click();
    });

    // Wait for defaults hydration
    await page.waitForTimeout(700);

    await page.locator('#panelTabs button[data-tab="rb"]').click();
    await expect(page.locator('#rbLabSubtabHost')).toBeVisible();
    await expect(page.locator('#rbLabMotionExtra')).toBeVisible();

    // Switch to Drag & Fling and Pop via the hidden sync shim
    await page.evaluate(() => {
      const sel = document.getElementById('rbInteractionMode') as HTMLSelectElement | null;
      if (sel) { sel.value = 'classic'; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    });
    const classicMode = await page.evaluate(() => (window as unknown as { errlRisingBubblesThree?: { getControls?: () => { interactionMode?: string } } }).errlRisingBubblesThree?.getControls?.()?.interactionMode);
    expect(classicMode).toBe('classic');

    await page.evaluate(() => {
      const sel = document.getElementById('rbInteractionMode') as HTMLSelectElement | null;
      if (sel) { sel.value = 'pop'; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    });
    const popMode = await page.evaluate(() => (window as unknown as { errlRisingBubblesThree?: { getControls?: () => { interactionMode?: string } } }).errlRisingBubblesThree?.getControls?.()?.interactionMode);
    expect(popMode).toBe('pop');

    // Verify Nav (now on Play row!) & BG & FX (under More) Atmospheric defaults
    await page.locator('#panelTabs button[data-tab="nav"]').click();
    await expect(page.locator('#navOrbitSpeed')).toHaveValue('0.55');
    await expect(page.locator('#navRadius')).toHaveValue('1.05');

    await page.locator('#panelTabsMoreToggle').click();
    await page.locator('#panelTabs button[data-tab="bg"]').click();
    await expect(page.locator('#vignetteToggle')).toBeChecked();
  });

  test('Errl Designer Full/Face toggle, ?mode=face deep-link & ErrlDesignSync preserve body and face', async ({ page }) => {
    await page.goto('/errl-designer/', { waitUntil: 'networkidle' });

    const roundTrip = await page.evaluate(async () => {
      const sync = (window as unknown as { ErrlDesignSync?: {
        fetchCanonicalFullErrlSvg: () => Promise<string | null>;
        extractFaceFromFullSvg: (svg: string) => { svg: string; avatarState: { layers: Array<{ id: string; color: string }> } } | null;
        mergeFaceIntoFullSvg: (full: string, opts: { avatarState: { layers: Array<{ id: string; color: string; finish: string; stroke: string; strokeWidth: number }>; accessory: string } }) => { svg: string } | null;
        hasFullBodyRegion: (svg: string) => boolean;
      } }).ErrlDesignSync;
      if (!sync) return { ok: false, reason: 'missing ErrlDesignSync' };
      const full = await sync.fetchCanonicalFullErrlSvg();
      if (!full) return { ok: false, reason: 'missing canonical svg' };

      // 1. Extract face from full Errl
      const extracted = sync.extractFaceFromFullSvg(full);
      if (!extracted) return { ok: false, reason: 'extract failed' };
      const extractedHasBody = sync.hasFullBodyRegion(extracted.svg);
      const extractedHasFace = extracted.svg.includes('region-face') && extracted.svg.includes('70 191 983 983');

      // 2. Merge custom Forum avatar face back onto full Errl
      const merged = sync.mergeFaceIntoFullSvg(full, {
        avatarState: {
          layers: [
            { id: 'face', color: '#ff00aa', finish: 'glow', stroke: '#34e1ff', strokeWidth: 8 },
            { id: 'eyeL', color: '#00ff95', finish: 'solid', stroke: '#ffffff', strokeWidth: 4 },
            { id: 'eyeR', color: '#00ff95', finish: 'solid', stroke: '#ffffff', strokeWidth: 4 },
            { id: 'mouth', color: '#ffe66d', finish: 'solid', stroke: '#ffffff', strokeWidth: 4 },
          ],
          accessory: 'halo',
        },
      });
      if (!merged) return { ok: false, reason: 'merge failed' };
      return {
        ok: true,
        extractedHasBody,
        extractedHasFace,
        layerCount: extracted.avatarState.layers.length,
        mergedHasBody: sync.hasFullBodyRegion(merged.svg),
        mergedHasCustomFace: merged.svg.includes('#ff00aa') && merged.svg.includes('#00ff95') && merged.svg.includes('errl-accessory-halo'),
      };
    });

    expect(roundTrip.ok).toBe(true);
    expect(roundTrip.extractedHasBody).toBe(false);
    expect(roundTrip.extractedHasFace).toBe(true);
    expect(roundTrip.layerCount).toBe(4);
    expect(roundTrip.mergedHasBody).toBe(true);
    expect(roundTrip.mergedHasCustomFace).toBe(true);

    // Check Full Errl / Face Avatar mode toggle inside Errl Designer iframe
    async function expectSquareFaceViewBox(svgLocator: ReturnType<typeof page.locator>) {
      await expect.poll(async () => {
        const vb = await svgLocator.getAttribute('viewBox');
        if (!vb) return null;
        const parts = vb.trim().split(/\s+/).map(Number);
        if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return null;
        const [, , w, h] = parts;
        return Math.abs(w - h) < 1 && w > 600 && w < 1600;
      }, { timeout: 10000 }).toBe(true);
    }

    const frame = page.frameLocator('iframe[src*="errl-designer.html"]');
    await expect(frame.locator('#modeFullErrl')).toBeVisible({ timeout: 15000 });
    await expect(frame.locator('#modeFaceAvatar')).toBeVisible();
    await frame.locator('#modeFaceAvatar').click();
    await expect(frame.locator('#modeFaceAvatar')).toHaveAttribute('aria-pressed', 'true');
    await expectSquareFaceViewBox(frame.locator('#pinSVG'));
    await frame.locator('#modeFullErrl').click();
    await expect(frame.locator('#modeFullErrl')).toHaveAttribute('aria-pressed', 'true');

    // Check ?mode=face boots directly into Face / Avatar view
    await page.goto('/errl-designer/?mode=face', { waitUntil: 'networkidle' });
    const faceFrame = page.frameLocator('iframe[src*="errl-designer.html"]');
    await expect(faceFrame.locator('#modeFaceAvatar')).toHaveAttribute('aria-pressed', 'true', { timeout: 15000 });
    await expectSquareFaceViewBox(faceFrame.locator('#pinSVG'));
  });
});
