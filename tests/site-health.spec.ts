import { test, expect, type Page } from '@playwright/test';

const DESKTOP_ROUTES = [
  '/',
  '/?dev=1',
  '/?scene3d=1',
  '/forum/',
  '/about/',
  '/gallery/',
  '/studio/',
  '/studio/shape-madness/',
  '/studio/math-lab/',
  '/studio/limewire-simulator/',
  '/studio/svg-colorer/',
  '/design/',
  '/chat/',
  '/fx/metaball-lab/',
  '/fx/hue-examples.html',
  '/assets/',
  '/pin-designer/',
  '/pin-designer-face-only/',
];

const MOBILE_ROUTES = [
  '/',
  '/forum/',
  '/about/',
  '/gallery/',
  '/studio/',
  '/studio/shape-madness/',
  '/studio/math-lab/',
  '/assets/',
  '/design/',
  '/chat/',
  '/pin-designer/',
  '/pin-designer-face-only/',
];

async function collectHealth(page: Page, route: string, viewport: { width: number; height: number }) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedSameOrigin: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      // Ignore third-party font failures if running offline
      if (text.includes('fonts.googleapis.com') || text.includes('fonts.gstatic.com')) return;
      consoleErrors.push(text);
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  page.on('response', (res) => {
    const url = res.url();
    if (res.status() >= 400 && (url.startsWith('http://127.0.0.1') || url.startsWith('https://errl.wtf'))) {
      failedSameOrigin.push(`${res.status()} ${url}`);
    }
  });

  await page.setViewportSize(viewport);
  const response = await page.goto(route, { waitUntil: 'networkidle', timeout: 30000 }).catch(async () => {
    return page.goto(route, { waitUntil: 'load', timeout: 30000 });
  });
  await page.waitForTimeout(800);

  const status = response?.status() ?? 0;
  const checks = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('img'));
    const brokenImages = imgs
      .filter((img) => img.complete && img.naturalWidth === 0)
      .map((img) => img.getAttribute('src') || '(no src)');
    const externalForumLinks = Array.from(document.querySelectorAll('a[href*="forum.errl.wtf"]')).map((a) =>
      a.getAttribute('href'),
    );
    const overflow = Math.round(document.documentElement.scrollWidth - window.innerWidth);
    return {
      title: document.title,
      brokenImages,
      externalForumLinks,
      overflow,
    };
  });

  return { status, consoleErrors, pageErrors, failedSameOrigin, ...checks };
}

test.describe('Site health across desktop routes', () => {
  for (const route of DESKTOP_ROUTES) {
    test(`desktop ${route}`, async ({ page }) => {
      const report = await collectHealth(page, route, { width: 1440, height: 900 });
      expect(report.status, `HTTP status for ${route}`).toBeLessThan(400);
      expect(report.failedSameOrigin, `same-origin >=400 on ${route}`).toEqual([]);
      expect(report.pageErrors, `page errors on ${route}`).toEqual([]);
      expect(report.consoleErrors, `console errors on ${route}`).toEqual([]);
      expect(report.brokenImages, `broken images on ${route}`).toEqual([]);
      expect(report.externalForumLinks, `external forum.errl.wtf links on ${route}`).toEqual([]);
      expect(report.overflow, `horizontal overflow on ${route}`).toBeLessThanOrEqual(2);
    });
  }
});

test.describe('Mobile overflow checks', () => {
  for (const route of MOBILE_ROUTES) {
    test(`mobile ${route}`, async ({ page }) => {
      const report = await collectHealth(page, route, { width: 390, height: 844 });
      expect(report.status).toBeLessThan(400);
      expect(report.pageErrors).toEqual([]);
      expect(report.overflow, `mobile horizontal overflow on ${route}`).toBeLessThanOrEqual(2);
    });
  }
});

