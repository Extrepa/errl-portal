# Errl Portal — runtime global API

**Last updated:** 2026-12-26
**Audience:** Agents, landing scripts, Phone panel code, Playwright tests.

The landing page exposes several `window.*` globals and DOM events. Prefer `errlSceneControls` / `errlSceneScroll` for new work, and always guard optional globals (`typeof window.errlX === 'function'`). Canonical `PORTAL_LAYOUT_VERSION`, storage keys, event names, and `FX_COOKIE_NAME` are centralized in `src/apps/landing/scripts/portal-constants.js`.

---

## Boot shell (`src/apps/landing/scripts/boot-shell.js`)

Runs synchronously before first paint. Resolves URL flags, unlocks the Phone, migrates stored settings, sets scene phase/body classes, and applies accessibility preferences.

### URL flags

| Flag | Effect |
|------|--------|
| `?dev=1` | Phone unlocked immediately (skips unlock gesture) |
| `?zen=1` (or `?zen=0`) | Zen Mode on/off; `?zen=0` overrides stored preference |
| `?scrollNav=0` | Disable scroll→nav orbit motion |
| `?debug=migrate` | Log layout-migration details to console |

### localStorage keys read/written at boot

| Key | Purpose |
|-----|---------|
| `errl_portal_settings_v1` | Unified settings bundle (`version: 3`); `bundle.scene` stores scene settings |
| `errl_dev_unlock_v1` | `'true'` once Phone was unlocked |
| `errl_keep_phone_unlocked_v1` | `'1'` to persist unlocked state across loads |
| `errl_a11y_comfort_v1` | Comfort preferences `{ reduce, contrast, invert }` |
| `errl_phone_mobile_slider_lock_v1` | `'0'` to disable small-screen/touch scroll-safe slider locks in Errl Phone (defaults ON) |
| `errl_warp_handoff` | Session flag for warp-nav arrival boost |

### Body classes

- Layout/phone: `errl-phone-unlocked` + no `errl-phone-hidden`, or `errl-phone-hidden`
- Nav: `errl-nav-mode-dom` (sole active mode; legacy `errl-nav-mode-metaball` / `errl-scene-3d-nav` are removed)
- Scene phase: `errl-scene-main` (Arrival / Transition phases retired)
- Zen: `errl-zen-mode`
- Accessibility: `reduced-motion`, `high-contrast`, plus `html[data-errl-contrast="true"]` / `html[data-ui-invert="true"]`
- Ready/boot: `errl-boot-ready`, `errl-scene-prewarm-ready`, optional `errl-warp-landing-arrival`

### Global

```js
window.__errlBootShell = {
  dev, skipIntro, unlocked, navMode /* 'dom' */, entered, zenMode
};
```

---

## Layout migration (`PORTAL_LAYOUT_VERSION = 3`)

Defined in `src/apps/landing/scene/portalVersion.ts` (kept in sync with `boot-shell.js` and `portal-app.js`). On load, any stored bundle with an older version or legacy Metaball fields (`scene.navRenderMode === 'metaball'`, `scene.preset === 'metaball'`, or a `scene.metaball` key) is normalized back to DOM nav and the Atmospheric preset, then re-saved.

Nav mode is always `'dom'`; `?scene3d=1` / `?dom=1` are scrubbed by `setNavRenderMode()` if present.

---

## Scene controls — `window.errlSceneControls`

Defined in `src/apps/landing/scene/bridge/sceneControls.ts`, mounted by `scene-controls-init.ts` and `sceneControls.mountSceneControlsGlobal()`.

| Method | Purpose |
|--------|---------|
| `getSceneSettings()` | Current normalized `SceneSettings` (`{ navRenderMode: 'dom', preset?, sculpture: { scrollInfluence } }`) |
| `getNavRenderMode()` | Always `'dom'` |
| `getSculpture()` / `setSculpture(partial)` | Read/write sculpture settings (`scrollInfluence`) |
| `patchSceneSettings(partial)` | Patch top-level scene settings and persist |
| `buildSceneQuery(settings?)` | Shareable query fragment (e.g. `scenePreset=atmospheric`) |
| `subscribe(fn)` | Subscribe to changes; returns unsubscribe |
| `reloadFromStorage()` | Re-read `bundle.scene` after external bundle writes |

