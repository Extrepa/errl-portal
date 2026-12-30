# Errl Portal — UI & Code Map (`PORTAL_MAP.md`)

**Read this first when adjusting any visual part of the portal.**
Use the `data-ui-part` names below (or open any page with `?inspect=1` to see live clickable badges on screen) to jump straight to the exact markup, CSS, and JS files without scanning the whole repo.

---

## 1. Landing Page (`/`)

| Visual Part | `data-ui-part` / Selector | Markup | Styles | Logic / Globals |
|---|---|---|---|---|
| **Background Particles** | `data-ui-part="bg-particles"` (`#bgParticles`) | `src/index.html` | `src/apps/landing/styles/landing/stage-and-errl.css` | `src/apps/landing/scripts/bg-particles.js`, `window.errlBgParticlesBoost` |
| **Rising Bubbles (Bubble Lab 2D)** | `data-ui-part="rising-bubbles"` (`#riseBubbles`), `data-ui-part="rising-bubbles-front"` (`#riseBubblesFront`, kept hidden/unused so bubbles stay behind Errl) | `src/index.html` | `src/apps/landing/styles/landing/stage-and-errl.css` | `src/apps/landing/scripts/landing/bubble-lab-canvas.js`, `bubble-lab-config.js`, `bubble-avatar-pool.js`, `bubble-lab-controls.js`, `rising-bubbles-controls.js`, `window.errlBubbleLab`, `window.errlRisingBubblesThree` (shim) |
| **WebGL FX Layer (Opt-in)** | `data-ui-part="webgl-layer"` (`#errlWebGL`) | `src/index.html` | `src/apps/landing/styles/landing/stage-and-errl.css` | `src/apps/landing/scripts/webgl.js`, `src/apps/landing/fx/*` |
| **Errl Center Figure & Pool** | `data-ui-part="errl-center"` (`#errl`, `#errlCenter`, `#errlPool`) | `src/index.html` | `src/apps/landing/styles/landing/stage-and-errl.css` | `src/apps/landing/scripts/landing/classic-goo.js`, `portal-app.js` (size/outline), `ErrlDesignSync` |
| **Orbiting Nav Bubbles & Mode Overlay** | `data-ui-part="nav-orbit"` (`#navOrbit`, `#navOrbitBehind`, `#navModeOverlay`) | `src/index.html` | `src/apps/landing/styles/landing/nav-orbit.css` | `src/apps/landing/scripts/landing/nav-orbit.js`, `landing/nav-modes.js`, `landing/nav-lab-controls.js`, `landing/nav-audio.js`, `landing/nav-skins.js`, `window.errlNavControls`, `window.errlNavLab`, `window.errlSceneScroll` |
| **Zen Mode Exit Pill** | `data-ui-part="zen-exit"` (`#errlZenExitBtn`) | `src/index.html` | `src/apps/landing/styles/landing/phone-modern-and-zen.css` | `src/apps/landing/scripts/boot-shell.js`, `landing/zen-mode.js`, `window.errlSetZenMode` |
| **Comfort & A11y Trigger/Popover** | `data-ui-part="comfort-trigger"` / `comfort-panel` (`#errlComfortTrigger`, `#errlComfortPanel`) | `src/index.html` | `src/apps/landing/styles/landing/comfort-and-a11y.css` | `src/apps/landing/scripts/landing/comfort-a11y.js`, `errl_a11y_comfort_v1` |
| **Scene Scroll & Warp Island** | `#errl-scene-root` | `src/index.html` | `src/apps/landing/styles/arrival.css` | `src/apps/landing/scene/App.tsx`, `window.errlSceneControls` |

---

## 2. Errl Phone (`/` — unlock via double-tap / long-press or `/?dev=1`)

