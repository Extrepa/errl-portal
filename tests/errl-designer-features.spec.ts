import { test, expect } from '@playwright/test';

async function loadDesigner(page: any) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/errl-designer/', { waitUntil: 'networkidle' });
  const frame = page.frameLocator('iframe[src*="errl-designer.html"]');
  await expect(frame.locator('#region-eyeL path')).toBeVisible({ timeout: 15000 });
  await expect(frame.locator('#selection-overlay [data-selection-box="body"]')).toBeVisible({ timeout: 10000 });
  return frame;
}

test('errl designer: stage selection shows bounding boxes and supports multi-select', async ({ page }) => {
  const frame = await loadDesigner(page);

  // Click left eye on stage
  await frame.locator('#region-eyeL path').click();
  await expect(frame.locator('#editingRegionBadge')).toHaveText('Eye L');
  await expect(frame.locator('#selection-overlay [data-selection-box="eyeL"]')).toBeVisible();
  await expect(frame.locator('#selection-overlay [data-selection-box="body"]')).toHaveCount(0);

  // Shift-click right eye to multi-select both eyes
  await frame.locator('#region-eyeR path').click({ modifiers: ['Shift'] });
  await expect(frame.locator('#selection-overlay [data-selection-box="eyeL"]')).toBeVisible();
  await expect(frame.locator('#selection-overlay [data-selection-box="eyeR"]')).toBeVisible();
  await expect(frame.locator('#editingRegionBadge')).toHaveText('Eye L + Eye R');
});

test('errl designer: duplicate, track, delete, and undo copied pieces', async ({ page }) => {
  const frame = await loadDesigner(page);

  await expect(frame.locator('#piecesCountBadge')).toHaveText('5');
  await frame.locator('#region-eyeL path').click();
  await expect(frame.locator('#delPartBtn')).toBeDisabled();

  // Duplicate selected Eye L
  await frame.locator('#dupPartBtn').click();
  await expect(frame.locator('#piecesCountBadge')).toHaveText('6');
  await expect(frame.locator('#extraPartsBar')).toBeVisible();
  await expect(frame.locator('#extraPartsCount')).toHaveText('1');
  await expect(frame.locator('#region-extras g')).toHaveCount(1);
  await expect(frame.locator('#delPartBtn')).toBeEnabled();

  const copyId = await frame.locator('#region-extras g').first().getAttribute('data-part-key');
  expect(copyId).toBeTruthy();
  await expect(frame.locator(`#selection-overlay [data-selection-box="${copyId}"]`)).toBeVisible();

  // Delete copy and verify undo restores it
  await frame.locator('#delPartBtn').click();
  await expect(frame.locator('#piecesCountBadge')).toHaveText('5');
  await expect(frame.locator('#region-extras g')).toHaveCount(0);
  await expect(frame.locator('#extraPartsBar')).toBeHidden();

  await frame.locator('#undoBtn').click();
  await expect(frame.locator('#piecesCountBadge')).toHaveText('6');
  await expect(frame.locator('#region-extras g')).toHaveCount(1);
});

test('errl designer: flip whole Errl and flip individual parts', async ({ page }) => {
  const frame = await loadDesigner(page);

  // Flip whole Errl horizontally
  await frame.locator('#stageFlipH').click();
  await expect(frame.locator('#stageFlipH')).toHaveAttribute('aria-pressed', 'true');
  await expect(frame.locator('#flipErrlHBtn')).toHaveAttribute('aria-pressed', 'true');
  const rootTransform = await frame.locator('#errl-stage-root').getAttribute('transform');
  expect(rootTransform).toContain('scale(-1 1)');

  // Flip individual Eye L vertically
  await frame.locator('#region-eyeL path').click();
  await frame.locator('#flipPartVBtn').click();
  await expect(frame.locator('#flipPartVBtn')).toHaveAttribute('aria-pressed', 'true');
  const eyeTransform = await frame.locator('#region-eyeL').getAttribute('transform');
  expect(eyeTransform).toContain('scale(1 -1)');

  // Reset whole Errl flip
  await frame.locator('#resetWholeFlipBtn').click();
  await expect(frame.locator('#stageFlipH')).toHaveAttribute('aria-pressed', 'false');
  expect(await frame.locator('#errl-stage-root').getAttribute('transform')).toBeNull();
});

