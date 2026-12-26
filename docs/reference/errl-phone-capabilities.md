# Errl Phone: capabilities and extension guide

**Status:** Current as of 2026-12-26
**Audience:** Implementers extending the landing “Errl Phone” control panel, WebGL layer, or related tests.

This is the durable reference for the Phone UI, layer model, WebGL contract, storage keys, and tests. Session-by-session history lives in local-only `05-Logs/` (untracked).

---

## What the Errl Phone is

- **UI:** `aside#errlPanel` — compact floating control surface (default `~338×540` on desktop via `250×400 × 1.35`, compact `min(92vw, 300px) × min(68dvh, 450px)` on mobile; user-scalable/stretchable up to `720×880`).
- **Navigation:** single `.phone-tabs-pill` bottom switcher with gliding concentric `#phoneDockIndicator`:
  - **Play (6 equal slots):** `Home | Bubbles | Nav | Errl | Paint | More ▴`
  - **More (4 equal slots, expands the pill):** `Scene | BG & FX | Prefs | Dev`
  - Active slider animation strip (`#phoneAnimBar`) and a compact 1-line bottom action bar (`Undo | Redo | Reset | Save | ★ Default (admin) | ↑` tucked under the scrollbar) sit pinned above the switcher; **Draft-until-Save** keeps edits in memory until **Save** is clicked (`.is-dirty` glow indicates unsaved changes that revert on leave/reload). Tab labels stay color-coded neon, visible Phone text enforces a `>= 10px` floor, and swatch/skin hovers use clipped-safe micro-lift (`reduced-motion` aware).
- **Chrome:** top corner `Stretch (↖↘)` and `Close (×)` buttons, `#phone-vibe-bar` (drag handle) centered above `#phone-profile-strip`.
- **Code:** markup in `src/index.html`, thin orchestrator in `src/apps/landing/scripts/portal-app.js` (~1.3k lines), Phone modules in `src/apps/landing/scripts/phone/` (`state-bundle.js`, `history.js`, `phone-ui.js`, `presets.js`, `debug-harness.js`, `tab-resets.js`, `slider-anim.js`, `bubble-swatches.js`, `phone-reveal-ui.js`), landing helpers in `src/apps/landing/scripts/landing/` (incl. `bubble-lab-*.js`, `nav-modes.js`, `nav-lab-controls.js`), constants/defaults in `portal-constants.js`, styles in `src/apps/landing/styles/landing/` (`phone-shell.css`, `phone-controls.css`, `phone-modern-and-zen.css`, `phone-reveal.css`), extras in `phone-account-bridge.mjs` and `phone-border-fx.mjs`.
- The phone starts **hidden** until unlocked (gesture or `?dev=1`).

---

## Visual layer model (do not confuse these)

| Layer / tab | Canvas / system | Role |
|-------------|-----------------|------|
| **Rising Bubbles (RB)** | `#riseBubbles` (Bubble Lab Canvas 2D; `window.errlRisingBubblesThree` shim; `#riseBubblesFront` kept cleared/hidden) | Background-to-foreground ambient bubble field rendered strictly **behind** Errl with calm **`0.45×`** default rise speed and gentle toggleable Errl avoidance (`avoidErrl: true`, `avoidErrlStrength: 0.35`): 12 palettes, 8 shapes, 8 blendable fills incl. face-only `errl-face-2.svg` avatars, multi-select `Mix` + `Shuffle`, Pick/Pin/Clone/Delete |
| **GL Particles (BG & FX → GL)** | WebGL (Pixi / Errl FX, `webgl.js`) | **Background** GPU bubble layers behind the scene; sliders `bgSpeed`, `bgDensity`, `glAlpha` |
| **Backdrop (BG & FX → Backdrop)** | ErrlBG DOM + optional shimmer/vignette | Static page background system; toggles mount ErrlBG when needed. Shimmer/vignette are not GL particle sliders. |
| **GL overlay (BG & FX → Backdrop)** | WebGL gradient overlay in `webgl.js` | Screen-space gradient; **Alpha / DX / DY** — wobble/ripple; pointer-driven when active |
| **Scene tint (Prefs)** | `errlGLSetMood` | Subtle color grade on the WebGL stack (mood buttons) |