| Visual Part | `data-ui-part` / Selector | Markup | Styles | Logic / Globals |
|---|---|---|---|---|
| **Phone Shell / Container** | `data-ui-part="phone-shell"` (`#errlPanel`) | `src/index.html` | `src/apps/landing/styles/landing/phone-shell.css`, `landing/phone-modern-and-zen.css` | `src/apps/landing/scripts/phone/phone-ui.js`, `errl_phone_custom_rect_v1` |
| **Top Rainbow Drag Bar** | `data-ui-part="phone-vibe-bar"` (`#phone-vibe-bar`) | `src/index.html` | `src/apps/landing/styles/landing/phone-shell.css`, `landing/phone-modern-and-zen.css` | `src/apps/landing/scripts/phone/phone-ui.js` (drag + double-click dock) |
| **Account Profile Strip** | `data-ui-part="phone-profile-strip"` (`#phone-profile-strip`, `#phoneProfileTray`) | `src/index.html` | `src/apps/landing/styles/landing/phone-shell.css` | `src/apps/landing/scripts/phone-account-bridge.mjs` (role badges, inline Alerts/Updates/Docs, cloud sync, admin defaults) |
| **Active Animations Bar** | `data-ui-part="phone-anim-bar"` (`#phoneAnimBar`) | `src/index.html` | `src/apps/landing/styles/landing/phone-reveal.css` | `src/apps/landing/scripts/phone/slider-anim.js`, `phone/phone-reveal-ui.js`, `window.errlSliderAnimator` |
| **Bottom Action Bar (`Undo`/`Redo`/`Reset`/`Save`/`★ Default`/`↑`)** | `data-ui-part="phone-history"` (`.settings-history-row.phone-action-bar`, `#panelScrollTop`) | `src/index.html` | `src/apps/landing/styles/landing/phone-modern-and-zen.css` | `src/apps/landing/scripts/phone/history.js`, `phone/tab-resets.js`, `phone/phone-ui.js`, `portal-app.js`, `window.__errlSettingsUndo/Redo`, `window.__errlResetTab` |
| **Bottom Tab Pill & More Row** | `data-ui-part="phone-dock"` (`#panelTabs`, `#phoneTabsPill`, `#panelTabsMore`) | `src/index.html` | `src/apps/landing/styles/landing/phone-modern-and-zen.css` | `src/apps/landing/scripts/phone/phone-ui.js` (`Home \| Bubbles \| Nav \| Errl \| Paint \| More ▴` + `Scene \| BG & FX \| Prefs \| Dev`) |
| **Sliders, Toggles, Swatches & Tab Resets** | `.phone-card`, `.sliderRow`, `[data-tab]`, `.phone-reveal-acc` | `src/index.html` | `src/apps/landing/styles/landing/phone-controls.css`, `landing/phone-reveal.css` | `src/apps/landing/scripts/phone/tab-resets.js`, `phone/state-bundle.js`, `phone/bubble-swatches.js`, `phone/phone-reveal-ui.js`, `phone/mobile-slider-lock.js`, `config/errl-defaults.json` |
| **Scene Tab Controls & Presets** | `#sceneCustomPresetsCard`, `#sceneCustomPresetList` | `src/index.html` | `src/apps/landing/styles/landing/phone-controls.css` | `src/apps/landing/scripts/phone/presets.js`, `scene-phone-controls.ts`, `scene/bridge/scene-presets.ts` |
| **Phone Border FX (HUD Tab)** | `#phoneBorderFxControls` | `src/index.html` | `src/apps/landing/styles/landing/phone-shell.css` | `src/apps/landing/scripts/phone-border-fx.mjs`, `errl_phone_border_fx_v2` |
| **Paint Tab (Live Errl Editor)** | `.phone-paint-section`, `.phone-pin__head`, `#pinTourBanner` | `src/index.html` (`?compact=1` iframe) | `src/apps/landing/styles/landing/phone-controls.css`, `landing/phone-modern-and-zen.css` | `src/apps/static/pages/studio/pin-widget/ErrlPin.Widget/designer.html` |
| **Dev Tab & Diagnostics** | `#devEcosystemStatus`, `#devAdminDefaultControls`, `#devLogViewer` | `src/index.html` | `src/apps/landing/styles/landing/phone-reveal.css`, `landing/phone-controls.css` | `src/apps/landing/scripts/landing/dev-log-viewer.js`, `phone/debug-harness.js`, `phone/phone-ui.js`, `shared/scripts/portal-ui-inspector.mjs` (`window.errlUiInspector`) |

---

## 3. Shared Header, Browse Mega-Drawer & Account (All Subpages)

