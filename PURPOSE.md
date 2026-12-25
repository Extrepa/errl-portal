# Purpose

**Errl Portal** ([https://errl.wtf/](https://errl.wtf/)) is the interactive front door and creative playground for **Errl** — hosting the landing scene, visual design tools, art gallery, lore archive, reusable site elements, and interactive toys.

## 1-to-1 Ecosystem Connection

Errl Portal pairs 1-to-1 with **[Errl Forum](https://github.com/Extrepa/forum)** ([https://forum.errl.wtf/](https://forum.errl.wtf/)):

- **Errl Portal (`errl.wtf`)** handles the interactive visual experience, creative tools, art gallery, lore, and reusable assets.
- **Errl Forum (`forum.errl.wtf`)** handles accounts/SSO, community rooms, messaging, notifications, Avatar/Theme Studio, and D1 cloud state/preset sync back to the Portal.

## What's in the Portal

- **Landing & Errl Phone** — interactive Errl scene, orbiting DOM nav bubbles, Rising Bubbles, optional WebGL layers, Zen/Comfort controls, and the unlockable Errl Phone control panel
- **Errl Designer** (`/errl-designer/`) — unified face/body SVG editor with selection handles, layers, flips, Save/Library modals, and two-way Forum avatar sync
- **Gallery** (`/gallery/`) — grid/orbit/circles views, Floating Hall, collections, search, lightbox, and ZIP downloads
- **Element Vault** (`/assets/`) — reusable loaders, standalone Errl elements, UI components, and CSS primitives
- **Studio Hub** (`/studio/`) — Bubble Blitz (with live Forum avatar support), LimeWire Simulator, and Pin Widget Designer
- **About & Lore** (`/about/`) — Errl origin lore and primary-source essays, plus the **Forum** launchpad (`/forum/`)

## Architecture in one line

A static Vite 7 multi-page build (vanilla HTML/CSS/ES modules for landing and static pages, React 19 + Three.js islands for scene and Gallery) deployed to Cloudflare Pages.

## Technology

- Vite 7 + TypeScript + Playwright
- Vanilla HTML/CSS/JS for landing, static pages, Errl Designer, and Errl Phone
- React 19 (scene islands, Gallery)
- Three.js / React Three Fiber / Drei
- GSAP + Lenis, PixiJS (opt-in WebGL), JSZip

## Rights & Permissions

Original artwork, the Errl character, lore, essays, graphics, and custom source code are **All Rights Reserved** — © Extrepa (Chriss). Please ask permission before copying, reusing, or redistributing any original material. See [LICENSE](LICENSE).

For current routes, status, and docs, see [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) and the [README](README.md).