**BG & FX → Color:** Use **Target** to pick which material layer to tint (e.g. `Particles` = GL background bubbles, `Rising Bubbles` = `#riseBubbles` + `#riseBubblesFront`).

When adding features, name the layer in UI copy to avoid “nothing happens” reports.

---

## Play vs. More tabs (Option B)

| Row | Tab | Contents |
|-----|-----|----------|
| **Play** | **Home** | Quick Play controls (all 5 real modes: `Ambient`, `Fling & Pop`, `Repel`, `Zero-G`, `Oil Rain`, dynamic global presets, Errl Size, Bubbles slider wired directly to `window.errlBubbleLab`, `Burst / Zen / Reset`), `?` guide (Draft vs Save), and 2×2 **Explore Errl Portal** card grid |
| **Play** | **Bubbles (`rb`)** | Live summary (`Form · Palette`) + `Shuffle` (`Motion | Style | Pick` sub-tabs): 5 interaction modes, core motion sliders (`0.45×` default rise speed), **Pointer, Ripples & Errl** (with **Avoid Errl** toggle + conditional **Avoid Strength** slider at `0.35×` default) and **Spawn Shaping & Jumbo** accordions, 12 palettes, 8 shapes, 8 blendable fills incl. face-only Errl avatar sprites, multi-select `Mix` + per-section `Shuffle`, Pick/Pin/Clone/Delete |
| **Play** | **Nav (`nav`)** | `Mode | Look | Orbs` sub-tabs: 5 Nav Bubble layout modes (mode-aware labels + **Spacing** slider, lines behind Errl, Dev-gated `Pair with …`), grab-and-hold drag physics, Palette/Finish `Mix` + `Shuffle`, luminance-aware **Label Text** (`Auto | Light | Dark`), streamlined 7-swatch **Bubble Skins & Custom Upload** grid (auto-clears on palette pick), and per-orb overrides (incl. custom **Label text** & **Palette override**) |
| **Play** | **Errl (`errl`)** | Character scale, outline thickness, Classic SVG Goo, opt-in WebGL Goo, and clean `Paint Errl` / `Full Designer ↗` actions |
| **Play** | **Paint (`paint`)** | Live Errl paint editor iframe (`#pinWidgetFrame`, `pin` alias preserved for compatibility), tour banner (`#pinTourBanner` → `?` toggle) |
| **More** | **Scene (`scene`)** | Built-in presets (**Atmospheric** default, **Portal Classic**), v2 Saved & Global Presets with per-section scope chips (`Bubbles`, `Nav`, `Errl`, `BG & FX`), optional descriptions, update/delete, Admin Site Default box, `?scenePreset=<slug>` link copy, and **Scroll Orbit** with live readout across all 5 Nav modes |
| **More** | **BG & FX (`bg`)** | `Backdrop | Color | GL` sub-tabs merging background atmosphere/underlay/GL wave overlay, per-layer Hue/Sat/Intensity/Timeline, and GL background particles |
| **More** | **Prefs (`hud`)** | Zen Mode, Auto Zen, Phone Size, Forum-matched Site Style swatches, WebGL Scene Tint, Border FX accordion, Audio accordion, and Accessibility accordion |
| **More** | **Dev (`dev`)** | Live diagnostics (`Account` with Forum role labels, `Nav Mode`, `Bubbles`, `Defaults` showing `Unsaved draft` / `Saved local v3` / `Admin Global` / `Shipped default`, `Site style`, `WebGL`, `Auto Zen`, live-updating `Viewport`), UI Inspector toggle (`window.errlUiInspector`), Perf-Safe / DPR Cap (incl. `#riseBubbles`) / `BG Particles` / layer debug toggles, Nav Pair Btns toggle (`errl_dev_show_nav_pair_v1`), Admin Global Site Default publish/revert, offline local `<canvas>` PNG capture, export/import settings (incl. `bubbleLab`/`nav.lab`/`scene`), snapshot, and session logs |