test('errl designer: Save Design dialog, toast, Library modal, and full state reload', async ({ page }) => {
  const frame = await loadDesigner(page);

  // Clear localStorage library before testing
  await page.evaluate(() => localStorage.removeItem('errl_designer_library_v1'));
  await page.reload({ waitUntil: 'networkidle' });
  await expect(frame.locator('#region-eyeL path')).toBeVisible({ timeout: 15000 });
  await expect(frame.locator('#libraryCountBadge')).toBeHidden();

  // Apply flip + duplicate a piece so we verify v2 snapshot round-trip
  await frame.locator('#stageFlipH').click();
  await frame.locator('#region-eyeL path').click();
  await frame.locator('#dupPartBtn').click();
  await expect(frame.locator('#piecesCountBadge')).toHaveText('6');

  // Open Save Design dialog and save
  await frame.locator('#saveDesign').click();
  await expect(frame.locator('#saveDesignDialog')).toBeVisible();
  await frame.locator('#saveDesignName').fill('Flipped Twin Eye Errl');
  await frame.locator('#saveNewBtn').click();

  await expect(frame.locator('#saveDesignDialog')).toBeHidden();
  await expect(frame.locator('#libraryCountBadge')).toBeVisible();
  await expect(frame.locator('#libraryCountBadge')).toHaveText('1');
  await expect(frame.locator('#designerToast')).toBeVisible();
  await expect(frame.locator('#designerToast')).toContainText('Flipped Twin Eye Errl');

  // Reset stage state via Reset button (confirm dialog auto-accepted)
  page.once('dialog', (d) => d.accept());
  await frame.locator('#resetAll').click();
  await expect(frame.locator('#piecesCountBadge')).toHaveText('5');
  await expect(frame.locator('#stageFlipH')).toHaveAttribute('aria-pressed', 'false');

  // Open Library modal, confirm saved item + built-in examples render, then Load
  await frame.locator('#openLibrary').click();
  await expect(frame.locator('#pinLibraryDialog')).toBeVisible();
  await expect(frame.locator('#pinLibraryBody')).toContainText('Flipped Twin Eye Errl');
  await expect(frame.locator('#pinLibraryBody')).toContainText('Built-in Starter Examples');
  await expect(frame.locator('#pinLibraryBody .pin-library-thumb img').first()).toBeVisible();
  const thumbImages = frame.locator('#pinLibraryBody .pin-library-thumb img');
  await expect(thumbImages).toHaveCount(5);
  await expect.poll(async () => thumbImages.evaluateAll((imgs) =>
    imgs.every((img) => {
      const el = img as HTMLImageElement;
      return el.complete && el.naturalWidth > 0;
    })
  ), { timeout: 10000 }).toBe(true);

  await frame.locator('#pinLibraryBody .pin-library-item').first().getByRole('button', { name: 'Load' }).click();
  await expect(frame.locator('#pinLibraryDialog')).toBeHidden();
  await expect(frame.locator('#piecesCountBadge')).toHaveText('6');
  await expect(frame.locator('#stageFlipH')).toHaveAttribute('aria-pressed', 'true');
  expect(await frame.locator('#errl-stage-root').getAttribute('transform')).toContain('scale(-1 1)');
});

