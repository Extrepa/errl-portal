# Portal Notes - 2026-12-21 (Errl Designer Live Preview & Controls Audit)

Fixed the smashed/condensed Live Preview in Errl Designer, scoped Plating & Outlines controls to the currently selected region, and audited/repaired the remaining designer controls and sync paths.

---

## 1. Live Preview & Export Stroke Scaling (`src/apps/static/pages/errl-designer/errl-designer.html`, `src/shared/scripts/errl-design-sync.mjs`)

- **Root cause:** The default mold's `face`, `eyeL`, `eyeR`, and `mouth` paths carried `vector-effect="non-scaling-stroke"` with `stroke-width="6"`. When shrunk into the Live Preview modal (`155px` Portal Home preview, `46px` Forum avatar / corner orb, `28px` mini post avatar) or published to Forum avatars, the strokes stayed a full 6 CSS pixels instead of scaling down, swallowing the face gaps and smashing the features together.
- **Fix:**
  - Removed `vector-effect="non-scaling-stroke"` from `#defaultMold` and normalized all wire (`2–16`) and outline (`2–20`) widths to proportional SVG user-space units (`3.5×` slider value, e.g. `21` for wires and `28` for outline in the `1725.52 × 2291.52` coordinate space).
  - Added `normalizeCloneStrokes()` in `buildStandaloneSVG()` and `buildFaceOnlySVG()` plus non-scaling-stroke conversion in `extractFaceFromFullSvg()` and `mergeFaceIntoFullSvg()` (`src/shared/scripts/errl-design-sync.mjs`, raising max user-space stroke clamp from `25` to `60`) so legacy/imported SVGs also scale cleanly at every display size.

---

## 2. Per-Region Plating & Outlines Scoping (`errl-designer.html`)

- **Root cause:** `setPlating()` iterated over every region group and `#outline-plating` at once, ignoring which region bubble was selected.
- **Fix:**
  - Added per-region `state.strokes` tracking (`body`, `face`, `eyeL`, `eyeR`, `mouth`).
  - Clicking a plating swatch now updates only `targetsFor(state.selected)` (respecting `All` and the **Link both eyes + mouth** checkbox; `#outline-plating` updates when `Body` or `All` is targeted).
  - `selectRegion()` now syncs the active plating swatch highlight to the selected region's stroke color.
  - Presets, built-in library examples, and Randomize continue to apply global plating via `setAllPlating()`.

---

## 3. Designer Controls Audit & Fixes (`errl-designer.html`)

- **Glitter Style chips (`#glitterChips`):** Moved into the main `DOMContentLoaded` controller so they respect `All` and **Link both eyes + mouth**, show active state, and remove `#glitter-region-<key>` overlays from `#glitter-layer` whenever a region switches away from Glitter.
- **Presets & Undo/Redo:** Added missing `id="presetsRow"` so preset clicks push undo history; expanded `captureStyleState()` / `restoreStyleState()`, snapshots, `resetAll()`, `randomizeDesign()`, and `syncPullForum` to preserve per-region `strokes`, scaled `wires`/`outlineW`, and `glitterGrads`, and wired `#resetWires` and `#glitterChips` into undo history.
- **Region sync & context menu:** Fixed `placeInto()` so stroke attributes apply directly to single `<path>` elements (not just descendants), and kept `#finishRow`, `#ctxFinishRow`, `#glitterStyleSection`, and `#wheelHex` synced across both the sidebar and right-click context menu.

---

## 4. Verification & Deploy

- `npm run typecheck` and `npm run build` passed cleanly.
- Verified live in browser on `/errl-designer/`:
  - **Live Preview modal:** Portal Home Preview (`155px`) and all three Forum Avatar Preview rows (`46px`, `28px`, `46px` corner orb) render cleanly with proportional strokes.
  - **Plating scoping:** Selecting `Face` and clicking `Gold` (`#e0b84a`) updated only `#region-face path` while keeping `#region-body path` and `#outline-plating` at `#0a0a0c`; switching back to `Body` restored the `Black Nickel` selection.
  - **Glitter cleanup & Preset + Undo:** Switching Body from `Glitter` (`Gold + Pink`) to `Solid` removed `#glitter-region-body`; applying `Neon Grid` and clicking **Undo** restored the exact prior per-region fills and strokes with zero console errors.
- Committed and deployed to Cloudflare Pages (`https://errl.wtf/`).

---

## 5. Sidebar Reorganization & Mouse/Touch Multi-Region Selection (`errl-designer.html`)

- **Pinned Region Dock (`#regionDock`):** Moved View Mode (`Full Errl` / `Face / Avatar`) and Region Selection into a non-scrolling top dock above `.controls` so the active target is always visible while scrolling.
- **Real Multi-Region Selection:** Replaced the old `Link both eyes + mouth` checkbox with `state.selectedRegions` supporting arbitrary combinations:
  - **Mouse:** `Shift`-click or `⌘`/`Ctrl`-click any region pill or part of Errl directly on the SVG canvas to add/remove regions.
  - **Touch & Mouse:** Added a **`+ Multi`** toggle pill (`#multiSelectToggle`) that switches tapping pills or Errl parts into toggle mode, with a live helper hint (`#regionSelectHint`).
  - **Quick-Select & Live Badge:** Added **`All`** and **`Eyes+Mouth`** quick buttons plus a live **`#editingRegionBadge`** readout (`Body`, `Eye L + Eye R`, `Eyes + Mouth`, `All (5)`).
- **Logical Control Flow:** Reordered scrollable `.controls` into four clear groups: **Fill Color & Finish** → **Plating & Outlines** (with Wire/Outline width sliders and Reset together) → **Quick Starters & Presets** (with Randomize) → **Portal & Forum Sync**.
- **Verified via headless Playwright:** Confirmed section order, pinned dock on scroll, `+ Multi` selecting `Eye L + Eye R` and applying Gold plating exclusively to both eyes while leaving Mouth/Body/Outline untouched, `Eyes+Mouth` and `All (5)` shortcuts, and zero page errors.