| Visual Part | `data-ui-part` / Selector | Markup / Builder | Styles | Logic / Globals |
|---|---|---|---|---|
| **Top Portal Header Bar** | `.errl-header`, `.errl-home-btn`, `.errl-nav` | Subpage HTML + `portal-nav-visibility.mjs` | `src/shared/styles/header/header-bar.css` | `src/shared/scripts/portal-header-scroll.mjs`, `portal-nav-visibility.mjs` |
| **Warp Transition Overlay** | `.errl-warp-overlay` | `warp-portal-nav.mjs` | `src/shared/styles/header/warp-nav.css` | `src/shared/scripts/warp-portal-nav.mjs`, `scene/nav/warpNav.ts` |
| **Browse Mega-Drawer (`<dialog>`)** | `data-ui-part="browse-drawer"` (`.errl-browse-drawer`) | `src/shared/scripts/portal-browse-drawer.mjs` | `src/shared/styles/header/browse-drawer.css` | `src/shared/scripts/portal-browse-drawer.mjs`, `window.errlOpenBrowseDrawer` |
| **Account Trigger & Mini-Popout** | `data-ui-part="account-popout"` | `src/shared/scripts/portal-browse-drawer.mjs` | `src/shared/styles/header/account-hub.css` | `src/shared/scripts/errl-session.mjs`, `window.errlOpenAccountPopover` |
| **Pinned Account Hub (in Drawer)** | `data-ui-part="browse-account-hub"` (`.errl-browse-account`) | `src/shared/scripts/portal-browse-drawer.mjs` | `src/shared/styles/header/account-hub.css` | `src/shared/scripts/portal-browse-drawer.mjs`, `errl-mood-themes.mjs` |
| **Live Forum Pulse Pill** | `.errl-forum-pulse` | `src/shared/scripts/portal-live-pulse.mjs` | `src/shared/styles/header/header-bar.css` | `src/shared/scripts/portal-live-pulse.mjs`, `window.errlShowUserCard` |

---

## 4. Major Subpages

| Page / Route | Visual Part | Entry / Markup | Styles | Logic |
|---|---|---|---|---|
| **Errl Designer (`/errl-designer/`)** | Shell iframe | `src/apps/static/pages/errl-designer/index.html` | `src/shared/styles/errlPortalHeader.css` | `portal-nav-visibility.mjs` |
| **Errl Designer (App)** | Stage (left) + Backdrop Dock (`designer-stage-backdrop`) + Controls (right: `designer-appearance`, `designer-accessories`, `designer-transform-pieces`, `designer-app`) | `src/apps/static/pages/errl-designer/errl-designer.html` | `src/apps/static/pages/errl-designer/errl-designer.css` | `errl-designer.js`, `errl-designer-fx.js`, `errl-designer-backdrop.js`, `errl-designer-cloud.js`, `errl-design-sync.mjs` |
| **Pin Widget Designer (`/studio/pin-widget/...`)** | Split Stage + Right Region Sheet | `src/apps/static/pages/studio/pin-widget/ErrlPin.Widget/designer.html` | Inline in `designer.html` | Inline in `designer.html` |
| **Gallery (`/gallery/`)** | Grid / Orbit / Circles / Lightbox / Floating Hall | `src/apps/static/pages/gallery/index.html` | `src/apps/gallery/gallery.css` | `src/apps/static/pages/gallery/main.tsx`, `src/apps/gallery/*.tsx` |
| **About (`/about/`)** | 7-Band Lore + Lenis Scroll | `src/apps/static/pages/about/index.html` | `src/shared/styles/errlStaticPage.css` | `src/apps/static/content/about-content.mjs`, `about-scroll.mjs` |
| **Studio Hub (`/studio/`)** | Interactive Tools & Toys + Vault Cards | `src/apps/static/pages/studio/index.html` | `src/shared/styles/errlStaticPage.css` | `src/apps/static/content/studio-projects-content.mjs` |
| **Element Vault (`/assets/`)** | Reusable Loaders, Portal & Forum UI Shells (`#vaultCatTrigger`, `#vaultCatMenu`) | `src/apps/static/pages/assets/index.html` | Inline responsive CSS + `src/shared/styles/errlStaticPage.css` | `src/apps/static/pages/assets/manifest.json` |

---

## 5. Global Tokens, Constants & Contracts

- **CSS Design Tokens & Z-Index Scale:** `src/shared/styles/errlDesignSystem.css` (`--errl-*`, `--z-*`, `--errl-phone-*`, color modes).
- **JS Storage Keys, Events & Version Constants:** `src/apps/landing/scripts/portal-constants.js` (`PORTAL_LAYOUT_VERSION`, `STORAGE_KEYS`, `EVENTS`, `FX_COOKIE_NAME`).
- **Canonical Landing Defaults:** `src/apps/landing/config/errl-defaults.json`.
- **Runtime `window.*` API:** [docs/reference/runtime-global-api.md](reference/runtime-global-api.md).
- **Live Visual Inspector:** Append `?inspect=1` to any local URL (e.g. `http://127.0.0.1:5174/?dev=1&inspect=1`) to show clickable `data-ui-part` badges on screen.
- **Auto-Labeled Reference Screenshots:** Run `npm run portal:map-shots` to capture fresh annotated PNGs under `docs/reference/maps/` (gitignored; regenerate on demand).
