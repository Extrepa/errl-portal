# Errl Portal — Project Status

**Last updated:** 2026-12-05  
**Purpose:** Single entry point for what is live, what is in progress, and what is legacy.

---

## Live routes (product spine)

| Route | What it is | Code |
|-------|------------|------|
| `/` | Classic DOM bubble landing (Errl + orbiting DOM bubbles + Rising Bubbles); Errl Phone hidden until unlocked (double-tap / hold) | `src/index.html`, `src/apps/landing/scripts/portal-app.js` |
| `/?dev=1` | Phone available immediately without unlock gesture | `dev-phone-unlock.js` |
| `/?scene3d=1` | Experimental metaball goo nav (also toggleable inside Phone → Scene tab) | `src/apps/landing/scene/` |
| `/?intro=1&scene3d=1` | Experimental cinematic Arrival / ENTER overlay + metaball nav (also via Phone → Scene → Preview intro) | `App.tsx`, `scenePrewarm.ts` |
| `/fx/metaball-lab/` | Isolated metaball shader lab | `src/apps/static/pages/fx/metaball-lab/` |
| `/forum/` | Internal "Currently in Progress" forum status page (while `forum.errl.wtf` is offline) | `src/apps/static/pages/forum/` |
| `/gallery/` | Gallery grid + collections | `src/apps/gallery/`, `src/apps/static/pages/gallery/` |
| `/about/` | About page + Lenis scroll | `src/apps/static/pages/about/` |
| `/studio/` | Studio hub split into **Interactive Tools & Toys** (LimeWire, Math Lab, Shape Madness, Pin/Face/Color Customizers) and **Site Elements & Lab Vault** | `src/apps/static/pages/studio/` |
| `/studio/shape-madness/` | Curated interactive shader labs, audio-reactive visuals, and generative studies (32 tiles) | `src/apps/static/pages/studio/shape-madness/` |
| `/studio/math-lab/` | Psychedelic Math Lab — 100 interactive generative math toys | `src/apps/static/pages/studio/math-lab/` |
| `/assets/` | **Element Vault** — reusable site elements (loaders, Head Coin v4, Errl UI components, 24 CSS UI primitives) | `src/apps/static/pages/assets/` |
| `/design/` (and `/designer` → `/design/`) | Coming Soon placeholder (separate designer app kept in `src/apps/designer/`) | `src/apps/static/pages/design/` |
| `/chat` | Chatbot UI | `src/apps/chatbot/` |

**Quick verify:** [cinematic-scene-master-plan.md](./cinematic-scene-master-plan.md#how-to-verify-quickly) and [reference/portal-seamless-ux.md](./reference/portal-seamless-ux.md).

---

## Active work (December 2026)

1. **Classic DOM landing revert + Phone-gated experimental Scene** — `PORTAL_LAYOUT_VERSION = 3` restores classic DOM bubble nav + immediate landing (no ENTER gate) by default; Metaball nav, Arrival intro preview, and shader controls live behind the Errl Phone's Scene tab.

2. **Gallery & repo cleanup** — pruned 30 missing images from `manifest.json`, removed broken phone-tab CSS 404s, untracked `.npm-cache/`, and modernized GitHub Actions Cloudflare Pages workflow (`cloudflare/wrangler-action@v3`).

4. **Full-site QA, Phone fixes, Forum status page & Shape Madness (Dec 2026)** — rerouted offline `forum.errl.wtf` links to `/forum/`, wired `/studio/shape-madness/` into the build and Studio hub, fixed header overflow, broken Studio/Hue/Pin-Designer assets, Errl Phone BG/WebGL/sizing/history/defaults controls, and added `tests/site-health.spec.ts`.

5. **Tools vs. Site Resources Audit & Cleanup (Dec 2026)** — split `/studio/` into **Interactive Tools & Toys** vs **Site Elements & Lab Vault**, wired `/studio/math-lab/` (100 toys) into Vite & Studio, moved reusable UI primitives (`#01–#24`) and Errl UI components out of Shape Madness into `/assets/` (Element Vault), deduplicated loaders/coins, deleted 12 Shape Madness stub drafts + duplicate `.zip` backups, and archived unique legacy files under `archive/cleanup-20261205/`.

---

## Frozen / legacy (not part of default landing scene)

| Area | Notes |
|------|-------|
| Metaball / Arrival intro (`?scene3d=1`, `?intro=1`) | Opt-in behind Errl Phone → Scene tab after layout v3 revert |
| `src/apps/designer/` | Legacy standalone designer app — excluded from default `portal:build`; `/designer` redirects to `/design/` |
| Pixi nav mirror orbs | Guarded/hidden in metaball mode |
| `archive/legacy/`, `archive/legacy-portal-pages-backup/` | Old HTML pages — reference only |

---

## Known gaps

| Item | Priority | Location |
|------|----------|----------|
| Paper.js utilities are placeholders | High (designer) | `src/shared/utils/paper.ts` |
| Keyboard shortcuts hook incomplete | High (designer) | `src/shared/hooks/index.ts` |
| Lazy-load Three/R3F chunk (~1.1MB metaball) | Medium | `MetaballNavCanvas.tsx` |
| Static pages beyond About/Gallery/Studio still use old nav label markup | Low | `src/apps/static/pages/**` |

Details: [internal/implementation/audit-incomplete-tasks.md](./internal/implementation/audit-incomplete-tasks.md)

---

## Build, test & deploy

```bash
npm run portal:dev       # Local Vite (127.0.0.1:5174)
npm run typecheck
npm run portal:test      # Playwright: prewarm, unlock, gallery, site-health (40 tests)
npm run portal:build     # Production dist/
npm run portal:deploy    # Build + wrangler → errl.wtf (Cloudflare Pages)
```

**Production domain:** [https://errl.wtf/](https://errl.wtf/) — see [deployment/cloudflare-setup.md](./deployment/cloudflare-setup.md).

---

## Documentation map

| Doc | Role |
|-----|------|
| **This file** | North star — routes, active work, legacy, gaps |
| [reference/portal-seamless-ux.md](./reference/portal-seamless-ux.md) | **July 2026 UX fix reference + deploy checklist** |
| [cinematic-scene-master-plan.md](./cinematic-scene-master-plan.md) | Landing scene audit + roadmap |
| [reference/errl-phone-capabilities.md](./reference/errl-phone-capabilities.md) | Phone tabs, layers, unlock gestures |
| [deployment/cloudflare-setup.md](./deployment/cloudflare-setup.md) | Deploy to errl.wtf |
| [active/README.md](./active/README.md) | Index of current docs |

---

## Repo layout

```
src/apps/
  landing/    ← cinematic scene (primary product)
  studio/     ← React studio (vite.studio.config.ts)
  designer/   ← design tool
  gallery/    ← gallery app
  static/     ← HTML pages (about, gallery, studio, …)
public/       ← _headers, _redirects (deployed with dist)
docs/         ← you are here
tests/        ← Playwright
tools/portal/ ← deploy-pages.sh, doctor scripts
```
