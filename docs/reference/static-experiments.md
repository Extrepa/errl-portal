# Static pages & retired experiment routes

**Last updated:** 2026-12-23
**Purpose:** Clarify which static HTML under `src/apps/static/pages/` is built and deployed today, and where retired experiment URLs go.

All pages listed below are Vite inputs in `vite.config.ts` and deploy as static output in `dist/`.

---

## Live static pages

| Page | URL | Source |
|------|-----|--------|
| Home | `/` | `src/index.html` (landing runtime) |
| About | `/about/` | `src/apps/static/pages/about/` |
| About — archive essays | `/about/between-the-glow/`, `/about/meaningful-object/` | `src/apps/static/pages/about/{between-the-glow,meaningful-object}/` |
| Forum launchpad | `/forum/` | `src/apps/static/pages/forum/` |
| Gallery | `/gallery/` | `src/apps/static/pages/gallery/` + React app in `src/apps/gallery/` |
| Element Vault | `/assets/` | `src/apps/static/pages/assets/` |
| Element Vault standalones | `/assets/errl-head-coin-v4/`, `/assets/errl-face-popout/`, `/assets/walking-errl/`, `/assets/errl-shatter-loader/` | `src/apps/static/pages/assets/*/` |
| Studio hub | `/studio/` | `src/apps/static/pages/studio/index.html` |
| LimeWire Simulator | `/studio/limewire-simulator/` | `src/apps/static/pages/studio/limewire-simulator/` |
| Bubble Blitz | `/studio/bubble-blitz/` | `src/apps/static/pages/studio/bubble-blitz/` |
| Pin Widget Designer | `/studio/pin-widget/ErrlPin.Widget/designer` | `src/apps/static/pages/studio/pin-widget/` |
| Errl Designer (unified) | `/errl-designer/` | `src/apps/static/pages/errl-designer/` |
| Design handoff | `/design/` | `src/apps/static/pages/design/` |
| Hue examples | `/fx/hue-examples.html` | `src/apps/landing/fx/hue-examples.html` |

---

## Retired routes (redirects in `public/_redirects`)

| Old URL | Redirect |
|---------|----------|
| `/designer`, `/designer/`, `/designer.html` | `/studio/` (302) |
| `/studio/svg-colorer`, `/studio/svg-colorer/*` | `/errl-designer/` (301) |
| `/pin-designer`, `/pin-designer/*` | `/errl-designer/` (301) |
| `/pin-designer-face-only`, `/pin-designer-face-only/*` | `/errl-designer/?mode=face` (301) |
| `/studio/math-lab`, `/studio/math-lab/*` | `/studio/` (301) |
| `/studio/shape-madness`, `/studio/shape-madness/*` | `/studio/` (301) |
| `/fx/metaball-lab`, `/fx/metaball-lab/*` | `/studio/` (301) |

Older prototypes (Shape Madness lab pages, SVG Colorer, Psychedelic Math Lab, Metaball Lab, legacy React Studio/Designer/chatbot) are no longer in the repo; historical copies live in the local untracked `archive/` folder and in git history.

---

## Notes

- **Errl Designer** is `src/apps/static/pages/errl-designer/` (built at `/errl-designer/`), not the removed legacy React app. `copyIframeHtmlFilesPlugin` copies its iframe HTML (`errl-designer.html`) into `dist`. Layout: stage left, controls right at every width; the Pin Widget Designer follows the same arrangement in Split mode and with its region panel (stacking only below 360px) — see `tests/designer-mobile-layout.spec.ts`.
- **Studio hub** is `src/apps/static/pages/studio/index.html`, rendered from shared static data/scripts; there is no React Studio app anymore.
- **Element Vault** copies `errl-components/` and `forum-elements/` into `dist/assets/` via `copyElementVaultContentPlugin`.

See also: [PROJECT_STATUS.md](../PROJECT_STATUS.md), [architecture.md](../architecture.md).