**Tab resets:** every tab has a reset button; `applyRepoTabReset` (`src/apps/landing/scripts/phone/tab-resets.js`) restores defaults from `src/apps/landing/config/errl-defaults.json` with shared fallback constants in `src/apps/landing/scripts/portal-constants.js`.

---

## Phone sizing, stretch & previews

- **Stretch-to-any-size:** `#phoneResizeHandle` (top-left corner) stretches freely up to `720×880`; persisted in `errl_phone_custom_rect_v1`. Double-click the handle or adjust HUD Panel Size to reset. Dragging `#phone-vibe-bar` moves the Phone at its exact current size (double-click docks).
- **Size presets:** `Compact` / `Default` / `Large` / `Custom` via `#errlPhonePanelSize` (`errl_phone_size_v1`); mobile large toggle `#errlPhoneMobileLarge` (`errl_phone_mobile_large_v1`).
- **Real-site preview strip:** each visual tab shows a cropped screenshot of the live portal layer from `public/phone-previews/{errl,rb,scene,bg,hue,nav,glb}.jpg`.
- **Undo/Redo:** history covers sliders, presets, GL moods, Zen Mode, and Scene controls (`__errlRecordExternalHistory` for external changes).

---

## Scene tab

Implementation: `src/apps/landing/scripts/scene-phone-controls.ts`, `src/apps/landing/scene/bridge/sceneControls.ts`, `scene-presets.ts`.

| Concern | Behavior |
|---------|----------|
| **Nav render mode** | **Classic DOM** orbiting bubbles only (layout migration v3). Legacy Metaball values are coerced to DOM on load. |
| **Presets** | `Atmospheric (Default)` and `Portal Classic` — both DOM; applying writes `bundle.scene` and syncs the relevant controls. |
| **Zen Mode** | Toggle (`#zenModeToggle`) or `/?zen=1` hides nav bubbles while keeping Errl and Rising Bubbles active. Exit via `#errlZenExitBtn` pill or `Esc`. |
| **Auto Zen** | Idle Auto Zen (~60s default, `errl_auto_zen_v1`) fades nav; wakes on mouse/key input. |
| **`window.errlSceneControls`** | Read/write `bundle.scene`; changes record into Phone Undo/Redo history. Event: `errl:scene-controls-changed`. |
| **Shareable query** | `buildSceneQuery()` emits `scenePreset=` when set. |
| **Scroll → nav motion** | Wheel/touch on the landing page drives `window.errlSceneScroll` (continuous unwrapped turns across all 5 Nav modes; no `.errl-scroll-runway` blocker). Tune **Scroll pull** on the Scene tab; disable with `?scrollNav=0` or pull `0`. Respects reduced motion. |

**Metaball lab** `/fx/metaball-lab/` is retired and redirects to `/studio/`. Historical shader code lives only in the local archive + git history.

---

## Phone unlock gestures

| Input | Gesture |
|-------|---------|
| Touch / pen | **Double-tap** Errl (within ~350ms, 12px drift max) |
| Mouse | **Long-press** ~800ms on Errl |
| Dev | `?dev=1` skips gesture |

Config: `src/apps/landing/config/scene-defaults.json` → `devPhoneUnlock`. Code: `src/apps/landing/scripts/dev-phone-unlock.js`. Global: `window.errlDevPhoneUnlock` (`isUnlocked()`, `unlock()`), event `errl:dev-phone-unlocked`.

---

## WebGL init contract (`webgl.js`)

`init()` is synchronous up to texture `img.src` assignment; the Errl texture finishes in `img.onload`. Anything needing `particles`, `bubblesFXLayers`, `filter` (goo), `moodFilter`, or `overlay` used to run before onload and silently no-op.

**Current behavior**

- **Pending queues** flush in `runPostInitFlush()` after the texture loads and the stage is ready.
- Covered APIs: burst, `errlGLSetBubbles`, `errlGLSetGoo`, `errlGLSetMood`, `errlGLSetOverlay`, `errlGLShowOrbs`.
- **`window.errlGLLoaded`** is set `true` after a successful flush path.
- **`errl:webgl-ready`** — window event when the layer is ready for consumers.
- **`errl:webgl-unavailable`** — e.g. missing canvas or `PIXI` (burst path).
- **`errl:webgl-error`** — e.g. texture `onerror` (load failure).

