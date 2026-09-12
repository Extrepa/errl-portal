# Errl Portal — Project Status

**Last updated:** 2026-07-02  
**Purpose:** Single entry point for what is live, what is in progress, and what is legacy.

---

## Live routes (product spine)

| Route | What it is | Code |
|-------|------------|------|
| `/` | Cinematic landing — arrival (prewarm-gated Enter), metaball nav, Errl Phone (double-tap / hold unlock) | `src/apps/landing/scene/`, `src/index.html` |
| `/?skipIntro=1` | Skip arrival overlay (prewarm still runs before interaction) | `App.tsx`, `scenePrewarm.ts` |
| `/?dev=1&skipIntro=1` | Phone available without unlock gesture | `dev-phone-unlock.js` |
| `/?dom=1` | Legacy DOM bubble nav (dev escape hatch only) | `boot-shell.js`, `portal-app.js` |
| `/fx/metaball-lab/` | Isolated metaball shader lab | `src/apps/static/pages/fx/metaball-lab/` |
| `/gallery/` | Gallery grid + collections | `src/apps/gallery/`, `src/apps/static/pages/gallery/` |
| `/about/` | About page + Lenis scroll | `src/apps/static/pages/about/` |
| `/studio/` | Studio hub (static + React app) | `src/apps/studio/`, `src/apps/static/pages/studio/` |
| `/designer` | Design tool (separate Vite app) | `src/apps/designer/` |
| `/chat` | Chatbot UI | `src/apps/chatbot/` |

**Quick verify:** [cinematic-scene-master-plan.md](./cinematic-scene-master-plan.md#how-to-verify-quickly) and [reference/portal-seamless-ux.md](./reference/portal-seamless-ux.md).

---

## Active work (July 2026)

1. **Portal seamless UX** — prewarm, layout migration v2, mobile unlock, header nav — **shipped**  
   - Reference: [reference/portal-seamless-ux.md](./reference/portal-seamless-ux.md)

2. **Gallery floating hall** — manifest-driven R3F frames at `/gallery/`  
   - Architecture: [gallery-immersive-architecture.md](./gallery-immersive-architecture.md) (if present)

3. **Scene3D / metaball nav** — scroll-driven orbit, Scene tab presets  
   - Master plan: [cinematic-scene-master-plan.md](./cinematic-scene-master-plan.md)  
   - Agent handoff: [scene3d-nav-agent-handoff.md](./scene3d-nav-agent-handoff.md)

---

## Frozen / legacy (not part of landing scene)

| Area | Notes |
|------|--------|
| DOM bubble nav (`?dom=1`) | Legacy escape hatch; not user-facing default after layout v2 migration |
| `src/apps/static/pages/studio/shape-madness/` | CSS/HTML experiment lab — not core portal | See [reference/static-experiments.md](./reference/static-experiments.md) |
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
npm run portal:test      # Playwright: prewarm, unlock, gallery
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
