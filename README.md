# Errl Portal

A creative web portal for **Errl** — an interactive landing scene, a floating **Errl Phone** control panel, a unified **Errl Designer**, a **Gallery**, an **Element Vault** of reusable site components, and a **Studio** hub of toys and tools. Deployed to [https://errl.wtf/](https://errl.wtf/) on Cloudflare Pages.

## What's in it

- **Landing (`/`)** — classic DOM bubble nav around Errl, Rising Bubbles (Three.js), optional WebGL/Pixi layers, Comfort & Accessibility controls, Zen / Auto Zen, and the Errl Phone (compact, draggable, stretchable, with Play/Advanced tabs, Undo/Redo, saved scene presets, and opt-in Border FX).
- **Errl Designer (`/errl-designer/`)** — unified SVG face/body designer with Full/Face modes and live preview; stage on the left, controls on the right at every viewport width (same layout in the pin widget's Split mode and the Errl Phone's Mini Designer); also handles retired SVG Colorer / Pin Designer / Face Designer URLs via redirects.
- **Gallery (`/gallery/`)** — grid, orbit, and circles views, collections, lightbox, search, and downloads.
- **Element Vault (`/assets/`)** — reusable loaders, Errl UI components, and CSS primitives, plus standalone element pages.
- **Studio hub (`/studio/`)** — static hub linking toys (LimeWire Simulator, Bubble Blitz, Pin Widget Designer) and site elements.
- **About / Forum** — lore and primary-source essays under `/about/`, launchpad to the live forum at [forum.errl.wtf](https://forum.errl.wtf/).
- **Shared ecosystem** — cross-subdomain session/identity helpers, Browse mega-drawer, mood themes, and two-way Errl ↔ Forum avatar sync.

## Technology

- **Vite** multi-page build from `src/` (no app server; static `dist/` output)
- **Vanilla HTML/CSS/ES modules** for the landing page, static pages, and Phone
- **React 19 + TypeScript** for scene islands and the Gallery
- **Three.js / React Three Fiber / Drei** for 3D scene and gallery work
- **GSAP** (transitions) and **Lenis** (smooth scroll)
- **PixiJS** (self-hosted at `/vendor/pixi.min.js`) for optional WebGL layers
- **JSZip** for gallery downloads
- **Playwright** for end-to-end smoke tests

## Getting started

Requires Node 22 (matches CI).

```bash
npm install

# Dev server (http://127.0.0.1:5174)
npm run portal:dev

# Typecheck
npm run typecheck

# Playwright suite (starts its own dev server)
npm run portal:test

# Production build → dist/
npm run portal:build

# Deploy to errl.wtf (Cloudflare Pages)
npm run portal:deploy
```

Useful landing URLs: `/?dev=1` (unlocked Phone), `/?intro=1` (optional Arrival overlay), `/?zen=1` (Zen Mode), `/?debug=migrate`.

## Project structure

```
src/
  index.html               # Landing page markup (Errl, nav orbit, Errl Phone)
  apps/
    landing/               # Landing scripts, styles, scene islands, FX, config
    gallery/               # Gallery React components
    static/                # Static pages (about, forum, gallery, assets, studio, errl-designer, design)
  shared/                  # Shared scripts, styles, assets, content, dev panel, types
public/                    # _headers, _redirects, favicon, vendor/pixi.min.js, phone-previews, legacy
tests/                     # Playwright specs
tools/portal/              # Deploy, backup, doctor, safety, checkpoint/rollback scripts
docs/                      # Documentation (start at docs/PROJECT_STATUS.md)
```

## Documentation

- **[docs/AI_EDITING_PLAYBOOK.md](docs/AI_EDITING_PLAYBOOK.md)** — quick guide & copy-paste prompts for editing Portal & Forum
- **[docs/PORTAL_MAP.md](docs/PORTAL_MAP.md)** — visual-to-code UI map (`data-ui-part` anchors, `?inspect=1`)
- **[docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md)** — live routes, recent work, known gaps, doc map
- **[docs/architecture.md](docs/architecture.md)** — build entries, landing runtime, shared code, tests
- **[docs/reference/runtime-global-api.md](docs/reference/runtime-global-api.md)** — `window.*` globals, events, storage keys
- **[docs/reference/errl-phone-capabilities.md](docs/reference/errl-phone-capabilities.md)** — Errl Phone tabs, layers, gestures
- **[docs/deployment/cloudflare-setup.md](docs/deployment/cloudflare-setup.md)** — Cloudflare Pages deployment
- **[docs/REFACTOR_CLEANUP_PLAN.md](docs/REFACTOR_CLEANUP_PLAN.md)** — cleanup history, decisions, remaining phases

Local-only (gitignored) folders kept on disk for reference: `archive/`, `05-Logs/`, `docs/archive/`, `docs/internal/`.

---

*A personal creative project exploring interactive web experiences and visual design tools.*