test.describe('Forum reroute and Studio -> Shape Madness', () => {
  test('Forum bubble on homepage navigates to internal /forum/ status page', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const forumBubble = page.locator('.nav-orbit a.bubble[href="/forum/"]').first();
    await expect(forumBubble).toBeVisible();
    await forumBubble.evaluate((el) => (el as HTMLAnchorElement).click());
    await page.waitForURL(/\/forum\/?$/);
    await expect(page.locator('h1')).toContainText(/Forum/i);
    await expect(page.locator('body')).toContainText(/Currently in Progress/i);
  });

  test('Studio separates Tools vs Resources and Shape Madness renders live demo iframes', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/studio/', { waitUntil: 'networkidle' });
    await expect(page.locator('#studio-tools-heading')).toContainText(/Interactive Tools/i);
    await expect(page.locator('#studio-resources-heading')).toContainText(/Site Elements/i);
    await expect(page.locator('a[href="/studio/math-lab/"]').first()).toBeVisible();
    await expect(page.locator('a[href="/studio/svg-colorer/"]').first()).toBeVisible();
    await expect(page.locator('a[href="/assets/"]').first()).toBeVisible();

    const shapeLink = page.locator('a[href="/studio/shape-madness/"]').first();
    await expect(shapeLink).toBeVisible();

    await shapeLink.click();
    await page.waitForURL(/\/studio\/shape-madness\/?$/);
    await page.waitForSelector('#sections-container .section', { timeout: 15000 });

    const sectionCount = await page.locator('#sections-container .section').count();
    expect(sectionCount).toBeGreaterThanOrEqual(30);

    // Wait for first lazy iframe to load real content (not homepage fallback)
    await page.waitForSelector('#sections-container .section iframe', { timeout: 15000 });
    await page.waitForTimeout(1200);

    const frameCheck = await page.evaluate(() => {
      const iframes = Array.from(document.querySelectorAll<HTMLIFrameElement>('#sections-container .section iframe')).slice(0, 3);
      return iframes.map((frame) => {
        const doc = frame.contentDocument;
        const title = doc?.title ?? '';
        const bodyLen = doc?.body?.innerHTML?.trim().length ?? 0;
        return { src: frame.getAttribute('src'), title, bodyLen };
      });
    });

    expect(frameCheck.length).toBeGreaterThan(0);
    for (const f of frameCheck) {
      expect(f.bodyLen, `iframe ${f.src} should have non-empty body`).toBeGreaterThan(20);
      expect(f.title, `iframe ${f.src} should not fall back to homepage`).not.toMatch(/Errl Portal/i);
    }

    // Search filter works
    await page.fill('#searchInput', 'Hyperspace');
    await page.waitForTimeout(300);
    const filteredCount = await page.locator('#sections-container .section').count();
    expect(filteredCount).toBeGreaterThan(0);
    expect(filteredCount).toBeLessThan(10);
  });

  test('Element Vault (/assets/) filters reusable loaders, Errl UI components, and CSS primitives', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/assets/', { waitUntil: 'networkidle' });
    await page.waitForSelector('#vaultGrid .vault-card', { timeout: 15000 });

    const totalCards = await page.locator('#vaultGrid .vault-card').count();
    expect(totalCards).toBeGreaterThanOrEqual(34);

    await page.locator('#vaultTabs button[data-cat="Loaders & Badges"]').click();
    expect(await page.locator('#vaultGrid .vault-card').count()).toBe(4);

    await page.locator('#vaultTabs button[data-cat="Errl UI Components"]').click();
    expect(await page.locator('#vaultGrid .vault-card').count()).toBe(8);

    await page.locator('#vaultTabs button[data-cat="CSS UI Primitives"]').click();
    expect(await page.locator('#vaultGrid .vault-card').count()).toBe(24);
  });

  test('Psychedelic Math Lab (/studio/math-lab/) renders 100 toys', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/studio/math-lab/', { waitUntil: 'networkidle' });
    await page.waitForSelector('#labList .lab-item', { timeout: 15000 });
    const count = await page.locator('#labList .lab-item').count();
    expect(count).toBe(100);
  });
});

test.describe('Errl Phone controls end-to-end', () => {
  test('Phone sizing, BG toggles, WebGL auto-init, Undo/Redo, Dev defaults, and Close/Expand work', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?dev=1', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);

    const panel = page.locator('#errlPanel');
    await expect(panel).toBeVisible();

    // Panel starts minimized (floating Errl Phone bubble); click to open it
    if (await panel.evaluate((el) => el.classList.contains('minimized'))) {
      await panel.click();
      await page.waitForTimeout(300);
    }
    await expect(panel).not.toHaveClass(/minimized/);

    const box = await panel.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(240);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(360);

    // ErrlBG loaded and BG tab controls mount/toggle classes
    const hasErrlBG = await page.evaluate(() => typeof (window as unknown as { ErrlBG?: { mount?: unknown } }).ErrlBG?.mount === 'function');
    expect(hasErrlBG).toBe(true);

    await page.locator('#errlPanel .tab[data-tab="bg"]').click();
    const shimmer = page.locator('#shimmerToggle');
    await shimmer.check();
    await page.waitForTimeout(150);
    const bgState = await page.evaluate(() => ({
      layerExists: Boolean(document.querySelector('.errl-bg')),
      shimmerChecked: (document.getElementById('shimmerToggle') as HTMLInputElement | null)?.checked ?? false,
    }));
    expect(bgState.layerExists).toBe(true);
    expect(bgState.shimmerChecked).toBe(true);

    // WebGL orbs auto-init in DOM mode
    const glState = await page.evaluate(() => ({
      hasCanvas: Boolean(document.getElementById('errlGL')),
      hasShowOrbs: typeof (window as unknown as { errlGLShowOrbs?: unknown }).errlGLShowOrbs === 'function',
    }));
    expect(glState.hasCanvas || glState.hasShowOrbs).toBe(true);

    // History Undo / Redo + Dev Save/Reset buttons exist and respond
    await expect(page.locator('#settingsUndoBtn')).toBeVisible();
    await expect(page.locator('#settingsRedoBtn')).toBeVisible();
    await page.locator('#settingsUndoBtn').click();
    await page.locator('#settingsRedoBtn').click();

    await page.locator('#errlPanel .tab[data-tab="dev"]').click();
    await expect(page.locator('#saveDefaultsBtn')).toBeVisible();
    await expect(page.locator('#resetDefaultsBtn')).toBeVisible();

    // Expand and Close/Minimize buttons work
    await page.locator('#phone-expand-button').click();
    await expect(panel).toHaveClass(/expanded/);
    await page.locator('#phone-expand-button').click();
    await expect(panel).not.toHaveClass(/expanded/);

    await page.locator('#phone-close-button').click();
    await expect(panel).toHaveClass(/minimized/);

    expect(errors).toEqual([]);
  });
});