- **Event:** `errl:scene-controls-changed` with `detail: { settings }`
- **Storage:** `errl_portal_settings_v1` → `bundle.scene`
- External changes go through `window.__errlRecordExternalHistory(beforeRaw, afterRaw)` when available so Phone Undo/Redo tracks them.

**Scene presets** (`src/apps/landing/scene/bridge/scene-presets.ts`): `atmospheric` (**default**) and `portal` (`Portal Classic`). Both use `navRenderMode: 'dom'`.

---

## Scene prewarm

Module: `src/apps/landing/scene/prewarm/scenePrewarm.ts`

DOM nav requires no shader prewarm: `waitForScenePrewarm()` resolves immediately, removes `errl-scene-booting` / `errl-scene-prewarm`, adds `errl-scene-prewarm-ready`, and dispatches:

- **Event:** `errl:scene-prewarm-ready`
- **Helper:** `isScenePrewarmReady()`

---

## Scroll → nav — `window.errlSceneScroll`

Defined in `src/apps/landing/scene/scroll/scrollBridge.ts`, mounted by `ScrollNavDrive` during the main phase.

| Method | Purpose |
|--------|---------|
| `getState()` | `{ progress, velocity, angleOffsetDeg, radiusOffset, centerOffsetY }` |
| `setInfluence(n)` | Scroll pull (clamped `0–2`) |
| `setEnabled(bool)` | Master toggle; `?scrollNav=0` disables at boot |

- **Event:** `errl:scroll-nav` with `detail` matching `getState()` (fires only when offsets actually change)
- Tracks continuous unwrapped `turns` so `angleOffsetDeg` has no wrap seam when `influence !== 1`.
- Respects `body.reduced-motion` / `prefers-reduced-motion: reduce`; ignores wheel/touch inside `#errlPanel`; stops immediately when `influence <= 0.001`.
- Drives all 5 Nav Modes (`orbital`, `lava`, `mercury`, `constellation`, `vortex`) and forwards `progress` to `errlRisingBubblesThree.setScrollDrift()`.
- `ScrollNavDrive` subscribes directly to `scrollBridge` to update `applyScrollChapter(progress)` (dead `.errl-scroll-runway` + Lenis removed).

## Draft-vs-Save Bundle Events (Errl Phone)

- `errl:draft-dirty-changed` (`detail: { dirty: boolean }`) — fired whenever in-memory draft changes relative to the last saved state.
- `errl:settings-saved` (`detail: { bundle }`) — fired on explicit Save (`commitBundleToStorage`) so auxiliary modules (`phone-border-fx.mjs`, `nav-skins.js`) persist together.
- `errl:presets-updated` (`detail: { presets, activeId, activeLabel }`) — fired by `scene-phone-controls.ts` so Quick Play stays synced with Admin Global presets.
- `errl:scene-preset-applied` (`detail: { id, label }`) — fired whenever a built-in or custom preset is applied.
- `errl:bubble-lab-changed` (`detail: { config }`) / `errl:nav-lab-changed` (`detail: { config }`) — fired when Bubble Lab or Nav Lab config changes so Quick Play and Dev status stay synchronized.
- Globals: `window.__errlGetCurrentBundle()`, `window.__errlIsBundleDirty()`, `window.__errlCommitBundle()`, `window.__errlPatchSceneDraft()`, `window.__errlPublishSiteDefault()`, `window.__errlClearSiteDefault()`, `window.__errlPhoneActivateTab(key)`, `window.errlBubbleLab.setDprCap(cap)`.

---

## Rising Bubbles — `window.errlRisingBubblesThree` (Compatibility Shim) & `window.errlBubbleLab`

The Three.js `rise-bubbles-three.js` engine was retired; **Bubble Lab 2D** now renders directly on `#riseBubbles` behind Errl with silhouette avoidance (`#riseBubblesFront` is kept cleared/hidden so rising bubbles never cross over Errl) and a calm **Atmospheric Fresnel** default. `window.errlRisingBubblesThree` remains as a lightweight compatibility shim backed by Bubble Lab 2D.

