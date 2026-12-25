# Errl Designer Guide

**Last updated:** 2026-12-25
**Routes:** `/errl-designer/` (full unified editor) · `/studio/pin-widget/ErrlPin.Widget/designer` (Pin Widget / Errl Phone Mini Designer)

Errl Designer is the unified static SVG editor for customizing Errl's body, face, eyes, mouth, and duplicated accessory layers. It is built as a standalone HTML/CSS/JS app under `src/apps/static/pages/errl-designer/` (not the retired legacy React app under the former `src/apps/designer/`).

---

## Source files

| File | Role |
|------|------|
| `src/apps/static/pages/errl-designer/index.html` | Shell page with shared Portal header, Browse drawer, and iframe host |
| `src/apps/static/pages/errl-designer/errl-designer.html` | Pure editor markup (`data-ui-part="designer-app"`) copied by `vite/plugins/copy-assets.ts` |
| `src/apps/static/pages/errl-designer/errl-designer.css` | Layout, selection overlay, controls panel, and native `<dialog>` styles |
| `src/apps/static/pages/errl-designer/errl-designer.js` | Interactive SVG editor logic, state history, duplication/layers, Library, and sync |
| `src/apps/static/pages/studio/pin-widget/ErrlPin.Widget/designer.html` | Companion Pin Widget Designer (also embedded in Errl Phone's **Pin** tab) |
| `src/shared/scripts/errl-design-sync.mjs` | Two-way Errl ↔ Forum avatar SVG sync helper (`window.ErrlDesignSync`) |

---

## Modes & layout

- **Full / Face modes:** Toggle between full-body Errl editing and tight face-only framing (`?mode=face`).
- **Stage left, controls right at every width:** Both desktop and mobile viewports keep the SVG stage on the left and the controls panel on the right (including the Pin Widget Designer's Split mode and right-hand region sheet). Only viewports below `360px` fall back to vertical stacking in the pin widget.
- **Presets & live preview:** Apply built-in examples or preview saved designs directly on the stage.

---

## Selection, handles & manipulation

- **`#selection-overlay`:** Crisp dashed bounding boxes, corner handles, hover outlines, and label badges on the stage — **cyan** for the primary selection and **magenta** for multi-select.
- **Pointer disambiguation:** Threshold-based click, drag, and pan handling prevents accidental moves while selecting or panning on mouse and touch screens.
- **Keyboard nudge & dragging:** Selected parts can be dragged directly or nudged with arrow keys.

---

## Duplication, Pieces tracker & transforms

- **Part duplication:** Duplicate parts with `⌘/Ctrl+D`, copy/paste (`C`/`V`), the quick action bar, or the context menu. Duplicates are stored in `extraParts`.
- **Pieces tracker:** Dedicated layer list with z-order controls (`↑`/`↓`), visibility toggle, duplicate, and delete actions.
- **Flips & transforms:** Whole-Errl (`↔`/`↕`) and per-part (`↔`/`↕`, scale, rotate) flip and transform controls.

---

## Save & Library modals (v2 snapshots)

- **Save Design modal:** Native `<dialog>` preview modal (replacing browser `prompt()` dialogs) with a live preview, saved-count badge, and floating toast containing an `Open Library` shortcut.
- **Library modal:** Native `<dialog>` displaying live SVG thumbnails with `Load`, `Rename`, `Delete`, and built-in example entries.
- **Format compatibility:** Saves v2 snapshots while remaining backward-compatible with v1 `dataUrl` entries.

---

## Two-way Forum Avatar sync

`src/shared/scripts/errl-design-sync.mjs` connects Errl Designer with the Forum's **Avatar Studio** (`forum.errl.wtf`):

- Uses shared SVG region IDs (`#region-body`, `#region-face`, `#region-eyeL`, `#region-eyeR`, `#region-mouth`).
- Extracts face markup from full Errl SVGs (`extractFaceFromFullSvg`) and merges Forum avatar edits back into the full body (`mergeFaceIntoFullSvg`).
- Signed-in users sync via Forum endpoint `/api/account/avatar`.

---

## Retired URL redirects (`public/_redirects`)

| Old URL | Redirect |
|---------|----------|
| `/studio/svg-colorer`, `/studio/svg-colorer/*` | `/errl-designer/` (301) |
| `/pin-designer`, `/pin-designer/*` | `/errl-designer/` (301) |
| `/pin-designer-face-only`, `/pin-designer-face-only/*` | `/errl-designer/?mode=face` (301) |

---

## Automated tests

- `tests/designer-mobile-layout.spec.ts` — left-to-right stage/controls layout at 390/768/1440px, desktop splitter drag, Pin Widget Split side-by-side at 390px, right-hand region sheet, and `<360px` stacking fallback.
- `tests/errl-designer-features.spec.ts` — selection overlay, duplication/Pieces tracker, flips/transforms, and Save/Library `<dialog>` modals.
- `tests/portal-upgrades.spec.ts` — Full/Face Errl Designer sync assertions.

Run with `npm run portal:test`. See also: [PROJECT_STATUS.md](../PROJECT_STATUS.md), [PORTAL_MAP.md](../PORTAL_MAP.md).