**UI:** `portal-app.js` can show a line in `#errlGlHint` (HUD) on unavailable/error. Burst tooltip references WebGL + Pixi.

**Cold start:** `enableErrlGL()` is invoked from `setBubs`, rotate skins, `glbRandom` / `navRandom`, and Slow Gradient so slider-driven state merges into the queue instead of being dropped.

**Opt-in:** PixiJS is self-hosted at `/vendor/pixi.min.js`; WebGL layers start hidden and only mount when enabled.

---

## Border FX (opt-in experiment)

HUD tab → **Border FX (Experiment)** accordion. Controller: `src/apps/landing/scripts/phone-border-fx.mjs`; storage key **`errl_phone_border_fx_v2`**. Modes: `off`, `diffraction`, `jumper`, `static`, `snake`, `audio` (Audio Wave). Pauses when minimized, hidden, or reduced-motion/perf-safe; never blocks pointer events. Full details: [border-fx-experiments.md](./border-fx-experiments.md).

---

## localStorage keys (user-facing / migration)

| Key | Purpose |
|-----|---------|
| `errl_portal_settings_v1` | Unified settings bundle (`version: 3`; stores `ui`, sliders, `rb`, `hue`, `scene`, custom presets) |
| `errl_dev_unlock_v1` | Phone unlocked via gesture |
| `errl_keep_phone_unlocked_v1` | Persist unlocked state across loads |
| `errl_phone_custom_rect_v1` | Custom stretched Phone rect |
| `errl_phone_expanded_v1`, `errl_phone_expanded_pos_v1`, `errl_phone_min` | Expand/minimize state (position no longer restored across loads) |
| `errl_phone_size_v1`, `errl_phone_mobile_large_v1` | Size preset / mobile large toggle |
| `errl_a11y_comfort_v1` | Comfort & accessibility prefs (`reduce`, `contrast`, `invert`) |
| `errl_auto_zen_v1` | Idle Auto Zen setting |
| `errl_phone_border_fx_v2` | Border FX experiment state (mic never persisted) |
| `errl_rb_score_state_v3` | Rising Bubbles scoring state (`session`, `lifetime`, `high`, mode meta) |
| `errl_rb_mode_scores_v2`, `errl_rb_mode_high_v2`, `errl_rb_collect_high_v1` | Legacy keys read once by migration into `v3` |
| `errl_portal_show_design_nav` | Show Design nav entry (`'true'` only) |
| `errl_portal_last_preset_v1`, `errl_scene_last_preset_v1` | Last applied presets |
| `errl_pin_tour_dismissed_v2` | Pin tab tour banner dismissed (bump version to re-show once) |
| `errl_ui_defaults`, `errl_ui_prefs_v1` | UI defaults/preferences |
| `errl_debug_flags_v1`, `errl_debug_dpr` | `window.errlDebug` flags |

---

## DOM and CSS hooks (notable)

| Id / class | Role |
|------------|------|
| `#errlGlHint` | Short WebGL status / error line under Burst (HUD) |
| `#errlIdleStreak` + `.errl-idle-streak__line` | Rare horizontal streak; disabled for reduced motion |
| `.sliderRow--a11y` | Accessibility rows: full text labels, no ellipsis |
| `.panel-minimized-label` | “Customize” under the minimized fab |
| `.pin-tour-show-btn` (`#pinTourShow`) | Re-opens the Pin tour |
| `#phoneResizeHandle`, `#phone-vibe-bar`, `#phoneDockIndicator` | Stretch resize, drag/move, active tab glide |
| `.phone-preview-strip` | Per-tab live-site preview strip |
| `#phoneBorderFxAccordion` | Border FX experiment controls |
| `#errlComfortTrigger`, `#errlComfortPanel`, `#comfortLiveStatus` | Comfort & Accessibility popover |

---

## Tests