| Member | Purpose |
|--------|---------|
| `setSpeed`, `setDensity`, `setScale`, `setAlpha`, `setWobble` | Core motion/appearance setters mapped to Bubble Lab 2D config |
| `setFreq`, `setMinSize`, `setMaxSize`, `setSizeHz`, `setJumboPct`, `setJumboScale` | Restored spawn-shaping, wobble frequency, size pulse, and jumbo bubble setters |
| `setAttract`, `setAttractIntensity`, `setRipples`, `setRippleIntensity` | Pointer attract & tap ripple intensity setters |
| `setAvoidErrl(bool)`, `setAvoidErrlStrength(n)` | Toggle & tune gentle Errl silhouette avoidance (`0.1–1.5`, default `true` / `0.35×`) |
| `setScrollDrift(progress)` | Scroll drift applied across Bubble Lab interaction modes |
| `setInteractionMode(mode)` | `'ambient' \| 'classic' \| 'pop'` mode switch used by presets/legacy bridge (`classic` → `fling`) |
| `setSuspended(flag)` / `isSuspended()` | Pause/resume Bubble Lab 2D render loop |
| `getControls()` | Returns `{ interactionMode, speed, density, scale, alpha, wobble }` |

- **Event:** `errl:rb-pop` (`detail: { clientX, clientY }`) dispatched when a bubble pops so pop audio and shard bursts fire.

---

## Phone / nav globals

| Global | Defined in | Purpose |
|--------|-----------|---------|
| `window.errlDevPhoneUnlock` | `dev-phone-unlock.js` | `{ isUnlocked(), unlock() }`; dispatches `errl:dev-phone-unlocked` |
| `window.errlNavControls` | `landing/nav-orbit.js` | Phone nav-tab control hooks (`setSpeed`, `setRadius`, `setOrbScale`, `setNavLabConfig`, `getNavLabConfig`) |
| `window.errlNavLab` | `landing/nav-lab-controls.js` | `{ getConfig(), setConfig(patch), resetToDefault() }` for the 5 Nav modes, spacing, contrast, palette/finish mixing, and per-orb overrides (`bundle.nav.lab`) |
| `window.__errlPairActiveNavMode` / `window.__errlRefreshNavModePairUi` | `landing/nav-lab-controls.js` | Apply active Nav Mode's recommended Bubble Lab pairing / refresh Dev-gated `Pair with …` card buttons (`errl_dev_show_nav_pair_v1`) |
| `window.__errlClearNavSkinsForPalette` | `landing/nav-skins.js` | Auto-clears active skin pack overlays when switching to an Orb Palette |
| `window.errlUiInspector` | `portal-ui-inspector.mjs` | `{ enable(), disable(), toggle(force?), isEnabled() }` live `[data-ui-part]` overlay toggled from Dev tab or `?inspect=1` |
| `window.errlBubbleLab` | `landing/bubble-lab-controls.js` | `{ getConfig(), setConfig(patch), setEnabled(bool), resetToDefault(), triggerBoop() }` for Canvas 2D Bubble Lab Rising Bubbles (`bundle.bubbleLab`) |
| `window.errlSliderAnimator` | `phone/slider-anim.js` | Smooth waveform animator (`register`, `toggle`, `pause`, `pauseAll`, `update`, `getActiveCount`, `subscribe`); wraps applies in `window.__errlAutoTick` |
| `window.errlSetZenMode(enabled)` | `portal-app.js` | Toggle Zen Mode |
| `window.errlSetDesignNavVisibility(visible)` | `portal-app.js` / `portal-nav-visibility.mjs` | Show/hide Design entry; syncs `errl_portal_show_design_nav` |
| `window.errlDebug` | `portal-app.js` | Perf/debug flags (`perfSafe`, `overlay`, `orbs`, `risingBubbles`, `vignette`, `dprCap`) persisted in `errl_debug_flags_v1` / `errl_debug_dpr` |
| `window.errlOpenBrowseDrawer` / `window.errlOpenAccountPopover` | `portal-browse-drawer.mjs` | Shared mega-drawer / account popover openers |
| `window.errlShowUserCard` | `portal-live-pulse.mjs` | User card popover |
| `window.errlSession` | `errl-session.mjs` | Shared cross-subdomain session helpers; `errl-session.mjs` also exports `fetchPortalSiteDefault`, `savePortalSiteDefault`, and `clearPortalSiteDefault` (backed by `/api/portal/presets` `kind: 'site_default'`) |
| `window.ErrlDesignSync` | `errl-design-sync.mjs` | Two-way Errl/avatar sync helpers (`parseSvgMarkup`, `serializeSvg`, `extractFaceFromFullSvg`, `mergeFaceIntoFullSvg`, `saveHomeErrlSvg`, …) |
| `window.ErrlHueController` | `fx/hue-controller.ts` | Layer tinting bus (`hueUpdate` event) |
| `window.errlWarpNav` | `scene/nav/warpNav.ts` | `{ startWarpNav, getWarpNavState, resetWarpNav, prefetchWarpRoute }` |
| `window.errlBgParticlesBoost(opts)` | `bg-particles.js` | One-shot particle boost (used on warp arrival) |

