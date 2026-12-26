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
