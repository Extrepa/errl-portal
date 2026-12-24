# Purpose

Errl Portal is the creative web home for **Errl** at [https://errl.wtf/](https://errl.wtf/) — an interactive landing experience plus a set of tools and pages for Errl's world, art, lore, and reusable site elements.

## What it is

- **Landing** with Errl, orbiting nav bubbles, Rising Bubbles, optional WebGL layers, and the Errl Phone control panel
- **Errl Designer** (unified face/body SVG editor) at `/errl-designer/`
- **Gallery** with collections, views, and downloads
- **Element Vault** (`/assets/`) with reusable loaders, UI components, and CSS primitives
- **Studio hub** (`/studio/`) with toys and links
- **About** essays and a **Forum** launchpad (community lives at `forum.errl.wtf`)
- Shared session, theme, Browse drawer, and avatar-sync helpers used across portal pages and the forum

## Architecture in one line

A static Vite multi-page build (vanilla HTML/CSS/ES modules for the landing and static pages, React islands for scene and gallery) deployed to Cloudflare Pages.

## Technology

- Vite + TypeScript
- Vanilla HTML/CSS/JS for landing/static pages and the Phone
- React 19 (scene islands, Gallery)
- Three.js / React Three Fiber / Drei
- GSAP + Lenis
- PixiJS (opt-in WebGL), JSZip, Playwright

For current routes, status, and docs, see [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) and the [README](README.md).