---

## WebGL layer (`src/apps/landing/scripts/webgl.js`)

| Global | Purpose |
|--------|---------|
| `errlGLShowOrbs(bool)` | Toggle GL nav mirror orbs (hidden by default; opt-in) |
| `errlGLSyncOrbs()` | Sync GL positions to DOM bubbles |
| `errlGLRebuildNavOrbs()` | Rebuild after skin change |
| `errlGLSetBubbles(opts)` / `errlGLSetOverlay(opts)` | Background particle layer / GL overlay |
| `errlGLBurst(x, y, count)` | Particle burst |
| `errlGLSetGoo`, `errlGLSetMood`, `errlGLOrbHover`, `errlGLGetOverlay`, `errlGLSetDprCap` | Additional layer controls |
| `window.errlGLLoaded` | `true` once WebGL layer is ready |

**Events:** `errl:webgl-ready`, `errl:webgl-unavailable`, `errl:webgl-error`. Calls made before texture load are queued and flushed on ready; `#errlGlHint` can surface status.

PixiJS is self-hosted at `/vendor/pixi.min.js`; WebGL is strictly opt-in and layers start hidden until enabled.

---

## Other events

| Event | Detail / meaning |
|-------|------------------|
| `errl:scene-ready` | Scene entered `main` phase |
| `errl:enter-requested` / `errl:nav-intro-done` / `errl:nav-snap-intro` | Arrival/transition choreography |
| `errl:warp-nav` | Warp navigation state changes |
| `errl:a11y-changed` | Comfort/accessibility preference changed |
| `errl:ui-prefs-changed` / `errl:session-changed` | Session/theme/UI preference updates |
| `errl:scene-preset-reset` | Phone scene preset reset |
| `errl:dev-phone-unlocked` | Phone unlocked via gesture |
| `errl:rb-pop` | Rising bubble popped (`{ clientX, clientY }`) for audio/shard burst |
| `errl:site-default-changed` | Admin Global Site Default published or reverted |

Hue bus: `window.ErrlHueController`; event `hueUpdate` → `{ detail: { layer, state } }`.

---

## Test URLs

| URL | Expect |
|-----|--------|
| `/` | Classic DOM nav, no ENTER overlay, Phone hidden until unlock |
| `/?dev=1` | Phone unlocked |
| `/?zen=1` | Nav hidden; Zen exit pill / `Esc` restores |
| `/?scrollNav=0` | Scroll does not move nav orbit |
| `/errl-designer/` | Unified Errl Designer shell (stage left, controls right at every width) |
| `/studio/svg-colorer/`, `/pin-designer/` | 301 → `/errl-designer/` |
| `/studio/math-lab/`, `/studio/shape-madness/`, `/fx/metaball-lab/` | 301 → `/studio/` |
| `/gallery/` | Grid view + collections + lightbox |

Run `npm run portal:test` for the Playwright suite.