- `tests/scene-prewarm.spec.ts` — default direct landing, stale metaball coercion, `?intro=1` Arrival, Scene tab presets.
- `tests/errl-phone-unlock.spec.ts` — desktop long-press unlock.
- `tests/portal-upgrades.spec.ts` — Comfort popover, Atmospheric default + RB modes, Errl Designer Full/Face sync.
- `tests/site-health.spec.ts` — route health, Browse drawer, Gallery, Studio/Vault, Phone sizing/BG/WebGL/Undo-Redo/Dev defaults, nav bubble clicks, Account Hub, Auto Zen.
- `tests/gallery-floating-hall.spec.ts` — Gallery views, density, lightbox.
- `tests/designer-mobile-layout.spec.ts` — Errl Designer stage-left/controls-right layout (incl. the Phone's Mini Designer pin widget Split mode and region sheet) at 390/768/1440px.
- `tests/errl-designer-features.spec.ts` — Errl Designer selection overlay, duplication/Pieces tracker, flips/transforms, and Save/Library modals.

Run: `npm run portal:test`

---

## Rising Bubbles multi-mode scoring

- **Classic Throw:** scores off-screen throws and flick hits; combo multiplier increases when qualifying throws chain within a short window.
- **Pop:** scores each pop with a cadence multiplier based on recent pop speed (decays with idle gaps).
- **Collect:** scores overlap collection with streak multiplier; long inactivity resets streak.
- **Totals:** HUD shows mode score (session), mode high, and lifetime total.
- **HUD labeling:** top-left score label uses the active mode name (`Classic Throw`, `Pop`, `Collect`).
- **Architecture:** legacy Three.js `rise-bubbles-three.js` was retired in favor of **Bubble Lab 2D** on `#riseBubbles` / `#riseBubblesFront`; `window.errlRisingBubblesThree` remains as a compatibility shim.

---

## Future work (ideas to build on)

- **Bubbles / textures:** validate `BASE_URL` asset paths if `BubblesFX texture load failed` reports persist.
- **ErrlBG vs GL:** consider collapsing BG advanced controls if the tab stays long; keep GL overlay help next to Alpha/DX/DY.
- **Idle streak:** tune interval/density or tie to a perf-safe preset; keep gated on reduced motion.
- **Events:** listeners for `errl:webgl-ready` can enable Burst styling or lazy features without polling `errlGLLoaded`.
- **Tests:** add coverage for stretch resize persistence, Border FX mount/mode switch, Saved scene presets, and Phone Undo/Redo across tabs.

---

## File checklist for changes in this area

- `src/apps/landing/scripts/webgl.js` — init, queues, public `window` APIs.
- `src/apps/landing/scripts/portal-app.js` — thin landing orchestrator (~1.3k lines).
- `src/apps/landing/scripts/phone/*` — `state-bundle.js`, `history.js`, `phone-ui.js`, `presets.js`, `debug-harness.js`, `tab-resets.js`.
- `src/apps/landing/scripts/landing/*` — `nav-orbit.js`, `nav-audio.js`, `nav-skins.js`, `classic-goo.js`, `rising-bubbles-controls.js`, `zen-mode.js`, `comfort-a11y.js`.
- `src/apps/landing/scripts/portal-constants.js` — shared storage keys, event names, layout version, and fallback defaults.
- `src/apps/landing/scripts/phone-border-fx.mjs` — Border FX controller.
- `src/index.html` — panel markup, copy, `#errlGlHint`, resize handle, preview strips.
- `src/apps/landing/styles/landing/*` — `phone-shell.css`, `phone-controls.css`, `phone-modern-and-zen.css`, `comfort-and-a11y.css`, `nav-orbit.css`, `stage-and-errl.css`, `colorizer-modal.css`.
- `src/apps/landing/config/errl-defaults.json` — canonical default slider/reset values.
- `tests/portal-upgrades.spec.ts`, `tests/site-health.spec.ts`, `tests/scene-prewarm.spec.ts` — regressions.

After deploying, confirm production matches the branch (cached bundles on `errl.wtf` can look like an “old” Dev tab layout in screenshots).
