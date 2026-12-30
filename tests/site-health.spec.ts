import { test, expect, type Page } from '@playwright/test';

const DESKTOP_ROUTES = [
  '/',
  '/?dev=1',
  '/forum/',
  '/about/',
  '/about/between-the-glow/',
  '/about/meaningful-object/',
  '/gallery/',
  '/studio/',
  '/studio/limewire-simulator/',
  '/errl-designer/',
  '/errl-designer/?mode=face',
  '/design/',
  '/assets/',
];

const MOBILE_ROUTES = [
  '/',
  '/forum/',
  '/about/',
  '/about/between-the-glow/',
  '/about/meaningful-object/',
  '/gallery/',
  '/studio/',
  '/assets/',
  '/design/',
  '/errl-designer/',
];

// Mock a signed-in forum admin so role-gated surfaces (Studio resources,
// Element Vault) render their authorized content.
async function mockAdminSession(page: Page) {
  await page.route('https://forum.errl.wtf/api/auth/me', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        user: {
          id: 'u-admin',
          username: 'VaultTester',
          role: 'admin',
          avatarUrl: 'https://forum.errl.wtf/api/avatar/u-admin.svg',
          uiColorMode: 0,
          uiBorderColor: '#ff34f5',
          uiInvertColors: false,
          usernameColorIndex: 1,
          profileMoodText: 'Testing',
          profileMoodEmoji: '🧪',
          unreadNotifications: 0,
        },
      }),
    }),
  );
}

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
    const forumLinks = Array.from(document.querySelectorAll('a[href*="forum.errl.wtf"]')).map((a) =>
      a.getAttribute('href'),
    );
    const overflow = Math.round(document.documentElement.scrollWidth - window.innerWidth);
    return {
      title: document.title,
      brokenImages,
      forumLinks,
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

test.describe('Live Forum bridge, Browse drawer, Gallery search & Studio presets', () => {
  test('Forum bubble on homepage and /forum/ launchpad point to live forum.errl.wtf', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const forumBubble = page.locator('.nav-orbit a.bubble[href="https://forum.errl.wtf/"]').first();
    await expect(forumBubble).toBeVisible();

    await page.goto('/forum/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toContainText(/Forum/i);
    await expect(page.locator('a[href="https://forum.errl.wtf/"]').first()).toBeVisible();
    await expect(page.locator('.forum-status-card p')).toContainText(/live at/i);
    await expect(page.locator('.forum-status-card p strong')).toContainText('forum.errl.wtf');
  });

  test('Shared Browse mega-drawer opens, filters routes, and closes on subpages', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/studio/', { waitUntil: 'networkidle' });
    const openBtn = page.locator('#errl-browse-open');
    await expect(openBtn).toBeVisible();
    await openBtn.click();

    const drawer = page.locator('#errl-browse-drawer');
    await expect(drawer).toHaveAttribute('open', '');
    await page.locator('#errl-browse-search-toggle').click();
    await page.fill('#errl-browse-filter', 'Errl Designer');
    const visibleItems = drawer.locator('.errl-browse-item:not([hidden])');
    expect(await visibleItems.count()).toBe(1);
    await expect(visibleItems.first()).toContainText(/Errl Designer/i);

    await page.locator('#errl-browse-close').click();
    await page.waitForTimeout(500);
    await expect(drawer).not.toHaveAttribute('open', '');
  });

  test('Gallery search filters across collections and lightbox offers copy-link and forum actions', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/gallery/', { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-gallery-ready="true"]', { timeout: 20000 });

    const search = page.locator('.gallery-search__input');
    await expect(search).toBeVisible();
    await search.fill('Mushroom');
    await expect(page.locator('.gallery-search__count')).toContainText(/match/i);

    await page.locator('.gallery-grid__card').first().click();
    await expect(page.locator('.gallery-lightbox')).toBeVisible();
    await expect(page.locator('.gallery-lightbox__share')).toBeVisible();
    await expect(page.locator('.gallery-lightbox__forum')).toHaveAttribute('href', 'https://forum.errl.wtf/art-nostalgia');
  });

  test('Errl Designer loads unified shell and retired customizer URLs redirect cleanly', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/errl-designer/', { waitUntil: 'networkidle' });
    await expect(page.locator('.errl-header')).toBeVisible();
    await expect(page.locator('#errl-browse-open')).toBeVisible();

    await page.goto('/studio/svg-colorer/', { waitUntil: 'networkidle' });
    expect(page.url()).toContain('/errl-designer/');

    await page.goto('/pin-designer/', { waitUntil: 'networkidle' });
    expect(page.url()).toContain('/errl-designer/');

    await page.goto('/pin-designer-face-only/', { waitUntil: 'networkidle' });
    expect(page.url()).toContain('/errl-designer/?mode=face');
  });

  test('Studio separates public-ready Tools vs Site Elements and omits archived experiments', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // The Site Resources section (incl. the Element Vault card) is role-gated,
    // so mock an admin session to render the full hub.
    await mockAdminSession(page);
    // ?pulse=1 enables forum session sync off errl.wtf hosts (see shouldConnectForum)
    await page.goto('/studio/?pulse=1', { waitUntil: 'networkidle' });
    await expect(page.locator('.studio-header__title')).toContainText('Studio');
    await expect(page.locator('.studio-header__subtitle')).toContainText(/Interactive tools/i);
    await expect(page.locator('#studio-resources-heading')).toContainText('Site Resources');
    await expect(page.locator('a[href="/errl-designer/"]').first()).toBeVisible();
    await expect(page.locator('a[href="/studio/limewire-simulator/"]').first()).toBeVisible();
    await expect(page.locator('a[href="/assets/"]').first()).toBeVisible();
    await expect(page.locator('a[href="/studio/svg-colorer/"]')).toHaveCount(0);
    await expect(page.locator('a[href="/pin-designer/"]')).toHaveCount(0);
    await expect(page.locator('a[href="/pin-designer-face-only/"]')).toHaveCount(0);
    await expect(page.locator('a[href="/studio/math-lab/"]')).toHaveCount(0);
    await expect(page.locator('a[href="/studio/shape-madness/"]')).toHaveCount(0);
    await expect(page.locator('a[href="/fx/metaball-lab/"]')).toHaveCount(0);
  });

  test('Element Vault (/assets/) filters reusable loaders, Errl UI components, Portal Elements, and Forum Elements for authorized roles', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      const text = m.text();
      if (text.includes('forum.errl.wtf/api/avatar/u-admin.svg') || text === 'Failed to load resource: net::ERR_FAILED') return;
      errors.push(text);
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await mockAdminSession(page);
    await page.goto('/assets/?pulse=1', { waitUntil: 'networkidle' });
    await page.waitForSelector('#vaultGrid .vault-card', { timeout: 15000 });

    const totalCards = await page.locator('#vaultGrid .vault-card').count();
    expect(totalCards).toBe(27);

    await page.locator('#vaultCatTrigger').click();
    await page.locator('#vaultCatMenu button[data-cat="Portal Elements"]').click();
    expect(await page.locator('#vaultGrid .vault-card').count()).toBe(6);

    await page.locator('#vaultCatTrigger').click();
    await page.locator('#vaultCatMenu button[data-cat="Forum Elements"]').click();
    expect(await page.locator('#vaultGrid .vault-card').count()).toBe(13);
    await expect(page.locator('#vaultGrid .vault-card__title', { hasText: 'Errl Tab Switcher' })).toBeVisible();

    await page.locator('#vaultCatTrigger').click();
    await page.locator('#vaultCatMenu button[data-cat="Errl UI Components"]').click();
    expect(await page.locator('#vaultGrid .vault-card').count()).toBe(4);

    await page.locator('#vaultCatTrigger').click();
    await page.locator('#vaultCatMenu button[data-cat="Loaders & Badges"]').click();
    expect(await page.locator('#vaultGrid .vault-card').count()).toBe(4);

    await page.locator('#vaultCatTrigger').click();
    await page.locator('#vaultCatMenu button[data-cat="all"]').click();
    await page.locator('#vaultSearch').fill('Errl Tab Switcher');
    expect(await page.locator('#vaultGrid .vault-card').count()).toBe(1);
    await expect(page.locator('#vaultGrid .vault-card__title')).toHaveText('Errl Tab Switcher');
    const iframe = page.locator('#vaultGrid .vault-card iframe').first();
    await expect(iframe).toBeVisible();
    await expect(iframe.contentFrame().getByRole('tablist')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('Element Vault shows the sign-in gate to signed-out visitors', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/assets/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#vaultGate')).toBeVisible({ timeout: 20000 });
    await expect(page.locator('#vaultGateTitle')).toContainText(/Admin or Drip Nomad/i);
    await expect(page.locator('#vaultSignInLink')).toBeVisible();
    await expect(page.locator('#vaultGrid')).toBeHidden();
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
    await page.goto('/?dev=1', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.body.classList.contains('errl-layout-ready'), { timeout: 15000 });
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

    // History Undo / Redo start disabled before any user change and have clear labels
    const undoBtn = page.locator('#settingsUndoBtn');
    const redoBtn = page.locator('#settingsRedoBtn');
    await expect(undoBtn).toBeVisible();
    await expect(redoBtn).toBeVisible();
    await expect(undoBtn).toContainText('Undo');
    await expect(redoBtn).toContainText('Redo');
    await expect(undoBtn).toBeDisabled();
    await expect(redoBtn).toBeDisabled();

    // ErrlBG loaded and BG tab controls mount/toggle classes
    const hasErrlBG = await page.evaluate(() => typeof (window as unknown as { ErrlBG?: { mount?: unknown } }).ErrlBG?.mount === 'function');
    expect(hasErrlBG).toBe(true);

    // Verify Play/Advanced word-tab switcher, gliding indicator, and real-site mini preview
    await expect(page.locator('#phoneDockIndicator')).toBeVisible();
    await expect(page.locator('#phoneResizeHandle')).toBeVisible();

    // Open Advanced row to access deeper controls (BG, HUD, Dev)
    const moreTabsBtn = page.locator('#panelTabsMoreToggle');
    if (await moreTabsBtn.isVisible() && (await moreTabsBtn.getAttribute('aria-expanded')) !== 'true') {
      await moreTabsBtn.click();
    }
    await page.locator('#errlPanel .tab[data-tab="bg"]').click();
    await expect(page.locator('.panel-section[data-tab="bg"] .phone-preview-strip__img')).toBeVisible();
    const shimmer = page.locator('#shimmerToggle');
    await shimmer.check();
    await page.waitForTimeout(200);
    const bgState = await page.evaluate(() => ({
      layerExists: Boolean(document.querySelector('.errl-bg')),
      shimmerChecked: (document.getElementById('shimmerToggle') as HTMLInputElement | null)?.checked ?? false,
    }));
    expect(bgState.layerExists).toBe(true);
    expect(bgState.shimmerChecked).toBe(true);

    // Real user change enables Undo (while Redo stays disabled); Undo reverts and enables Redo
    await expect(undoBtn).toBeEnabled();
    await expect(redoBtn).toBeDisabled();
    await undoBtn.click();
    await page.waitForTimeout(150);
    await expect(shimmer).not.toBeChecked();
    await expect(undoBtn).toBeDisabled();
    await expect(redoBtn).toBeEnabled();
    await redoBtn.click();
    await page.waitForTimeout(150);
    await expect(shimmer).toBeChecked();
    await expect(undoBtn).toBeEnabled();
    await expect(redoBtn).toBeDisabled();

    // WebGL layer stays dormant & hidden on default load (never auto-boots Pixi layers unprompted)
    const glDefaultState = await page.evaluate(() => {
      const canvas = document.getElementById('errlWebGL');
      return {
        hasCanvas: Boolean(canvas),
        hasShowOrbs: typeof (window as unknown as { errlGLShowOrbs?: unknown }).errlGLShowOrbs === 'function',
        errlMode: document.body.getAttribute('data-errlMode'),
        glLoaded: Boolean((window as unknown as { errlGLLoaded?: boolean }).errlGLLoaded),
        canvasOpacity: canvas ? window.getComputedStyle(canvas).opacity : null,
      };
    });
    expect(glDefaultState.hasCanvas && glDefaultState.hasShowOrbs).toBe(true);
    expect(glDefaultState.errlMode).not.toBe('errl');
    expect(glDefaultState.glLoaded).toBe(false);
    expect(glDefaultState.canvasOpacity).toBe('0');

    // Rising bubbles canvas stays visible (not hidden by debug harness defaults)
    await expect(page.locator('#riseBubbles')).toBeVisible();

    // Scene tint mood buttons reflect active state (and opt-in WebGL still keeps unrelated layers hidden)
    if (await moreTabsBtn.isVisible() && (await moreTabsBtn.getAttribute('aria-expanded')) !== 'true') {
      await moreTabsBtn.click();
    }
    await page.locator('#errlPanel .tab[data-tab="hud"]').click();
    const neonMood = page.locator('[data-gl-mood="neon"]');
    await neonMood.click();
    await expect(neonMood).toHaveClass(/active/);
    await expect(neonMood).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(400);
    const glAfterMood = await page.evaluate(() => {
      const refs = (window as unknown as { __ErrlWebGL?: { overlay?: { visible?: boolean; alpha?: number }; bubbles?: Array<{ root?: { visible?: boolean } }> } }).__ErrlWebGL;
      return {
        overlayVisible: Boolean(refs?.overlay?.visible),
        anyGlBubblesVisible: Boolean(refs?.bubbles?.some((b) => b?.root?.visible)),
      };
    });
    expect(glAfterMood.overlayVisible).toBe(false);
    expect(glAfterMood.anyGlBubblesVisible).toBe(false);

    // Zen Mode hides nav bubbles, keeps Errl + rising bubbles visible, and exits cleanly
    const zenToggle = page.locator('#zenModeToggle');
    const zenExit = page.locator('#errlZenExitBtn');
    await zenToggle.check();
    await expect(page.locator('body')).toHaveClass(/errl-zen-mode/);
    await expect(zenExit).toBeVisible();
    await expect(page.locator('#errl')).toBeVisible();
    await expect(page.locator('#riseBubbles')).toBeVisible();
    await zenExit.click();
    await expect(page.locator('body')).not.toHaveClass(/errl-zen-mode/);
    await expect(zenToggle).not.toBeChecked();

    if (await moreTabsBtn.isVisible() && (await moreTabsBtn.getAttribute('aria-expanded')) !== 'true') {
      await moreTabsBtn.click();
    }
    await page.locator('#errlPanel .tab[data-tab="dev"]').click();
    await expect(page.locator('#saveDefaultsBtn')).toBeVisible();
    await expect(page.locator('#resetDefaultsBtn')).toBeVisible();

    // Dragging the rainbow vibe bar moves/undocks the phone; double-clicking docks it back
    const vibeBar = page.locator('#phone-vibe-bar');
    const vbBox = await vibeBar.boundingBox();
    expect(vbBox).toBeTruthy();
    await page.mouse.move(vbBox!.x + vbBox!.width / 2, vbBox!.y + vbBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(vbBox!.x + vbBox!.width / 2 - 80, vbBox!.y + vbBox!.height / 2 - 50, { steps: 6 });
    await page.mouse.up();
    await expect(panel).toHaveClass(/expanded/);
    await vibeBar.dblclick();
    await expect(panel).not.toHaveClass(/expanded/);

    await page.locator('#phone-close-button').click();
    await expect(panel).toHaveClass(/minimized/);

    expect(errors).toEqual([]);
  });

  test('Nav bubbles are clickable in both upper and lower halves and stay separated on mobile with phone open', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    // Desktop: check upper-half (#navOrbit) and lower-half (#navOrbitBehind) bubbles are both hit-testable
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?dev=1', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.body.classList.contains('errl-layout-ready'), { timeout: 15000 });
    await page.waitForTimeout(400);

    const hitReport = await page.evaluate(() => {
      const bubbles = Array.from(document.querySelectorAll('#navOrbit .bubble, #navOrbitBehind .bubble')) as HTMLElement[];
      return bubbles.map((b) => {
        const r = b.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const hit = document.elementFromPoint(cx, cy);
        const isSelfOrChild = Boolean(hit && (hit === b || b.contains(hit)));
        return {
          key: b.getAttribute('data-nav-bubble-key'),
          parent: b.parentElement?.id,
          isSelfOrChild,
          hitTag: hit ? `${hit.tagName}#${hit.id}.${hit.className}` : 'null',
        };
      });
    });

    expect(hitReport.length).toBe(4);
    expect(hitReport.some((h) => h.parent === 'navOrbitBehind')).toBe(true);
    for (const h of hitReport) {
      expect(h.isSelfOrChild, `Bubble ${h.key} in ${h.parent} was blocked by ${h.hitTag}`).toBe(true);
    }

    // Mobile with phone open: bubbles must never overlap each other
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    const panel = page.locator('#errlPanel');
    if (await panel.evaluate((el) => el.classList.contains('minimized'))) {
      await panel.click();
      await page.waitForTimeout(500);
    }
    await expect(panel).not.toHaveClass(/minimized/);
    await page.waitForTimeout(500);

    const sepReport = await page.evaluate(() => {
      const bubbles = Array.from(document.querySelectorAll('#navOrbit .bubble, #navOrbitBehind .bubble')) as HTMLElement[];
      const rects = bubbles.map((b) => {
        const r = b.getBoundingClientRect();
        return {
          key: b.getAttribute('data-nav-bubble-key'),
          cx: r.left + r.width / 2,
          cy: r.top + r.height / 2,
          r: r.width / 2,
        };
      });
      const overlaps: string[] = [];
      for (let i = 0; i < rects.length; i++) {
        for (let j = i + 1; j < rects.length; j++) {
          const d = Math.hypot(rects[j].cx - rects[i].cx, rects[j].cy - rects[i].cy);
          const minAllowed = rects[i].r + rects[j].r - 2; // allow 2px subpixel wobble tolerance
          if (d < minAllowed) {
            overlaps.push(`${rects[i].key}-${rects[j].key} dist=${d.toFixed(1)} min=${minAllowed.toFixed(1)}`);
          }
        }
      }
      return { count: rects.length, overlaps };
    });

    expect(sepReport.count).toBe(4);
    expect(sepReport.overlaps).toEqual([]);

    // ?zen=1 loads straight into Zen Mode and stays in Zen Mode after settings hydrate
    await page.goto('/?zen=1', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toHaveClass(/errl-zen-mode/);
    await expect(page.locator('#errlZenExitBtn')).toBeVisible({ timeout: 10000 });
    await page.waitForTimeout(800);
    await expect(page.locator('body')).toHaveClass(/errl-zen-mode/);
    await expect(page.locator('#errlZenExitBtn')).toBeVisible();

    // Self-hosted PixiJS and /.well-known/security.txt are served cleanly
    const secRes = await page.request.get('/.well-known/security.txt');
    expect(secRes.ok()).toBe(true);
    const secText = await secRes.text();
    expect(secText).toContain('Contact:');
    expect(secText).toContain('Expires:');

    const pixiRes = await page.request.get('/vendor/pixi.min.js');
    expect(pixiRes.ok()).toBe(true);

    expect(errors).toEqual([]);
  });

  test('Browse Mega-Drawer Account Hub, Forum UI color modes, and signed-in identity sync work', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/about/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toHaveAttribute('data-errl-section', 'about');
    await expect(page.locator('.errl-home-btn .errl-home-face__img')).toBeVisible();
    // Individual section links are removed from the header; Browse + Account are separate triggers
    await expect(page.locator('.errl-header .errl-nav > a.errl-bubble-btn')).toHaveCount(0);
    await expect(page.locator('#errl-browse-open')).toContainText('Browse');
    await expect(page.locator('#errl-account-trigger')).toContainText('Sign in');

    // Signed-out Account mini popout opens inline Sign-In form with autofill attributes
    await page.locator('#errl-account-trigger').click();
    const accountPop = page.locator('#errl-account-popover');
    await expect(accountPop).toBeVisible();
    await expect(accountPop.locator('#errl-browse-login-form')).toBeVisible();
    await expect(accountPop.locator('#errl-browse-login-id')).toHaveAttribute('autocomplete', 'username');
    await expect(accountPop.locator('#errl-browse-login-pw')).toHaveAttribute('autocomplete', 'current-password');

    // Browse drawer opens cleanly with Style panel collapsed in the footer bar
    await page.locator('#errl-browse-open').click();
    const drawer = page.locator('#errl-browse-drawer');
    await expect(drawer).toBeVisible();
    // Role-gated Nomads room stays hidden while signed out
    await expect(drawer.locator('.errl-browse-item[data-roles*="drip_nomad"]').first()).toBeHidden();

    const styleToggle = page.locator('#errl-browse-style-toggle');
    const inlineStyle = page.locator('#errl-browse-inline-style');
    const stylePanel = page.locator('#errl-browse-style-panel');
    await expect(styleToggle).toBeVisible();
    await expect(styleToggle).toHaveAttribute('aria-expanded', 'false');
    await expect(inlineStyle).toBeHidden();
    await expect(stylePanel).toBeHidden();
    await styleToggle.click();
    await expect(styleToggle).toHaveAttribute('aria-expanded', 'true');
    await expect(inlineStyle).toBeVisible();
    await expect(inlineStyle.locator('[data-errl-invert-toggle]')).toBeVisible();
    await inlineStyle.locator('[data-errl-color-mode="1"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-ui-color-mode', '1');
    await expect(inlineStyle).toBeVisible();
    await inlineStyle.locator('[data-errl-color-mode="2"]').click({ force: true });
    await expect(page.locator('html')).toHaveAttribute('data-ui-color-mode', '2');
    await expect(inlineStyle.locator('[data-errl-neon-color]')).toBeVisible();
    // Clicking Advanced in inline tray closes drawer and opens floating pop-out on Advanced
    await inlineStyle.locator('[data-errl-style-tab="advanced"]').click();
    await expect(stylePanel).toBeVisible();
    await expect(stylePanel.locator('.errl-style-lock-card')).toBeVisible();
    // Back to Basic inside floating pop-out & restore defaults
    await stylePanel.locator('[data-errl-style-tab="basic"]').click();
    await stylePanel.locator('[data-errl-color-mode="0"]').click({ force: true });
    await page.locator('#errl-style-popout-close').click();

    // Mock live Forum /api/auth/me and /api/public/pulse on ?pulse=1
    await page.route('https://forum.errl.wtf/api/auth/me', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: {
            id: 'u-1',
            username: 'DripGoblin',
            role: 'drip_nomad',
            avatarUrl: 'https://forum.errl.wtf/api/avatar/u-1.svg',
            uiColorMode: 0,
            uiBorderColor: '#ff34f5',
            uiInvertColors: false,
            usernameColorIndex: 1,
            profileMoodText: 'Drippy',
            profileMoodEmoji: '💧',
            unreadNotifications: 3,
          },
        }),
      }),
    );
    await page.route('https://forum.errl.wtf/api/public/pulse', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          stats: { members: 42 },
          latest: [
            { section: 'Art', title: 'Neon Drip Study', author: 'extrepa', createdAt: Date.now(), url: '/art/1' },
          ],
          upcomingEvents: [
            { id: 'ev-1', title: 'Errl Listening Night', startsAt: Date.now() + 86400000, attendeeCount: 9, url: '/events/ev-1' },
          ],
        }),
      }),
    );

    await page.goto('/about/?pulse=1', { waitUntil: 'domcontentloaded' });
    const accountTrigger = page.locator('#errl-account-trigger');
    await expect(accountTrigger).toContainText('DripGoblin', { timeout: 8000 });
    await expect(accountTrigger).not.toContainText('@DripGoblin');
    await expect(accountTrigger.locator('.errl-account-trigger__badge')).toHaveText('3');
    await expect(page.locator('#errl-forum-user-pill')).toHaveCount(0);

    // Account mini popout shows signed-in profile, role, mood, and edit actions
    await accountTrigger.click();
    await expect(accountPop).toBeVisible();
    await expect(accountPop).toContainText('DripGoblin');
    await expect(accountPop).not.toContainText('@DripGoblin');
    await expect(accountPop).toContainText('Drip Nomad');
    await expect(accountPop).toContainText('Drippy');
    await expect(accountPop).toContainText('Edit Errl');
    await expect(accountPop).toContainText('Edit Forum Avatar');

    // Browse drawer stays focused on directory + live Forum pulse
    await page.locator('#errl-browse-open').click();
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText('Neon Drip Study');
    await expect(drawer).toContainText('Errl Listening Night');

    expect(errors).toEqual([]);
  });

  test('Errl Phone Profile Strip expands, syncs cloud state, and keeps WebGL dormant', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    let savedPayload: unknown = null;

    await page.route('https://forum.errl.wtf/api/auth/me', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: {
            id: 'u-1',
            username: 'DripGoblin',
            role: 'admin',
            avatarUrl: 'https://forum.errl.wtf/api/avatar/u-1.svg',
            uiColorMode: 0,
            uiBorderColor: '#34e1ff',
            uiInvertColors: false,
            usernameColorIndex: 0,
            profileMoodText: 'Cosmic',
            profileMoodEmoji: '🌌',
            unreadNotifications: 2,
          },
        }),
      }),
    );
    await page.route('https://forum.errl.wtf/api/avatar/u-1.svg', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'image/svg+xml',
        body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" fill="#000" stroke="#fff" stroke-width="4"/></svg>',
      }),
    );
    await page.route('https://forum.errl.wtf/api/account/portal-state', async (route) => {
      if (route.request().method() === 'POST') {
        savedPayload = route.request().postDataJSON();
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, updatedAt: Date.now() }),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, settings: null, rbScores: null }),
        });
      }
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/?dev=1&pulse=1', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.body.classList.contains('errl-layout-ready'), { timeout: 15000 });

    const panel = page.locator('#errlPanel');
    if (await panel.evaluate((el) => el.classList.contains('minimized'))) {
      await panel.click();
      await page.waitForTimeout(300);
    }

    const profileToggle = page.locator('#phoneProfileToggle');
    await expect(profileToggle).toBeVisible({ timeout: 8000 });
    await expect(profileToggle).toContainText('DripGoblin');
    await expect(profileToggle).not.toContainText('@DripGoblin');

    // Borderless avatar stays compact (~20px), never blowing up to 100% width
    const avatarBox = await profileToggle.locator('.phone-profile__avatar--bare').boundingBox();
    expect(avatarBox).not.toBeNull();
    if (avatarBox) {
      expect(avatarBox.width).toBeLessThanOrEqual(32);
      expect(avatarBox.height).toBeLessThanOrEqual(32);
    }

    await profileToggle.click();
    await expect(page.locator('#phoneProfileTray')).toBeVisible();
    await expect(page.locator('#phoneProfileTray [data-phone-color-mode]')).toHaveCount(0);
    await expect(page.locator('#hudEcosystemStyle')).toBeAttached();
    await page.locator('#phoneProfileSyncToggle').click();
    await expect(page.locator('#phoneProfileSync')).toBeVisible();
    await page.locator('#phoneSyncPush').click();
    await expect(page.locator('#phoneProfileStatus')).toContainText('Backed up to your Errl account');
    expect(savedPayload).not.toBeNull();

    // WebGL remains strictly dormant on landing load
    const glLoaded = await page.evaluate(() => Boolean((window as unknown as { errlGLLoaded?: boolean }).errlGLLoaded));
    expect(glLoaded).toBe(false);
    expect(errors).toEqual([]);
  });

  test('Idle Auto Zen fades nav after inactivity and wakes immediately on mouse or key input', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    // Headless CI pages can report document.hidden, which blocks Auto Zen
    // (canEnterAutoZen) and rAF polling; mark the page focused/active.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await cdp.send('Page.setWebLifecycleState', { state: 'active' });
    await page.goto('/?autoZenMs=350', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.body.classList.contains('errl-layout-ready'), { timeout: 15000, polling: 'mutation' });

    // Wait for Auto Zen to engage after idle window (generous: slow CI
    // runners may take a while to reach the idle timer). Mutation polling
    // instead of rAF — headless CI can stall requestAnimationFrame.
    await page.waitForFunction(
      () =>
        document.body.classList.contains('errl-zen-mode') &&
        document.body.classList.contains('errl-zen-auto'),
      { timeout: 15000, polling: 'mutation' },
    );
    await expect(page.locator('#errlZenExitBtn')).toBeHidden();
    await expect(page.locator('#zenModeToggle')).not.toBeChecked();

    // Moving the mouse immediately wakes the page out of Auto Zen
    await page.mouse.move(400, 300);
    await page.waitForFunction(
      () =>
        !document.body.classList.contains('errl-zen-mode') &&
        !document.body.classList.contains('errl-zen-auto'),
      { timeout: 5000, polling: 'mutation' },
    );

    // Wait for Auto Zen to engage again, then wake via keyboard
    await page.waitForFunction(
      () =>
        document.body.classList.contains('errl-zen-mode') &&
        document.body.classList.contains('errl-zen-auto'),
      { timeout: 15000, polling: 'mutation' },
    );
    await page.keyboard.press('Shift');
    await page.waitForFunction(
      () =>
        !document.body.classList.contains('errl-zen-mode') &&
        !document.body.classList.contains('errl-zen-auto'),
      { timeout: 5000, polling: 'mutation' },
    );

    expect(errors).toEqual([]);
  });
});
