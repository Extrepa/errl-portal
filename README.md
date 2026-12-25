# Errl Portal

[![CI — typecheck, docs links, build, Playwright](https://github.com/Extrepa/errl-portal/actions/workflows/ci.yml/badge.svg)](https://github.com/Extrepa/errl-portal/actions/workflows/ci.yml)
[![Live Site](https://img.shields.io/badge/live-errl.wtf-00e5ff)](https://errl.wtf/)

The interactive front door and creative playground for **Errl** — deployed to [https://errl.wtf/](https://errl.wtf/) on Cloudflare Pages.

> **Note:** This is a personal creative project that is publicly viewable for hosting and reference. Original artwork, character designs, lore, and source code are **All Rights Reserved** — see [Rights & Permissions](#rights--permissions) and [LICENSE](LICENSE).

---

## Errl Ecosystem (1-to-1 Connected Repositories)

The Errl ecosystem runs as two independent, tightly connected repositories that share authentication, themes, avatar sync, and visual settings across `*.errl.wtf`:

| Repository | Live Site | Purpose |
| :--- | :--- | :--- |
| **[Errl Portal](https://github.com/Extrepa/errl-portal)** *(this repo)* | **[errl.wtf](https://errl.wtf/)** | **Front door & creative playground** — interactive landing scene, Errl Phone visual control panel, Errl Designer, Gallery, Element Vault, Studio toys, and Errl lore archive. |
| **[Errl Forum](https://github.com/Extrepa/forum)** | **[forum.errl.wtf](https://forum.errl.wtf/)** | **Community hub & backend** — accounts/SSO, 16 community rooms, DMs, notifications, Avatar Studio, Theme & Account Studio, Border FX, and D1 cloud sync powering shared identity and presets across `errl.wtf`. |

How they connect 1-to-1:
- **Session & Identity:** `.errl.wtf` cookies and `src/shared/scripts/errl-session.mjs` connect Portal pages to Forum auth APIs (`/api/auth/*`, `/api/public/pulse`).
- **Two-Way Avatar Sync:** `src/shared/scripts/errl-design-sync.mjs` keeps Errl Designer colors/shapes in sync with Forum avatars.
- **Backdrop & Theme Parity:** `errl_fx_v1` cookie and mood themes align visual backdrops between `errl.wtf` and `forum.errl.wtf`.
- **Cloud State & Presets:** Signed-in users back up Errl Phone settings and scene presets to Forum D1 via `/api/account/portal-state` and `/api/portal/presets`.
- **Shared Navigation:** The Browse mega-drawer and live Forum Pulse link directly between Portal destinations and Forum rooms.

---

## What's in it

- **Landing (`/`) & Errl Phone** — classic DOM bubble nav orbiting Errl, Rising Bubbles (Three.js), optional WebGL/Pixi layers, Comfort & Accessibility controls (`Alt+M`), Zen / Auto Zen, and the floating **Errl Phone** control panel (unlock via double-tap/long-press on Errl or `/?dev=1`) featuring Play/Advanced tabs, Undo/Redo, drag-to-stretch resize, saved scene presets, real-site tab previews, and opt-in Border FX.
- **Errl Designer (`/errl-designer/`)** — unified SVG face/body designer with Full and Face modes, `#selection-overlay` handles & multi-select, part duplication & Pieces z-order tracker, whole-Errl and per-part flips/transforms, native `<dialog>` Save & Library modals (v2 snapshots with live thumbnails), stage-left / controls-right responsive layout, and two-way Forum avatar sync. Also handles retired SVG Colorer / Pin Designer / Face Designer URLs via redirects.
- **Gallery (`/gallery/`)** — grid, orbit, and circles views, 3D Floating Hall, collections, cross-collection search, deep links (`?album=&item=`), lightbox, and ZIP downloads.
- **Element Vault (`/assets/`)** — reusable loaders, standalone element showcases (Head Coin v4, Face Popout, Walking Errl, Shatter Loader), Errl UI components, and CSS primitives.
- **Studio Hub (`/studio/`)** — static hub hosting interactive tools and toys: **Bubble Blitz** (with live Forum avatar support), **LimeWire Simulator**, and **Pin Widget Designer**.
- **About & Lore (`/about/`)** — 7-band Errl lore page with Lenis smooth scroll plus readable archive essays (`/about/between-the-glow/`, `/about/meaningful-object/`).
- **Forum Launchpad (`/forum/`)** — bridge page connecting visitors straight into [forum.errl.wtf](https://forum.errl.wtf/).

---

## Technology

- **Vite 7** multi-page static build from `src/` (deployed to `dist/` with modular plugins in `vite/plugins/`)
- **Vanilla HTML/CSS/ES modules** for the landing page, Errl Phone, Errl Designer, and static pages
- **React 19 + TypeScript** for landing scene islands and the Gallery
- **Three.js / React Three Fiber / Drei** for 3D scene and gallery experiences
- **GSAP** (transitions) and **Lenis** (smooth scroll)
- **PixiJS** (self-hosted at `/vendor/pixi.min.js`) for optional WebGL layers
- **JSZip** for gallery downloads
- **Playwright** for end-to-end verification (7 specs)

---

## Getting started

Requires Node 22 (matches CI).

```bash
npm install

# Dev server (http://127.0.0.1:5174)
npm run portal:dev

# Typecheck
npm run typecheck

# Check tracked markdown links
npm run docs:check-links

# Playwright suite (7 specs; starts its own dev server)
npm run portal:test

# Production build → dist/
npm run portal:build

# Deploy to errl.wtf (Cloudflare Pages)
npm run portal:deploy
```

Useful landing URLs: `/?dev=1` (unlocked Phone), `/?intro=1` (optional Arrival overlay), `/?zen=1` (Zen Mode), `/?inspect=1` (visual `data-ui-part` badge overlay), `/?debug=migrate`.

---

## Project structure

```
src/
  index.html               # Landing page markup (Errl, nav orbit, Errl Phone)
  apps/
    landing/               # Landing scripts (phone/, landing/), styles (landing/), scene islands, FX, config
    gallery/               # Gallery React components
    static/                # Static pages (about, forum, gallery, assets, studio, errl-designer, design)
  shared/                  # Shared scripts, styles (header/), assets, content, dev panel, types
public/                    # _headers, _redirects, favicon, vendor/pixi.min.js, phone-previews, legacy
vite/plugins/              # Modular Vite build plugins
tests/                     # Playwright specs (7)
tools/portal/              # Deploy, backup, doctor, safety, doc link check, map capture scripts
docs/                      # Documentation (start at docs/PROJECT_STATUS.md)
```

---

## Documentation

- **[docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md)** — live routes, recent work, known gaps, full doc map
- **[docs/PORTAL_MAP.md](docs/PORTAL_MAP.md)** — visual-to-code UI map (`data-ui-part` anchors, `?inspect=1`)
- **[docs/AI_EDITING_PLAYBOOK.md](docs/AI_EDITING_PLAYBOOK.md)** — quick guide & copy-paste prompts for editing Portal & Forum
- **[docs/architecture.md](docs/architecture.md)** — build entries, Vite plugins, landing runtime, shared code, tests
- **[docs/reference/errl-phone-capabilities.md](docs/reference/errl-phone-capabilities.md)** — Errl Phone tabs, layers, gestures, FX
- **[docs/reference/errl-designer-guide.md](docs/reference/errl-designer-guide.md)** — Errl Designer tools, selection, layers, Library & sync
- **[docs/reference/studio-and-element-vault.md](docs/reference/studio-and-element-vault.md)** — Studio toys & Element Vault catalog
- **[docs/reference/runtime-global-api.md](docs/reference/runtime-global-api.md)** — `window.*` globals, events, storage keys
- **[docs/deployment/cloudflare-setup.md](docs/deployment/cloudflare-setup.md)** — Cloudflare Pages deployment
- **[docs/REFACTOR_CLEANUP_PLAN.md](docs/REFACTOR_CLEANUP_PLAN.md)** — cleanup history, decisions, remaining phases

Local-only (gitignored) folders kept on disk for reference: `archive/`, `05-Logs/`, `docs/archive/`, `docs/internal/`.

---

## Rights & Permissions

**Copyright © Extrepa (Chriss). All rights reserved.**

This repository is public on GitHub for hosting and reference, not as an open-source template. Original artwork, the Errl character, lore, essays, graphics, custom tools, and site code may not be copied, redistributed, sold, minted, or republished as your own — or used for AI/ML training — without prior written permission. Third-party dependencies remain under their own licenses.

To request permission to use or feature anything from this project, reach out via [GitHub (`@Extrepa`)](https://github.com/Extrepa), [errl.wtf](https://errl.wtf/), or [forum.errl.wtf](https://forum.errl.wtf/). See [LICENSE](LICENSE) for full details.
