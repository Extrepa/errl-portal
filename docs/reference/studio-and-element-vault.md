# Studio Hub & Element Vault

**Last updated:** 2026-12-29
**Routes:** `/studio/` (Studio Hub) · `/assets/` (Element Vault)

This guide documents the two static showcase hubs in `errl-portal`: **Studio** (interactive tools and toys) and **Element Vault** (reusable UI components, loaders, and Forum elements).

---

## Studio Hub (`/studio/`)

The Studio hub is a static page rendered from shared project data (`src/apps/static/pages/studio/index.html` + `src/apps/static/content/studio-projects-content.mjs`). It is **not** the retired legacy React Studio app removed in Dec 2026.

### Live interactive tools & toys

| Name | Route | Source | Notes |
|------|-------|--------|-------|
| **Studio Hub** | `/studio/` | `src/apps/static/pages/studio/index.html` | Index linking interactive tools/toys and lab vault items |
| **Errl's Bubble Blitz** | `/studio/bubble-blitz/` | `src/apps/static/pages/studio/bubble-blitz/index.html` | Standalone browser game with live Forum avatar support when signed in |
| **LimeWire Simulator** | `/studio/limewire-simulator/` | `src/apps/static/pages/studio/limewire-simulator/index.html` | Nostalgic interactive simulator toy |
| **Pin Widget Designer** | `/studio/pin-widget/ErrlPin.Widget/designer` | `src/apps/static/pages/studio/pin-widget/ErrlPin.Widget/designer.html` | Interactive pin widget designer, also embedded in Errl Phone's **Pin** tab |

*Note:* The Forum (`forum.errl.wtf`) links directly to `/studio/`, `/studio/bubble-blitz/`, `/studio/limewire-simulator/`, and `/errl-designer/`. Keep those routes live (or add redirects in `public/_redirects` and coordinate Forum links before moving any route).

### Retired Studio routes (`public/_redirects`)

| Old URL | Redirect |
|---------|----------|
| `/designer`, `/designer/`, `/designer.html` | `/studio/` (302) |
| `/studio/math-lab`, `/studio/math-lab/*` | `/studio/` (301) |
| `/studio/shape-madness`, `/studio/shape-madness/*` | `/studio/` (301) |
| `/fx/metaball-lab`, `/fx/metaball-lab/*` | `/studio/` (301) |

---

## Element Vault (`/assets/`)

The Element Vault catalogs reusable visual elements, animated loaders, CSS UI primitives, and Forum-ready interface components.

- **Entry & catalog:** `src/apps/static/pages/assets/index.html` backed by `src/apps/static/pages/assets/manifest.json`.
- **Build plugin:** `vite/plugins/copy-assets.ts` (`copyElementVaultContentPlugin`) copies `errl-components/`, `forum-elements/`, and `portal-elements/` directly into `dist/assets/`.

### Standalone element pages

| Route | Source |
|-------|--------|
| `/assets/errl-head-coin-v4/` | `src/apps/static/pages/assets/errl-head-coin-v4/index.html` |
| `/assets/errl-face-popout/` | `src/apps/static/pages/assets/errl-face-popout/index.html` |
| `/assets/walking-errl/` | `src/apps/static/pages/assets/walking-errl/index.html` |
| `/assets/errl-shatter-loader/` | `src/apps/static/pages/assets/errl-shatter-loader/index.html` |

### Reusable component folders

- **`src/apps/static/pages/assets/errl-components/`** — `chroma-bloom-button`, `iridescent-goo-card`, `liquid-crystal-text`, `quantum-slime-halo`.
- **`src/apps/static/pages/assets/portal-elements/`** — `floating-style-popout.html`, `rainbow-fold-drawer.html`, `border-fx-frame.html`, `orbiting-glass-bubbles.html`, `progressive-reveal-accordion.html`, `bubble-snake-perimeter.html`.
- **`src/apps/static/pages/assets/forum-elements/`** — `errl-tab-switcher.html`, `errl-select-dropdown.html`, `section-header-toolbar.html`, `neon-confirm-dialog.html`, `scroll-safe-slider-guard.html`, `forum-logo-badge.html`, `neon-gradient-card.html`, `neon-nav-pills.html`, `post-action-popover.html`, `return-to-top-orb.html`, `tagline-hover-bar.html`, `user-role-mood-chip.html`, `welcome-profile-mini-card.html`.

---

## Rights reminder

Reusable showcase elements in the Element Vault are built for the Errl ecosystem and remain covered by [LICENSE](../../LICENSE) (All Rights Reserved). Please ask permission before copying or redistributing original components or artwork outside Errl projects.

See also: [PROJECT_STATUS.md](../PROJECT_STATUS.md), [static-experiments.md](./static-experiments.md), [errl-designer-guide.md](./errl-designer-guide.md).
