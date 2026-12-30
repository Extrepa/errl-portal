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

    // Verify slower 0.45 default riseSpeed & gentle Avoid Errl toggle + conditional strength slider
    const initLab = await page.evaluate(() => (window as unknown as { errlBubbleLab?: { getConfig?: () => { riseSpeed?: number; avoidErrl?: boolean; avoidErrlStrength?: number } } }).errlBubbleLab?.getConfig?.());
    expect(initLab?.riseSpeed).toBe(0.45);
    expect(initLab?.avoidErrl).toBe(true);
    expect(initLab?.avoidErrlStrength).toBe(0.35);

    await page.locator('#panelTabs button[data-tab="rb"]').click();
    const ptrSummary = page.locator('#rbLabMotionExtra button.phone-reveal-acc__head').filter({ hasText: 'Pointer, Ripples & Errl' });
    await expect(ptrSummary).toBeVisible();
    await ptrSummary.click();
    const avoidRow = page.locator('#rbLabMotionExtra label').filter({ hasText: 'Avoid Errl' });
    const avoidCb = avoidRow.locator('input[type="checkbox"]');
    await expect(avoidCb).toBeChecked();
    await expect(page.locator('#rbLabMotionExtra .phone-anim-row__label').filter({ hasText: 'Avoid Strength' })).toBeVisible();
    await avoidCb.uncheck();
    expect(await page.evaluate(() => (window as unknown as { errlBubbleLab?: { getConfig?: () => { avoidErrl?: boolean } } }).errlBubbleLab?.getConfig?.()?.avoidErrl)).toBe(false);
    await expect(page.locator('#rbLabMotionExtra .phone-anim-row__label').filter({ hasText: 'Avoid Strength' })).toHaveCount(0);
    await avoidCb.check();
    await expect(page.locator('#rbLabMotionExtra .phone-anim-row__label').filter({ hasText: 'Avoid Strength' })).toBeVisible();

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

  test('Draft-until-Save reverts unsaved tweaks on reload and persists after clicking Save', async ({ page }) => {
    await page.addInitScript(() => {
      sessionStorage.clear();
    });
    await page.goto('/?dev=1', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.body.classList.contains('errl-phone-unlocked'), { timeout: 15000 });
    await page.evaluate(() => {
      localStorage.removeItem('errl_portal_settings_v1');
      const panel = document.getElementById('errlPanel');
      if (panel?.classList.contains('minimized')) panel.click();
    });
    await page.waitForTimeout(750);
    await expect(page.locator('#phoneQuickSaveBtn')).not.toHaveClass(/is-dirty/);

    // Pick Oil Rain in Quick Play without clicking Save
    await page.locator('[data-home-bubble-mode="rain"]').click();
    await expect(page.locator('#phoneQuickSaveBtn')).toHaveClass(/is-dirty/);
    const liveMode = await page.evaluate(() => (window as unknown as { errlBubbleLab?: { getConfig?: () => { interaction?: string } } }).errlBubbleLab?.getConfig?.()?.interaction);
    expect(liveMode).toBe('rain');
    const storedBeforeSave = await page.evaluate(() => localStorage.getItem('errl_portal_settings_v1'));
    expect(storedBeforeSave).toBeNull();

    // Reload without saving → reverts to default 'ambient' and Save is clean
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.body.classList.contains('errl-phone-unlocked'), { timeout: 15000 });
    await page.waitForTimeout(750);
    await expect(page.locator('#phoneQuickSaveBtn')).not.toHaveClass(/is-dirty/);
    const revertedMode = await page.evaluate(() => (window as unknown as { errlBubbleLab?: { getConfig?: () => { interaction?: string } } }).errlBubbleLab?.getConfig?.()?.interaction);
    expect(revertedMode).toBe('ambient');

    // Now pick Zero-G AND click Save → persists across reload
    await page.evaluate(() => {
      const panel = document.getElementById('errlPanel');
      if (panel?.classList.contains('minimized')) panel.click();
    });
    await page.locator('[data-home-bubble-mode="zero-g"]').click();
    await page.locator('#phoneQuickSaveBtn').click();
    await page.waitForTimeout(250);
    await expect(page.locator('#phoneQuickSaveBtn')).not.toHaveClass(/is-dirty/);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.body.classList.contains('errl-phone-unlocked'), { timeout: 15000 });
    await page.waitForTimeout(500);
    const savedMode = await page.evaluate(() => (window as unknown as { errlBubbleLab?: { getConfig?: () => { interaction?: string } } }).errlBubbleLab?.getConfig?.()?.interaction);
    expect(savedMode).toBe('zero-g');
  });

  test('Paint tab rename, Home Explore cards, Scroll Orbit across modes, Profile tray Alerts/Updates/Docs & Dev tools work', async ({ page }) => {
    await page.route('https://forum.errl.wtf/api/auth/me', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: {
            id: 'u-admin',
            username: 'DripGoblin',
            role: 'admin',
            avatarUrl: 'https://forum.errl.wtf/api/avatar/u-admin.svg',
            uiColorMode: 0,
            uiBorderColor: '#34e1ff',
            uiInvertColors: false,
            usernameColorIndex: 0,
            unreadNotifications: 1,
          },
        }),
      }),
    );
    await page.route('https://forum.errl.wtf/api/notifications', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          unreadCount: 1,
          items: [
            { id: 'n1', type: 'like', actor_username: 'NeonFox', target_type: 'post', target_id: 'p1', target_post_category: 'art', read_at: null, created_at: Date.now() - 60000 },
          ],
        }),
      }),
    );

    await page.goto('/?dev=1&pulse=1', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.body.classList.contains('errl-phone-unlocked'), { timeout: 15000 });
    await page.evaluate(() => {
      const panel = document.getElementById('errlPanel');
      if (panel?.classList.contains('minimized')) panel.click();
    });

    // Home tab ordered: Explanation first -> Quick Play -> Go Deeper (no duplicate Explore cards) + Paint tab
    await expect(page.locator('.phone-home__explore-card')).toHaveCount(0);
    await expect(page.locator('.phone-home__intro')).toBeVisible();
    await expect(page.locator('.phone-home__deeper')).toBeVisible();
    await expect(page.locator('#panelTabs button[data-tab="paint"]')).toContainText('Paint');
    await page.locator('#panelTabs button[data-tab="paint"]').click();
    await expect(page.locator('#errlPanel')).toHaveAttribute('data-active-tab', 'paint');

    // Legacy 'pin' alias opens Paint tab
    await page.evaluate(() => (window as unknown as { __errlPhoneActivateTab?: (k: string) => void }).__errlPhoneActivateTab?.('pin'));
    await expect(page.locator('#errlPanel')).toHaveAttribute('data-active-tab', 'paint');

    // Profile tray shows Drip Warden badge, Alerts, Updates, Docs & Admin default box
    await page.locator('#phoneProfileToggle').click();
    const tray = page.locator('#phoneProfileTray');
    await expect(tray).toContainText('Drip Warden');
    await expect(tray.locator('#phoneProfileAdminBox')).toBeVisible();
    await tray.locator('#phoneProfileAlertsToggle').click();
    await expect(tray.locator('#phoneProfileAlerts')).toContainText('NeonFox liked your post');
    await tray.locator('#phoneProfileUpdatesToggle').click();
    await expect(tray.locator('#phoneProfileUpdates')).toBeVisible();
    await tray.locator('#phoneProfileInfoToggle').click();
    await expect(tray.locator('#phoneProfileInfo')).toContainText('Draft vs Save');
    await page.locator('#phoneProfileToggle').click();

    // Scroll Orbit responds to wheel events outside #errlPanel and stops at 0
    await page.mouse.move(120, 120);
    await page.mouse.wheel(0, 240);
    await page.waitForTimeout(250);
    const angleAfter = await page.evaluate(() => (window as unknown as { errlSceneScroll?: { getState?: () => { angleOffsetDeg?: number } } }).errlSceneScroll?.getState?.()?.angleOffsetDeg ?? 0);
    expect(Math.abs(angleAfter)).toBeGreaterThan(0.5);

    // Dev tab detects Drip Warden admin session, unhides admin box, and toggles layers cleanly
    await page.locator('#panelTabsMoreToggle').click();
    await page.locator('#panelTabs button[data-tab="dev"]').click();
    await expect(page.locator('#devEcosystemStatus')).toContainText('Drip Warden');
    await expect(page.locator('#devAdminDefaultControls')).toBeVisible();
    await page.locator('#devDbgParticlesToggle').uncheck();
    await expect(page.locator('#bgParticles')).toBeHidden();
    await page.locator('#devDbgParticlesToggle').check();
    await expect(page.locator('#bgParticles')).toBeVisible();
    await page.locator('#devDbgBubblesToggle').uncheck();
    await expect(page.locator('#riseBubbles')).toBeHidden();
    await page.locator('#devDbgBubblesToggle').check();
    await expect(page.locator('#riseBubbles')).toBeVisible();
    await page.locator('#devDprCapSelect').selectOption('1');
    expect(await page.evaluate(() => (window as unknown as { errlDebug?: { config?: () => { dprCap?: number } } }).errlDebug?.config?.()?.dprCap)).toBe(1);
  });

  test('Mobile slider scroll-safe lock guards sliders at 390x844 and stays unlocked on desktop', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/?dev=1', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#errlPanel');

    // Open Errl Phone & navigate to Bubbles > Motion
    await page.evaluate(() => {
      const panel = document.getElementById('errlPanel');
      if (panel && panel.classList.contains('minimized')) panel.click();
    });
    const panel = page.locator('#errlPanel');
    await expect(panel).not.toHaveClass(/minimized/);
    await expect(panel).toHaveAttribute('data-slider-lock-active', '1');

    // Quick Play card locks top mode/preset buttons as well as sliders on mobile (Option A)
    const quickCard = panel.locator('.phone-home__control-card');
    await expect(quickCard).toHaveAttribute('data-slider-lock-group', '1');
    await expect(quickCard).not.toHaveAttribute('data-slider-group-unlocked', '1');
    const rainBtn = quickCard.locator('[data-home-bubble-mode="rain"]');
    const portalPresetBtn = quickCard.locator('[data-home-preset="portal"]');
    expect(await rainBtn.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
    expect(await portalPresetBtn.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');

    await quickCard.locator('[data-slider-lock-toggle]').click();
    await expect(quickCard).toHaveAttribute('data-slider-group-unlocked', '1');
    expect(await rainBtn.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('auto');
    await rainBtn.click();
    await expect(page.locator('#phoneHomeBubbleModeDesc')).toContainText('oil-rain');
    await portalPresetBtn.click();
    await expect(page.locator('#phoneHomePresetDesc')).toContainText('Classic orbital');

    await page.locator('#panelTabs button[data-tab="rb"]').click();
    await expect(panel).toHaveAttribute('data-active-tab', 'rb');

    const motionCard = page.locator('#rbLabMotionExtra .phone-card').first();
    await expect(motionCard).toHaveAttribute('data-slider-lock-group', '1');
    await expect(motionCard).not.toHaveAttribute('data-slider-group-unlocked', '1');

    const firstSlider = motionCard.locator('input[type="range"]').first();
    const lockedPe = await firstSlider.evaluate((el) => getComputedStyle(el).pointerEvents);
    expect(lockedPe).toBe('none');

    // Clicking the card's Edit pill unlocks the whole section
    await motionCard.locator('[data-slider-lock-toggle]').click();
    await expect(motionCard).toHaveAttribute('data-slider-group-unlocked', '1');
    const unlockedPe = await firstSlider.evaluate((el) => getComputedStyle(el).pointerEvents);
    expect(unlockedPe).toBe('auto');

    // Switching tabs re-locks automatically
    await page.locator('#panelTabs button[data-tab="nav"]').click();
    await page.locator('#panelTabs button[data-tab="rb"]').click();
    await expect(motionCard).not.toHaveAttribute('data-slider-group-unlocked', '1');

    // Clean tap/click on a locked slider row also unlocks the whole section
    await motionCard.locator('.phone-anim-row').first().click();
    await expect(motionCard).toHaveAttribute('data-slider-group-unlocked', '1');

    // Desktop viewport (fine pointer > 640px) stays unlocked by default
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(100);
    await expect(panel).not.toHaveAttribute('data-slider-lock-active', '1');
    const desktopPe = await firstSlider.evaluate((el) => getComputedStyle(el).pointerEvents);
    expect(desktopPe).toBe('auto');
  });

  test('Hovering #errl-browse-open opens quick-jump Portal menu and clicking opens full drawer', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/gallery/', { waitUntil: 'domcontentloaded' });
    const browseBtn = page.locator('#errl-browse-open');
    await expect(browseBtn).toBeVisible({ timeout: 15000 });

    const quickMenu = page.locator('#errl-browse-quick-menu');
    await expect(quickMenu).toBeHidden();

    await browseBtn.hover();
    await expect(quickMenu).toBeVisible({ timeout: 2000 });

    for (const label of ['Home', 'Gallery', 'Studio', 'About', 'Errl Designer']) {
      await expect(quickMenu.getByRole('link', { name: label, exact: true })).toBeVisible();
    }
    for (const label of ['Forum Home ↗', 'Forum Feed ↗']) {
      await expect(quickMenu.getByRole('link', { name: label, exact: true })).toBeVisible();
    }
    await expect(quickMenu.getByRole('link', { name: 'Gallery', exact: true })).toHaveAttribute('aria-current', 'page');

    await browseBtn.click();
    await expect(quickMenu).toBeHidden();
    await expect(page.locator('#errl-browse-drawer')).toHaveAttribute('open', '');
  });
});
