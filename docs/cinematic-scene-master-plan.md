# Errl cinematic scene — current architecture & follow-ups

**Last updated:** 2026-12-23
**Purpose:** Describe how the landing scene works today after the DOM-first simplification and Metaball retirement (Dec 10, 2026).

---

## Current behavior

- **Default (`/`)** — Classic DOM bubble nav, immediate main scene, no ENTER gate. Errl Phone stays hidden until unlocked (double-tap touch / 800ms mouse hold) or `?dev=1`.
- **Opt-in Arrival (`/?intro=1`)** — Shows `<ArrivalPhase>` with ENTER; `?skipIntro=1` or default skips it. `App.tsx` phases: `arrival` → `entering` → `main`.
- **Nav render mode** — `'dom'` only. `PORTAL_LAYOUT_VERSION = 3` migrates stale stored Metaball/DOM settings to the DOM default.
- **Scene presets** — `Atmospheric (Default)` and `Portal Classic` (`src/apps/landing/scene/bridge/scene-presets.ts`), both DOM. Stored in `bundle.scene` under `errl_portal_settings_v1`.
- **Scroll → nav** — `ScrollDirector` / `ScrollNavDrive` feed Lenis/wheel/touch scroll into `window.errlSceneScroll`, which shifts DOM orbit angle, radius, and vertical center (`?scrollNav=0` disables; reduced-motion respected).
- **Warp navigation** — `WarpOverlay` + `warpNav.ts` (`window.errlWarpNav`) handle instant page transitions with a landing boost from `sessionStorage` handoff.
- **Zen Mode** — `?zen=1` or Phone toggle hides nav bubbles; exit via `#errlZenExitBtn` pill or `Esc`.
- **Quality tiers** — `src/apps/landing/scene/quality.ts` gates visual quality/DPR; `window.errlDebug` exposes perf flags (`perfSafe`, `overlay`, `orbs`, `risingBubbles`, `vignette`, `dprCap`).
- **Accessibility** — `boot-shell.js` applies `reduced-motion` / `high-contrast` / invert before first paint from `errl_a11y_comfort_v1` or OS `prefers-reduced-motion`; Comfort popover (`#errlComfortTrigger` / `#errlComfortPanel`, `Alt+M`) toggles them live.

---

## File map

```
src/apps/landing/
  scene/
    App.tsx                    ← phase orchestration + portals into #errl-scene-root
    main.tsx                   ← React entry
    portalVersion.ts           ← PORTAL_LAYOUT_VERSION = 3
    navRenderMode.ts           ← DOM-only nav mode applier
    quality.ts                 ← quality tiers / DPR caps
    sceneTypes.ts              ← SceneSettings defaults + normalization
    phases/ArrivalPhase.tsx    ← optional ENTER overlay (?intro=1)
    phases/TransitionPhase.tsx ← GSAP transition after ENTER
    prewarm/scenePrewarm.ts    ← immediate ready event (no shader prewarm)
    scroll/ScrollDirector.ts   ← Lenis runway driver
    scroll/ScrollNavDrive.tsx  ← mounts scroll bridge in main phase
    scroll/scrollBridge.ts     ← window.errlSceneScroll + errl:scroll-nav
    scroll/scrollChapters.ts   ← chapter markers
    nav/warpNav.ts             ← warp transitions (window.errlWarpNav)
    nav/WarpOverlay.tsx
    nav/WalkingErrlLoader.tsx
    bridge/sceneControls.ts    ← window.errlSceneControls + storage bus
    bridge/scene-controls-init.ts
    bridge/scene-presets.ts    ← Atmospheric / Portal Classic presets
    bridge/legacyBridge.ts     ← scene-ready / enter-requested events, GL overlay helper
  scripts/
    boot-shell.js              ← synchronous first-paint boot
    portal-app.js              ← Phone UI, sliders, history, DOM bubbles
    dev-phone-unlock.js        ← unlock gesture
    scene-phone-controls.ts    ← Phone Scene tab wiring
    phone-account-bridge.mjs   ← Profile Strip + cloud sync
    phone-border-fx.mjs        ← opt-in Border FX
    webgl.js, rise-bubbles-three.js, bg-particles.js, assets.js
  fx/                          ← errl-bg, fx-core, bubbles-pixi, hue-controller/filter, hue-examples
```

---

## Verify quickly

| URL / action | Expected |
|--------------|----------|
| `/` | Main scene loads directly, classic DOM nav, Phone hidden |
| `/?dev=1` | Phone unlocked |
| `/?intro=1` | Arrival overlay with ENTER button |
| `/?zen=1` | Nav hidden; `Esc` or Zen pill restores |
| `/?scrollNav=0` | Scroll does not shift orbit |
| `/?debug=migrate` | Console logs layout migration if stale settings are found |
| Long-press / double-tap Errl | Phone unlocks without `?dev=1` |
| `/gallery/` | Grid + collections + lightbox |
| `/about/` | Lenis smooth scroll |

**Tests:** `npm run portal:test` (`scene-prewarm`, `errl-phone-unlock`, `gallery-floating-hall`, `portal-upgrades`, `site-health`).

---

## Follow-ups (optional)

- Lazy-load Three.js scene island / reduce main bundle if load metrics regress.
- Expand Playwright coverage for Phone resize persistence, Border FX mount/unmount, saved scene presets.
- Finish Phase 5 of [REFACTOR_CLEANUP_PLAN.md](./REFACTOR_CLEANUP_PLAN.md): split `portal-app.js`, `src/index.html`, and extract Vite plugins.
- Historical notes (Metaball design, agent handoffs, Dec 2025–Dec 2026 session logs) are preserved in the local untracked `archive/`, `docs/archive/`, `05-Logs/`, and `docs/internal/` folders and in git history.