test('errl designer: outline uses full body silhouette (not legacy leftArm) and auto-heals corrupted snapshots', async ({ page }) => {
  const frame = await loadDesigner(page);

  const outlineInfo = await frame.locator('#outline-plating').evaluate((el: Element) => {
    const d = el.getAttribute('d') || '';
    const bbox = (el as SVGGraphicsElement).getBBox();
    return { startsWithBody: d.startsWith('M717 0'), startsWithArm: /^M\s*103\.60\s+1227\.30/i.test(d.trim()), width: bbox.width, height: bbox.height };
  });
  expect(outlineInfo.startsWithArm).toBe(false);
  expect(outlineInfo.startsWithBody).toBe(true);
  expect(outlineInfo.width).toBeGreaterThan(1000);
  expect(outlineInfo.height).toBeGreaterThan(1500);

  // Inject a corrupted localStorage snapshot whose outline.d is the old #leftArm path
  await page.evaluate(() => {
    const badArmD = 'M 103.60 1227.30 L103.60 1555.97 L253.08 1227.30 Z';
    const badSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1500 2100">
      <g id="region-body"><path data-region="body" d="M717 0 L1400 0 L1400 2000 L0 2000 Z" fill="#7b5cff" stroke="#0a0a0c"/></g>
      <g id="region-face"><path data-region="face" d="M541 197 L900 197 L900 900 L300 900 Z" fill="#ffffff" stroke="#0a0a0c"/></g>
      <g id="region-eyeL"><path data-region="eyeL" d="M318 405 L390 405 L390 600 L318 600 Z" fill="#000000" stroke="#0a0a0c"/></g>
      <g id="region-eyeR"><path data-region="eyeR" d="M726 396 L800 396 L800 600 L726 600 Z" fill="#000000" stroke="#0a0a0c"/></g>
      <g id="region-mouth"><path data-region="mouth" d="M467 932 L600 932 L600 1000 L467 1000 Z" fill="#000000" stroke="#0a0a0c"/></g>
      <path id="outline-plating" fill="none" stroke="#0a0a0c" d="${badArmD}"/>
    </svg>`;
    const entries = [{
      id: 'corrupt-arm-test',
      name: 'Corrupt Arm Test',
      updatedAt: new Date().toISOString(),
      pieceCount: 5,
      previewSvg: badSvg,
      snapshot: {
        version: 2,
        svg: badSvg,
        outline: { d: badArmD, stroke: '#0a0a0c', strokeWidth: '8' },
        state: {
          plating: '#0a0a0c',
          outlineW: 8,
          selected: 'body',
          regions: {
            body: { finish: 'solid', color: '#7b5cff' },
            face: { finish: 'solid', color: '#ffffff' },
            eyeL: { finish: 'solid', color: '#000000' },
            eyeR: { finish: 'solid', color: '#000000' },
            mouth: { finish: 'solid', color: '#000000' },
          },
        },
      },
    }];
    localStorage.setItem('errl_designer_library_v1', JSON.stringify(entries));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await expect(frame.locator('#openLibrary')).toBeVisible({ timeout: 15000 });
  await frame.locator('#openLibrary').click();
  await frame.locator('#pinLibraryBody .pin-library-item').first().getByRole('button', { name: 'Load' }).click();
  await expect(frame.locator('#pinLibraryDialog')).toBeHidden();

  const healedD = await frame.locator('#outline-plating').getAttribute('d');
  expect(healedD?.startsWith('M717 0')).toBe(true);
  expect(/^M\s*103\.60\s+1227\.30/i.test((healedD || '').trim())).toBe(false);
});

test('errl designer: stage backdrop switcher persists and never pollutes exported SVG', async ({ page }) => {
  const frame = await loadDesigner(page);

  await frame.locator('[data-stage-bg-btn="none"]').click();
  await expect(frame.locator('.stage')).toHaveAttribute('data-stage-bg', 'none');

  await frame.locator('[data-stage-bg-btn="white"]').click();
  await expect(frame.locator('.stage')).toHaveAttribute('data-stage-bg', 'white');
  await expect(frame.locator('.stage')).toHaveAttribute('data-stage-theme', 'light');

  await frame.locator('[data-stage-bg-btn="rgb"]').click();
  await expect(frame.locator('.stage')).toHaveAttribute('data-stage-bg', 'rgb');
  await expect(frame.locator('.stage-bg-popover')).toBeVisible();

  await frame.locator('[data-stage-bg-btn="scenery"]').click();
  await expect(frame.locator('.stage')).toHaveAttribute('data-stage-bg', 'scenery');
  await frame.locator('[data-scenery-btn="daylight"]').click();
  await expect(frame.locator('.stage')).toHaveAttribute('data-stage-scenery', 'daylight');
  await expect(frame.locator('.stage')).toHaveAttribute('data-stage-theme', 'light');

  // Ensure #pinSVG itself has no injected background rect
  const hasBgRect = await frame.locator('#pinSVG').evaluate((svg: Element) => {
    return Array.from(svg.children).some((c) => c.tagName.toLowerCase() === 'rect');
  });
  expect(hasBgRect).toBe(false);

  // Persists across reload
  await page.reload({ waitUntil: 'networkidle' });
  await expect(frame.locator('.stage')).toHaveAttribute('data-stage-bg', 'scenery', { timeout: 15000 });
  await expect(frame.locator('.stage')).toHaveAttribute('data-stage-scenery', 'daylight');
});

test('errl designer: numeric wire/outline width readouts and steppers stay synced', async ({ page }) => {
  const frame = await loadDesigner(page);

  const initialWire = await frame.locator('#wireW').inputValue();
  const initialOutline = await frame.locator('#outlineW').inputValue();
  await expect(frame.locator('#wireWNum')).toHaveValue(initialWire);
  await expect(frame.locator('#outlineWNum')).toHaveValue(initialOutline);

  const expectedNextWire = String(Math.min(16, Number(initialWire) + 1));
  await frame.locator('#wireWInc').click();
  await expect(frame.locator('#wireWNum')).toHaveValue(expectedNextWire);
  await expect(frame.locator('#wireW')).toHaveValue(expectedNextWire);

  await frame.locator('#outlineWNum').fill('12');
  await frame.locator('#outlineWNum').dispatchEvent('change');
  await expect(frame.locator('#outlineW')).toHaveValue('12');
  expect(await frame.locator('#outline-plating').getAttribute('stroke-width')).toBe('42');

  await frame.locator('#outlineWDec').click();
  await expect(frame.locator('#outlineWNum')).toHaveValue('11');
  await expect(frame.locator('#outlineW')).toHaveValue('11');
});

test('errl designer: Avatar FX (gradient, static, outline finish) round-trips with accessories disabled', async ({ page }) => {
  const frame = await loadDesigner(page);
  await page.evaluate(() => localStorage.removeItem('errl_designer_library_v1'));

  // Accessories section should be hidden while disabled
  await expect(frame.locator('[data-ui-part="designer-accessories"]')).toBeHidden();

  // Apply Rainbow gradient on Body
  await frame.locator('#finishRow [data-finish="gradient"]').click();
  await expect(frame.locator('#fillGradientSection')).toBeVisible();
  await frame.locator('#fillGradientGrid [data-fill-grad="rainbow"]').click();
  await frame.locator('#fillGradientDirs [data-fill-grad-dir="diag1"]').click();
  expect(await frame.locator('#region-body path').first().getAttribute('fill')).toBe('url(#rainbow-diag1)');

  // Switch to Outline tab and apply Glow outline finish
  await frame.locator('#tabOutlineBtn').click();
  await expect(frame.locator('#appearanceOutlinePane')).toBeVisible();
  await frame.locator('#outlineFinishRow [data-outline-finish="glow"]').click();
  expect(await frame.locator('#outline-plating').getAttribute('filter')).toContain('glow-fx-outer-outline');
  await expect(frame.locator('#region-body path[data-stroke-overlay="1"]')).toHaveCount(1);

  // Switch back to Fill tab and test Static on Eye L
  await frame.locator('#tabFillBtn').click();
  await frame.locator('#region-eyeL path').first().click();
  await frame.locator('#finishRow [data-finish="static"]').click();
  await expect(frame.locator('#staticRoughnessSection')).toBeVisible();
  expect(await frame.locator('#region-eyeL path').first().getAttribute('filter')).toContain('static-fx-eyeL');

  // Save, Reset, Reload from Library and confirm Gradient + Outline FX + Static persist
  await frame.locator('#saveDesign').click();
  await frame.locator('#saveDesignName').fill('FX Crown Errl');
  await frame.locator('#saveNewBtn').click();
  await expect(frame.locator('#saveDesignDialog')).toBeHidden();

  page.once('dialog', (d) => d.accept());
  await frame.locator('#resetAll').click();

  await frame.locator('#openLibrary').click();
  await frame.locator('#pinLibraryBody .pin-library-item').first().getByRole('button', { name: 'Load' }).click();
  await expect(frame.locator('#pinLibraryDialog')).toBeHidden();
  await expect(frame.locator('#errl-accessory-crown')).toHaveCount(0);
  expect(await frame.locator('#region-body path').first().getAttribute('fill')).toBe('url(#rainbow-diag1)');
  expect(await frame.locator('#outline-plating').getAttribute('filter')).toContain('glow-fx-outer-outline');
  expect(await frame.locator('#region-eyeL path').first().getAttribute('filter')).toContain('static-fx-eyeL');
});

test('errl designer: Cloud Errls library shows badges, loads compact v3 state, and saves compact state', async ({ page }) => {
  await page.route('https://forum.errl.wtf/**', (route) => route.abort());
  await page.addInitScript(() => {
    if (window !== window.top) return;
    const savedCalls: any[] = [];
    (window as any).__cloudSaveCalls = savedCalls;
    const sampleSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1500 2100">
      <g id="region-body"><path data-region="body" d="M717 0 L1400 0 L1400 2000 L0 2000 Z" fill="#06b6d4" stroke="#0a0a0c"/></g>
      <g id="region-face"><path data-region="face" d="M541 197 L900 197 L900 900 L300 900 Z" fill="#ffffff" stroke="#0a0a0c"/></g>
      <g id="region-eyeL"><path data-region="eyeL" d="M318 405 L390 405 L390 600 L318 600 Z" fill="#ff34f5" stroke="#0a0a0c"/></g>
      <g id="region-eyeR"><path data-region="eyeR" d="M726 396 L800 396 L800 600 L726 600 Z" fill="#ff34f5" stroke="#0a0a0c"/></g>
      <g id="region-mouth"><path data-region="mouth" d="M467 932 L600 932 L600 1000 L467 1000 Z" fill="#000000" stroke="#0a0a0c"/></g>
      <path id="outline-plating" fill="none" stroke="#0a0a0c" d="M717 0 L1400 0 L1400 2000 L0 2000 Z"/>
    </svg>`;
    const mockUser = { id: 'u1', username: 'test_errl', avatarUrl: '' };
    const mockDesigns = [{
      id: 'cloud-errl-1',
      name: 'Cloud Galaxy',
      url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sampleSvg)}`,
      piece_count: 5,
      updated_at: Date.now(),
      in_gallery: true,
      is_cover: true,
    }];
    const mockSession = {
      shouldConnectForum: () => true,
      getForumOrigin: () => 'https://forum.errl.wtf',
      getForumLoginUrl: () => 'https://forum.errl.wtf/?mode=login',
      getCachedSessionSnapshot: () => ({ loaded: true, connected: true, user: mockUser }),
      getSession: async () => ({ loaded: true, connected: true, user: mockUser }),
      listCloudErrlDesigns: async () => ({ ok: true, designs: mockDesigns, limit: 30 }),
      getCloudErrlDesign: async () => ({
        ok: true,
        design: {
          ...mockDesigns[0],
          state_json: JSON.stringify({
            version: 3,
            state: {
              plating: '#0a0a0c',
              outlineW: 10,
              accessory: 'halo',
              regions: {
                body: { finish: 'solid', color: '#06b6d4' },
                face: { finish: 'solid', color: '#ffffff' },
                eyeL: { finish: 'solid', color: '#ff34f5' },
                eyeR: { finish: 'solid', color: '#ff34f5' },
                mouth: { finish: 'solid', color: '#000000' },
              },
            },
            outline: { stroke: '#0a0a0c', strokeWidth: '10' },
            meta: { name: 'Cloud Galaxy' },
          }),
        },
      }),
      saveCloudErrlDesign: async (payload: any) => {
        savedCalls.push(payload);
        return { ok: true, design: { id: payload.id, name: payload.name, url: 'https://forum.errl.wtf/api/media/errl-designs/mock.svg' } };
      },
      renameCloudErrlDesign: async () => ({ ok: true }),
      deleteCloudErrlDesign: async () => ({ ok: true }),
    };
    Object.defineProperty(window, 'errlSession', {
      get: () => mockSession,
      set: () => {},
      configurable: true,
    });
  });

  const frame = await loadDesigner(page);
  await frame.locator('#openCloudLibraryBtn').click();
  await expect(frame.locator('#pinLibraryDialog')).toBeVisible();
  await expect(frame.locator('#libCloudBar')).toContainText('@test_errl');
  await expect(frame.locator('#pinLibrarySub')).toContainText('Signed in as @test_errl');
  await expect(frame.locator('#pinLibraryBody')).toContainText('Cloud Galaxy');
  await expect(frame.locator('#pinLibraryBody')).toContainText('☁ Cloud');
  await expect(frame.locator('#pinLibraryBody')).toContainText('★ Cover');

  await frame.locator('#pinLibraryBody .pin-library-item').first().getByRole('button', { name: 'Load' }).click();
  await expect(frame.locator('#pinLibraryDialog')).toBeHidden();
  await expect(frame.locator('#activeDesignBadge')).toContainText('☁ Cloud Galaxy');
  await expect(frame.locator('#errl-accessory-halo')).toHaveCount(0);
  await expect(frame.locator('#outlineWNum')).toHaveValue('10');

  // Re-save and verify compact v3 state payload (no redundant svg string, < 50 KB)
  await frame.locator('#saveDesign').click();
  await expect(frame.locator('#saveDialogDest')).toContainText('Cloud Errls');
  await frame.locator('#saveOverwriteBtn').click();
  await expect(frame.locator('#saveDesignDialog')).toBeHidden();

  const savedCalls = await page.evaluate(() => (window as any).__cloudSaveCalls);
  expect(savedCalls.length).toBe(1);
  expect(savedCalls[0].state.version).toBe(3);
  expect(savedCalls[0].state.svg).toBeUndefined();
  expect(JSON.stringify(savedCalls[0].state).length).toBeLessThan(50000);
});

test('errl designer: Pull Forum Face imports 4 extra eyes with exact pivot-converted transforms', async ({ page }) => {
  await page.route('https://forum.errl.wtf/**', (route) => route.abort());
  await page.addInitScript(() => {
    if (window !== window.top) return;
    const eyeLD = 'M318 405 L390 405 L390 600 L318 600 Z';
    const eyeRD = 'M726 396 L800 396 L800 600 L726 600 Z';
    const faceD = 'M541 197 L900 197 L900 900 L300 900 Z';
    const mouthD = 'M467 932 L600 932 L600 1000 L467 1000 Z';
    const getSessionCalls: any[] = [];
    (window as any).__getSessionCalls = getSessionCalls;
    const mockUser = {
      id: 'u1',
      username: 'multi_eye_errl',
      avatarUrl: '',
      avatarState: {
        accessory: 'crown',
        layers: [
          { id: 'face', type: 'face', d: faceD, color: '#ffffff', stroke: '#0a0a0c', strokeWidth: 8, x: 0, y: 0, scale: 1, rotation: 0 },
          { id: 'eyeL', type: 'eye', d: eyeLD, color: '#34e1ff', stroke: '#0a0a0c', strokeWidth: 6, x: 0, y: 0, scale: 1, rotation: 0 },
          { id: 'eyeR', type: 'eye', d: eyeRD, color: '#ff34f5', stroke: '#0a0a0c', strokeWidth: 6, x: 0, y: 0, scale: 1, rotation: 0 },
          { id: 'mouth', type: 'mouth', d: mouthD, color: '#000000', stroke: '#0a0a0c', strokeWidth: 6, x: 0, y: 0, scale: 1, rotation: 0 },
          { id: 'eye-1', type: 'eye', d: eyeLD, color: '#ff1744', stroke: '#ffffff', strokeWidth: 4, x: 40, y: -60, scale: 0.7, rotation: 15, flipX: -1, flipY: 1 },
          { id: 'eye-2', type: 'eye', d: eyeRD, color: '#00e676', stroke: '#ffffff', strokeWidth: 4, x: -35, y: 80, scale: 0.65, rotation: -20, flipX: 1, flipY: 1 },
          { id: 'eye-3', type: 'eye', d: eyeLD, color: '#ffea00', stroke: '#0a0a0c', strokeWidth: 4, x: 110, y: 20, scale: 0.5, rotation: 0, flipX: 1, flipY: 1 },
          { id: 'eye-4', type: 'eye', d: eyeRD, color: '#7c4dff', stroke: '#0a0a0c', strokeWidth: 4, x: -95, y: -45, scale: 0.8, rotation: 30, flipX: -1, flipY: 1 },
        ],
      },
    };
    const mockSession = {
      shouldConnectForum: () => true,
      getForumOrigin: () => 'https://forum.errl.wtf',
      getForumLoginUrl: () => 'https://forum.errl.wtf/?mode=login',
      getCachedSessionSnapshot: () => ({ loaded: true, connected: true, user: mockUser }),
      getSession: async (opts: any) => {
        getSessionCalls.push(opts || {});
        return { loaded: true, connected: true, user: mockUser };
      },
      listCloudErrlDesigns: async () => ({ ok: true, designs: [], limit: 30 }),
      saveCloudErrlDesign: async () => ({ ok: true }),
    };
    Object.defineProperty(window, 'errlSession', {
      get: () => mockSession,
      set: () => {},
      configurable: true,
    });
  });

  const frame = await loadDesigner(page);
  await frame.locator('#syncPullForum').click();
  await expect(frame.locator('#syncStatusMsg')).toContainText('4 extra pieces pulled');
  await expect(frame.locator('#region-extras path')).toHaveCount(4);
  await expect(frame.locator('#piecesCountBadge')).toHaveText('9');
  await expect(frame.locator('#extraPartsCount')).toHaveText('4');

  // Verify getSession was called with forceRefresh: true
  const calls = await page.evaluate(() => (window as any).__getSessionCalls);
  expect(calls.some((c: any) => c && c.forceRefresh === true)).toBe(true);

  // Verify exact pivot-converted bounding-box center for all 4 extra eyes against Forum FACE_CENTER math
  const checks = await frame.locator('#region-extras g').evaluateAll((groups: Element[]) => {
    const fcX = 561.5;
    const fcY = 682.5;
    const expected = [
      { x: 40, y: -60, scale: 0.7, rotation: 15, flipX: -1, flipY: 1, color: '#ff1744' },
      { x: -35, y: 80, scale: 0.65, rotation: -20, flipX: 1, flipY: 1, color: '#00e676' },
      { x: 110, y: 20, scale: 0.5, rotation: 0, flipX: 1, flipY: 1, color: '#ffea00' },
      { x: -95, y: -45, scale: 0.8, rotation: 30, flipX: -1, flipY: 1, color: '#7c4dff' },
    ];
    return groups.map((g, idx) => {
      const p = g.querySelector('path') as SVGPathElement;
      const b = p.getBBox();
      const bx = b.x + b.width / 2;
      const by = b.y + b.height / 2;
      const t = expected[idx];
      // Forum transform applied to bbox center (bx, by)
      const rad = (t.rotation * Math.PI) / 180;
      const vx = bx - fcX;
      const vy = by - fcY;
      const rx = vx * Math.cos(rad) - vy * Math.sin(rad);
      const ry = vx * Math.sin(rad) + vy * Math.cos(rad);
      const expX = rx * (t.scale * t.flipX) + fcX + t.x;
      const expY = ry * (t.scale * t.flipY) + fcY + t.y;

      // Actual transformed point via group's SVGMatrix
      const svg = g.ownerSVGElement!;
      const pt = svg.createSVGPoint();
      pt.x = bx;
      pt.y = by;
      const mat = (g as SVGGraphicsElement).getCTM();
      const rootMat = (svg.querySelector('#errl-stage-root') as SVGGraphicsElement).getCTM();
      const relMat = rootMat!.inverse().multiply(mat!);
      const actual = pt.matrixTransform(relMat);
      return {
        color: p.getAttribute('fill'),
        expectedColor: t.color,
        dx: Math.abs(actual.x - expX),
        dy: Math.abs(actual.y - expY),
      };
    });
  });

  expect(checks.length).toBe(4);
  for (const c of checks) {
    expect(c.color).toBe(c.expectedColor);
    expect(c.dx).toBeLessThan(1.5);
    expect(c.dy).toBeLessThan(1.5);
  }
});
