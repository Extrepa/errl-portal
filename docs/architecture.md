# Architecture

**Last updated:** 2026-12-25
**Project:** errl-portal — static-first creative portal deployed to Cloudflare Pages at [https://errl.wtf/](https://errl.wtf/)
**Companion repo:** [Extrepa/forum](https://github.com/Extrepa/forum) (`https://forum.errl.wtf/`) — handles accounts/SSO, community rooms, messaging, notifications, Avatar Studio, Theme Studio, and D1 cloud state/preset sync.

---

## Overview

Errl Portal is a **Vite multi-page application** rooted at `src/`. Most of the product is plain HTML/CSS/ES-module JavaScript; React 19 + TypeScript are used for scene islands and the Gallery app. There is no server runtime in the repo — the only backend touchpoints are the live Forum/API at `forum.errl.wtf` and local storage for user preferences.

Production builds are static files in `dist/`, deployed by `.github/workflows/deploy-cloudflare.yml` (Node 22, `npm ci`, `npm run typecheck`, `npm run portal:build`, Cloudflare Pages via `wrangler-action@v3`). `public/_headers`, `public/_redirects`, and `.well-known/security.txt` are copied into `dist/`.

---

## Stack

| Layer | Technology |
|-------|------------|
| Build | Vite (multi-entry `rollupOptions.input`) |
| UI | Vanilla HTML/CSS/JS for landing + static pages; React 19 for scene islands and Gallery |
| 3D / FX | Three.js, `@react-three/fiber`, `@react-three/drei` (scene islands, Floating Hall, Rising Bubbles), PixiJS v7 self-hosted at `/vendor/pixi.min.js` for optional WebGL layers |
| Animation | GSAP (arrival/transition), Lenis (About scroll + ScrollDirector) |
| Assets | JSZip (gallery downloads) |
| Types | TypeScript (`tsc --noEmit` on `src`, excluding `src/apps/landing/fx/**`), ambient `src/shared/types/global.d.ts` |
| Tests | Playwright (`@playwright/test`) against the local Vite dev server |

Removed in the Dec 2026 cleanup: legacy React Studio, frozen legacy Designer, `/chat` chatbot, Monaco, Fabric, Tailwind/PostCSS, Electron, Express/CORS/Multer, and the retired Metaball shader.

---

## Build entries (`vite.config.ts`)

| Entry | Output | Source |
|-------|--------|--------|
| `main` | `/` | `src/index.html` |
| `index` | `/` static index | `src/apps/static/pages/index.html` |
| `about/index` | `/about/` | `src/apps/static/pages/about/index.html` |
| `about/between-the-glow/index` | `/about/between-the-glow/` | `src/apps/static/pages/about/between-the-glow/index.html` |
| `about/meaningful-object/index` | `/about/meaningful-object/` | `src/apps/static/pages/about/meaningful-object/index.html` |
| `forum/index` | `/forum/` | `src/apps/static/pages/forum/index.html` |
| `gallery/index` | `/gallery/` | `src/apps/static/pages/gallery/index.html` |
| `assets/index` + 4 element entries | `/assets/`, `/assets/errl-head-coin-v4/`, `/assets/errl-face-popout/`, `/assets/walking-errl/`, `/assets/errl-shatter-loader/` | `src/apps/static/pages/assets/**` |
| `design/index` | `/design/` | `src/apps/static/pages/design/index.html` |
| `studio/index`, `studio/limewire-simulator/index`, `studio/bubble-blitz/index`, `studio/pin-widget/ErrlPin.Widget/designer` | `/studio/**` | `src/apps/static/pages/studio/**` |
| `errl-designer/index` | `/errl-designer/` | `src/apps/static/pages/errl-designer/index.html` |
| `fx/hue-examples` | `/fx/hue-examples.html` | `src/apps/landing/fx/hue-examples.html` |

### Vite build plugins (`vite/plugins/`)

`vite.config.ts` delegates its build/dev plugins to five focused modules under `vite/plugins/`:

1. `legacy-gallery-assets.ts` — serves/copies gallery assets at legacy paths.
2. `portal-pages-rewrite.ts` — dev-server rewrites for clean URLs (`/about/`, `/forum/`, `/gallery/`, `/assets/`, `/studio/`, `/design/`, `/errl-designer/`, `/fx/` → `src/apps/static/pages/...`).
3. `copy-assets.ts` — copies Element Vault components (`errl-components/`, `forum-elements/`), gallery manifest, shared assets, shared styles, `public/_redirects`, and iframe HTML files (including `errl-designer/errl-designer.html`).
4. `replace-base-url.ts` — rewrites `%BASE_URL%` placeholders for built HTML.
5. `reorganize-build-output.ts` — normalizes build output (copies landing scripts/styles/config/fx, flattens page paths, removes temp dirs).

---

## Landing runtime (`/`)

`src/index.html` loads the layers in this order:

1. **`boot-shell.js`** — synchronous first-paint script. Resolves URL flags (`?dev=1`, `?zen=1`), unlocks the Phone, applies layout migration (`PORTAL_LAYOUT_VERSION = 3`, DOM nav), sets `errl-scene-main`, and applies Comfort/Accessibility classes (`reduced-motion`, `high-contrast`, invert) before paint.
2. **`dev-phone-unlock.js`** — double-tap (touch) / 800ms long-press (mouse) unlock gesture for the Phone; `?dev=1` bypasses it.
3. **Landing scripts** — `portal-constants.js` (canonical storage keys, events, layout version, shared fallback defaults), `assets.js`, `bg-particles.js`, `webgl.js`, the thin `portal-app.js` orchestrator (~1.3k lines), modular Phone scripts under `src/apps/landing/scripts/phone/` (`state-bundle.js`, `history.js`, `phone-ui.js`, `presets.js`, `debug-harness.js`, `tab-resets.js`, `slider-anim.js`, `bubble-swatches.js`, `phone-reveal-ui.js`), and landing feature modules under `src/apps/landing/scripts/landing/` (`nav-orbit.js`, `nav-modes.js`, `nav-lab-controls.js`, `nav-audio.js`, `nav-skins.js`, `classic-goo.js`, `rising-bubbles-controls.js`, `bubble-lab-config.js`, `bubble-avatar-pool.js`, `bubble-lab-canvas.js`, `bubble-lab-controls.js`, `zen-mode.js`, `comfort-a11y.js`, `dev-log-viewer.js`, `landing-inline-bridge.js`, `landing-module-init.mjs`).
4. **FX modules** (`src/apps/landing/fx/`) — `errl-bg.ts`, `fx-core.ts`, `bubbles-pixi.ts`, `hue-filter.ts`, `hue-controller.ts`.
5. **React scene island** (`src/apps/landing/scene/main.tsx` → `App.tsx`) — boots straight into `main` (Arrival/Transition retired), mounts `ScrollNavDrive`/scroll bridge and `WarpOverlay`/warp nav, and `scene-phone-controls.ts` wires the Phone Scene tab to `window.errlSceneControls`.
6. **Phone extras** — `phone-account-bridge.mjs` (Profile Strip + cloud sync), `phone-border-fx.mjs` (opt-in Border FX overlay), and scripts injected by shared modules (`portal-browse-drawer.mjs`, `errl-session.mjs`, etc.).

Scene settings live in `localStorage` under `errl_portal_settings_v1` → `bundle.scene`; presets are **Atmospheric (Default)** and **Portal Classic**. All runtime globals/events are documented in [reference/runtime-global-api.md](./reference/runtime-global-api.md).

### Layout / styling

- `src/apps/landing/styles/landing/` — modular landing + Phone styles (`stage-and-errl.css`, `nav-orbit.css`, `comfort-and-a11y.css`, `phone-shell.css`, `phone-controls.css`, `phone-modern-and-zen.css`, `phone-reveal.css`, `colorizer-modal.css`).
- `src/apps/landing/styles/arrival.css` — scene root, warp overlay, Zen mode, and scroll runway styles.
- `src/apps/landing/fx/*.css` — effect-specific styles.
- `src/shared/styles/errlDesignSystem.css`, `errlPortalHeader.css`, `errlStaticPage.css`, and `src/shared/styles/header/` (`header-bar.css`, `warp-nav.css`, `browse-and-account-triggers.css`, `browse-drawer.css`, `account-hub.css`) — shared design tokens, header, Browse drawer, Account Hub, and static page shell.

---

## Static pages

Plain HTML pages under `src/apps/static/pages/` share `src/shared/scripts/*` (Browse mega-drawer, session/identity pill, live pulse, header scroll, nav visibility, design sync) and `src/shared/styles/*`. They do not share a framework; each page embeds its own markup/CSS and imports the shared modules as needed.

- **Gallery** boots React from `src/apps/gallery/` (views: grid, orbit, circles; `FloatingHall.tsx`; manifest in `src/apps/static/pages/gallery/manifest.json`).
- **Errl Designer** (`/errl-designer/`) is a self-contained static page with iframe/live-preview behavior. Layout is stage-left / controls-right at every width (desktop and mobile); the pin widget's Split mode and region panel follow the same arrangement (stacking again only below 360px).
- **About** uses `about-content.mjs` and `about-scroll.mjs` (Lenis).
- **Element Vault** (`/assets/`) loads `manifest.json` and shared element components.

---

## Shared code

| Path | Role |
|------|------|
| `src/shared/scripts/` | Cross-page ES modules: session/auth helpers, Browse drawer, nav visibility, mood themes, design sync, static page renderers |
| `src/shared/styles/` | Shared CSS (design system tokens, header, static page shell) |
| `src/shared/assets/` | Gallery images (`legacy/gallery/`, all referenced by manifest), portal/shared/studio assets |
| `src/shared/content/` | Content modules (portal changelog, about copy) |
| `src/shared/devpanel/` | Dev panel dynamically imported by `portal-app.js` |
| `src/shared/types/global.d.ts` | Ambient types for PIXI and window globals |
| `public/` | `_headers`, `_redirects`, favicons, `vendor/pixi.min.js`, `phone-previews/*.jpg`, `legacy/portal-legacy-bootstrap.js` |

---

## Tests & tooling

- `playwright.config.ts` starts the Vite dev server on `127.0.0.1:5174`; `npm run portal:test` runs seven specs: `scene-prewarm`, `errl-phone-unlock`, `gallery-floating-hall`, `portal-upgrades`, `site-health`, `designer-mobile-layout`, and `errl-designer-features`.
- `tests/site-health.spec.ts` covers desktop/mobile route health plus forum, browse drawer, gallery, Errl Designer redirects, Studio hub, Element Vault, Phone controls, and Account Hub.
- `tests/designer-mobile-layout.spec.ts` asserts the Designer left-to-right layout (stage left, controls right) at 390/768/1440px, desktop splitter drag, pin-widget Split side-by-side at 390px, the right-hand region sheet, and the <360px stacking fallback.
- `tests/errl-designer-features.spec.ts` covers the selection overlay, duplication & Pieces z-order tracker, flips/transforms, and Save/Library `<dialog>` modals.
- `tools/portal/` holds operational shell scripts and helpers: `deploy-pages.sh`, `backup-dist.sh`, `checkpoint.sh`, `rollback.sh`, `doctor-build.sh`, `doctor-env.sh`, `doctor-safe-mode.sh`, `safety-check.sh`, `visual-test.sh`, `check-doc-links.mjs`, `capture-portal-maps.mjs`.
- CI: `.github/workflows/ci.yml` (typecheck, doc link check, build, 25 MiB guard, Playwright suite) and `.github/workflows/deploy-cloudflare.yml` (build + deploy to Cloudflare Pages).

Related docs: [PROJECT_STATUS.md](./PROJECT_STATUS.md), [REFACTOR_CLEANUP_PLAN.md](./REFACTOR_CLEANUP_PLAN.md), [reference/runtime-global-api.md](./reference/runtime-global-api.md).
