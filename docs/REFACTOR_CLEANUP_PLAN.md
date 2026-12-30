# Errl Portal — Refactor & Cleanup Plan

> **Completed Dec 2026:** Phases 1–6 finished and merged to `main`. See [PROJECT_STATUS.md](./PROJECT_STATUS.md) and [PORTAL_MAP.md](./PORTAL_MAP.md) for current live status and module layout; keep this file as historical cleanup rationale.

**Status:** Phases 0–4 executed on 2026-12-23; Phase 5 partial (Vite plugins extracted), Phase 6 done, `portal:test` fully green (branch `refactor/cleanup-2026-12`)
**Created:** 2026-12-23  
**Baseline commit:** `7eb9db7` (clean tree, `npm run typecheck` passes)  
**Scope:** dead/frozen code, tracked junk, archive & session logs, documentation, build/test config, and the highest-leverage structural refactors in the shipped landing app.

> Ground rule: **git history is the backup.** Deleting tracked files from `HEAD` does not lose anything; no need to keep `archive/` or `docs/archive/` folders inside the working tree just for preservation. Work phase-by-phase on a branch (`refactor/cleanup-2026-12`), committing per phase so any step can be reverted independently.

### Decisions locked (2026-12-23)

- **Keep data/logs/docs locally, just untracked.** `archive/`, `05-Logs/`, `docs/archive/`, `docs/internal/`, and `docs/environment-variables.example` stay on disk exactly where they are; they are removed from git with `git rm -r --cached` + `.gitignore` entries (not deleted from the working tree). Note: an ignored local copy is not backed up — don't run `git clean -fdx`, and consider copying those folders to a sibling `errl-portal-archive/` once for safety.
- **Remove `src/apps/designer/`, `src/apps/studio/` (React app), and `src/apps/chatbot/`** — all retired, not being continued.
- **Keep the static Studio hub** (`src/apps/static/pages/studio/**`, including `limewire-simulator/`, `bubble-blitz/`, `pin-widget/ErrlPin.Widget/designer.html`) — only the dead React `src/apps/studio/` app goes.
- **`docs/internal/` is old project notes** — keep locally as untracked archive rather than rewriting it.

### Execution status

| Phase | State | Commit / notes |
|-------|-------|----------------|
| 0 — Baseline | ✅ Done | Branch `refactor/cleanup-2026-12`; `typecheck` + `portal:build` pass; `dist` manifest captured; `portal:test` baseline has 3 pre-existing failing `site-health` assertions (stale Forum/Studio/Vault expectations, unrelated to cleanup). |
| 1 — Junk, duplicates, empty dirs | ✅ Done | `4b9d7b6` |
| 2 — Dead apps, shared code, tools, deps | ✅ Done | `800ff05`; removed Studio/Designer/chatbot, dead shared trees/tools, dead deps; `portal:test` now includes `portal-upgrades.spec.ts` (3 passing tests); typecheck + build pass. |
| 3 — Untrack archive/logs/notes locally | ✅ Done | `c1ce84a`; files remain on disk; safety copy at `../errl-portal-local-archive/` (~113 MB). |
| 4 — Docs rewrite & consolidation | ✅ Done | Stale pre-rewrite copies saved to `../errl-portal-local-archive/docs/stale/`; docs reorganized under `docs/reference/`; all tracked markdown links resolve. |
| 5 — Landing structural refactor | 🟡 Mostly Done | Vite plugins extracted to `vite/plugins/` (`239a4a7`). Across `refactor/ai-ergonomics-2026-12` and `refactor/portal-app-split-2` (2026-12-24): CSS monoliths split (`header/`, `landing/`), `src/index.html` split (2,347 → 1,026 lines), `errl-designer.html` split (2,615 → 428 lines + `.css`/`.js`), `portal-app.js` split across passes 1–3 (5,982 → 1,358 lines) into `phone/` + `landing/` modules, and `BUILTIN_REPO_DEFAULTS` deduped via `portal-constants.js`. |
| 6 — Guardrails (CI tests, link check) | ✅ Done | `db43fcf`: `.github/workflows/ci.yml` + `docs:check-links`. Full `portal:test` green (49 passed). |

**Notable Phase 4 changes:** rewrote `PROJECT_STATUS.md`, `architecture.md`, `README.md`, `PURPOSE.md`, `cinematic-scene-master-plan.md`, `deployment/DEPLOYMENT_CHECKLIST.md`; updated `cloudflare-setup.md`; moved `border-fx-experiments.md`, `effects-master-reference.md`, `gallery-immersive-architecture.md`, `runtime-global-api.md` into `docs/reference/`; rewrote `static-experiments.md`; updated `errl-phone-capabilities.md`, `portal-seamless-ux.md`, `portal-nav-and-design-visibility.md`; deleted stale `docs/index.md`, `project-structure.md`, `upgrade-merge-handoff.md`, `test-fixes-plan-2026-01-15.md`, `active/README.md`, `reference/README.md`, `deployment/URL_SIMPLIFICATION_*.md`; added root `AGENTS.md`.

---

## 1. Snapshot (audited 2026-12-23)

| Area | Tracked files | Size in git | Notes |
|------|--------------:|------------:|-------|
| `src/` overall | 690 | ~213 MB | 208 MB of that is gallery images |
| `src/shared/assets/legacy/gallery` | 315 | 208 MB | **All 315 referenced by the gallery manifest** — not dead |
| `src/apps/designer` | 124 | 856 KB | Frozen legacy React designer, **not built** |
| `src/apps/studio` | ~21 | 276 KB | Dead React studio, not in portal build |
| `archive/` | 355 | 11 MB | Legacy prototypes, old pages, cleanup dumps |
| `docs/` | 112 | 840 KB | 78 of 112 files are in `docs/archive/` |
| `05-Logs/` | 58 | 9.1 MB | Session logs, old cleanup screenshots |
| `public/` | 20 | 724 KB | |
| `tools/` | 19 | 112 KB | Includes 3 dead generators + broken doctor scripts |

**What actually ships** via `npm run portal:build` (`vite.config.ts` inputs):
`/` (`src/index.html`), `/about/` (+ 2 archive subpages), `/forum/`, `/gallery/`, `/assets/` (+ 4 standalone elements), `/design/`, `/studio/` (+ `limewire-simulator/`, `bubble-blitz/`, `pin-widget/ErrlPin.Widget/designer.html`), `/errl-designer/`, `/fx/hue-examples.html`.  
Everything else under `src/` is either imported by those entries, copied by plugins, or dead.

**Local-only clutter (already ignored, fine):** `node_modules/` (459 dirs), `.npm-cache/` (473 MB), `dist/` (419 MB), `.local/` (3.2 MB), `.wrangler/`, `test-results/`. Add `.local/` to `.gitignore` explicitly.

---

## 2. Audit findings

### 2.1 Dead app trees inside `src/`

**A. `src/apps/designer/` — 124 files, 856 KB (frozen legacy, excluded from build)**
- Not an input in `vite.config.ts`; only built by `vite.designer.config.ts` + `designer:build` script, which nothing runs or deploys.
- Still wired into: `vite.config.ts` dev rewrite (`/designer`, `/designer.html` → `/apps/designer/index.html`), alias `@designer`, `package.json` (`designer:build`), `tools/portal/doctor-structure.sh`, `vite.designer.config.ts`, and a pile of stale docs.
- The `src/shared/utils/paper.ts` placeholder + `src/shared/hooks/index.ts` placeholders exist **only** for this app. The entire `docs/internal/implementation/audit-incomplete-tasks.md` is about this frozen app.

> ⚠️ **Do not confuse** `src/apps/designer/` (legacy frozen React app) with `src/apps/static/pages/errl-designer/` (the **live** Errl Designer static page, built and deployed at `/errl-designer/`). The live one stays.

**B. `src/apps/studio/` — ~21 files, 276 KB (dead React studio)**
- Only built by `vite.studio.config.ts` (`studio:build` → `dist-mini/`) — **not** part of `portal:build` / deploy. `dist/studio/` contains only the static Studio hub pages, not this React bundle.
- Its supporting code, used nowhere live:
  - `src/components/ui/` (5 shadcn-style files)
  - `src/shared/components/ui/` (6 files), `src/shared/components/projects/` (5 demo components), `src/shared/components/component-library/` (catalog + 20 KB zip)
  - `src/apps/studio/features/live-studio/` (ErrlLiveStudio, ErrlLiveStudioPro, StudioShell, SVGTab…)
  - Pages target retired routes (`/studio/math-lab/`, `/studio/shape-madness/` were archived Dec 10).

**C. `src/apps/chatbot/` — 80 KB (removed per decision)**
- Placeholder `/chat` app, unlisted from Browse; uses `react-markdown` + local Ollama. Only wired as a Vite input (`'chat'`), a `/chat` dev rewrite, and `docs/environment-variables.example`. Removing it also drops `react-markdown`.

### 2.2 Dead shared modules & one-off tools

Verified with repo-wide grep (no references outside their own folder, or only referenced by dead designer/studio code):

| Path | Status |
|------|--------|
| `src/shared/utils/assetStore.js`, `bus.js`, `cloudAdapter.js`, `cookies.ts`, `historyManager.ts`, `paper.ts`, `settings.ts`, `urlResolver.ts`, `zipBundler.js` | Dead once designer/studio are gone (only `doctor-studio.mjs` mentions some) |
| `src/shared/hooks/index.ts` | Designer-only placeholder |
| `src/shared/examples/cookie-usage.ts` | Dead (only consumer of `cookies.ts`/`settings.ts`) |
| `src/shared/tools/ErrlAtlasBuilder.jsx`, `errl-path-swapper*.js/.css`, `ScaryGame.html`, `generate_errl_poses.py` | Dead one-offs |
| `src/shared/data/errl/**` (18 path-data files) | Only referenced by `errl-path-swapper` |
| `src/shared/partials/portal-nav-four.html` | Unreferenced |
| `src/shared/parser/constants.ts` | Only referenced by `cleanupSvgAttribute` |
| `src/shared/components/svg/cleanupSvgAttribute.*` (5 files incl. a `.test.ts` that never runs) | Unreferenced anywhere |
| `src/shared/vendor/pixi.min.js` | Byte-identical duplicate of `public/vendor/pixi.min.js`; runtime loads `/vendor/pixi.min.js` |
| `src/types/errl-design-system.d.ts` | Stub for external design system removed long ago; only wired in `tsconfig.json` |
| `src/apps/landing/fx/dev-system.js`, `parameter-controls.js` | Unreferenced, yet **shipped in `dist/fx/` and `dist/apps/landing/fx/`** by the copy step |
| `src/portal/`, `src/studio/`, `src/assets/` | Empty except `.DS_Store` |

**Keep (verified live):** `src/shared/scripts/*` (all referenced), `src/shared/styles/*` except `tailwind.css` (see §2.9), `src/shared/content/portal-changelog.mjs`, `src/shared/devpanel/*` (dynamic import from `portal-app.js`), `src/shared/types/global.d.ts` (ambient PIXI/Window types), `src/apps/landing/fx/*` except the 2 dead files, `src/apps/gallery/*` (imported by gallery page).

### 2.3 Broken / dead scripts and tools

`package.json` scripts whose targets **do not exist** or depend on dead paths:
- `main: electron/main.js`, `portal:preview`, `portal:preview:dev` → **no `electron/` directory exists**.
- `agent:browser` → `tools/browser-control/server.ts` missing.
- `catalog:component-rips`, `thumbnails:generate`, `thumbnails:force`, `inventory:scan`, `extract:framer` → scripts look for `packages/component-rips/` and `docs/catalog/component-rips/`, neither exists.
- `studio:dev`, `studio:stop`, `studio:logs`, `studio:build`, `studio:preview` → dead studio app / `dist-mini`.
- `designer:build` → frozen legacy designer.
- `portal:doctor:deps` checks for `express/cors/multer` (unused); `portal:doctor:studio` checks nonexistent `src/pages/Studio.jsx`, `src/apps/ErrlLiveStudioPro.jsx`, etc.; `portal:doctor:structure` expects `src/apps/studio/src/app/router.tsx`.

`tools/` cleanup:
- Delete: `extract-framer-browser.mjs`, `generate-component-rips-manifest.mjs`, `generate-component-thumbnails.mjs`, `update-component-inventory.mjs`, `doctor-studio.mjs` (and fix or delete `doctor-deps.sh` / `doctor-structure.sh`).
- Delete empty `tools/gallery/`.
- Keep: `deploy-pages.sh`, `backup-dist.sh`, `doctor-build.sh`, `doctor-env.sh`, `doctor-safe-mode.sh`, `safety-check.sh`, `visual-test.sh`, `checkpoint.sh`, `rollback.sh`, `start/stop/logs-studio.sh` → **review**: the last three are just `vite` wrappers for the dead studio; can go.
- `tests/portal-upgrades.spec.ts` exists but is **not** in the `portal:test` script (which runs 4 other specs). Either add it or archive it.

### 2.4 Dead dependencies

After removing `src/apps/designer` + `src/apps/studio`, these have no real import left in live code or active tooling:

**dependencies:** `@monaco-editor/react`, `monaco-editor`, `fabric`, `flubber`, `framer-motion`, `lucide-react`, `react-router-dom`, `react-markdown`, `zod`, `@react-three/postprocessing`, `paper` (only placeholder util), `express`, `cors`, `multer`, `mime-types`, `electron`, `tailwindcss`, `autoprefixer`, `postcss` (after removing `tailwind.css`), `playwright` (only dead generator scripts; tests use `@playwright/test`).
**devDependencies:** `express` types (`@types/express`), `@types/paper`, `tsx` (only dead `agent:browser`), `baseline-browser-mapping`.

**Keep:** `react`, `react-dom`, `jszip` (gallery download), `gsap`, `lenis`, `three`, `@react-three/fiber`, `@react-three/drei`, `@playwright/test`, `vite`, `typescript`, `@vitejs/plugin-react`, plus whatever `npm run typecheck/build/test` still needs. Verify with `grep` and `typecheck` after removal; don't trust this list blindly.

Note: `playwright.config.ts` + `@playwright/test` stay. `tailwind.config.ts` / `postcss.config.js` delete with the deps (Vite auto-loads `postcss.config.js`, so remove it when Tailwind support goes).

### 2.5 Duplicated files
- `public/apps/landing/config/errl-defaults.json` == `src/apps/landing/config/errl-defaults.json` (identical md5). In dev, Vite root `src` resolves `/apps/landing/config/...` from the `src/` copy; in build the copy plugin also copies the `src/` copy. `public/` copy appears redundant — verify with a dev+build fetch before deleting.
- `src/shared/vendor/pixi.min.js` == `public/vendor/pixi.min.js` (identical) → delete the `src/shared/vendor` copy.
- `src/index.html` inline `BUILTIN_REPO_DEFAULTS` fallback duplicates `errl-defaults.json` content (added Dec 20 as a safety net) — decide one canonical source in Phase 5 rather than now.

### 2.6 Tracked junk / artifacts in git
- `.dev-server.pid` (6 bytes)
- `.npm-logs/2026-01-14T06_27_38_762Z-eresolve-report.txt`
- `dist-mini/` (3 files: build artifact of the dead studio config)
- `05-Logs/Implementation/Cleanup-Archive/**` (19 tracked files incl. 8.8 MB screenshots/logs)
- No tracked `.DS_Store` (good; they're ignored).

### 2.7 Archive and logs — out of `HEAD`
- `archive/` — 355 tracked files, 11 MB. Nothing in the build or live code references it. Git history has it forever; keeping it in HEAD only bloats clones and confuses "what's real". Some of its folders are already gitignored/untracked locally (total on disk ~103 MB).
- `05-Logs/` — 58 tracked files, 9.1 MB. Personal session logs; latest entries stop around Apr 2026. Recent session history already lives in `PROJECT_STATUS.md`. Keep local-only via `.gitignore` (e.g. `05-Logs/`) or move to a sibling notes repo.
- `docs/archive/` — 78 tracked historical status reports (all Jan 2026 "DEPLOYMENT_FIX_* / VERIFICATION_*"). Delete from HEAD; history keeps them.

### 2.8 Documentation rot

**Stale / wrong active docs (rewrite or delete):**
- `docs/PROJECT_STATUS.md` — missing the **Dec 22** commit (`7eb9db7`: mobile phone/drawer/studio polish, bubble modes, gallery orbit fix, saved scene presets). Its "Known gaps" table lists the ~1.1 MB Metaball chunk (Metaball was retired Dec 10) and three items that only concern the frozen designer app. "Legacy" table still says `/designer` redirects to `/studio/` — true, but `src/apps/designer` should be deleted too.
- `docs/index.md` — points at `internal/verification/`, `internal/deployment/`, `internal/testing/` which **do not exist**; duplicates the doc map in `PROJECT_STATUS.md`.
- `docs/architecture.md` — last updated 2026-01-09; lists Monaco/Fabric/design system as core stack.
- `docs/project-structure.md` — last updated 2026-01-09; describes a directory tree that no longer exists.
- `docs/upgrade-merge-handoff.md` — about merging a sibling `errl-portal-upgrade` repo and the "Metaball nav merge layer" that was retired Dec 10; links to archived docs.
- `docs/runtime-global-api.md` — says default nav mode is **metaball** (retired Dec 10; current default is Atmospheric/DOM per `PROJECT_STATUS.md`). Rewrite against `src/apps/landing/scripts/boot-shell.js`.
- `docs/test-fixes-plan-2026-01-15.md` — obsolete test plan from January (references old `/pin-designer/` paths).
- `docs/reference/static-experiments.md` — describes `shape-madness`, `metaball-lab`, `studio/svg-colorer` as built pages; all three are archived/redirected.
- `docs/active/README.md` — references archived `scene3d-nav-agent-handoff` / `docs/upgrade-merge-handoff.md` and a `05-Logs/Daily/2026-07-02-cursor-notes.md`.
- `docs/deployment/URL_SIMPLIFICATION_DOUBLE_CHECK.md`, `URL_SIMPLIFICATION_VERIFICATION.md` — historical verification reports; archive/delete.
- `docs/internal/implementation/*` (11 files) — `audit-incomplete-tasks.md` + `action-plan-incomplete-tasks.md` + several others are entirely about the frozen designer app; `documentation-index.md` is self-described as stale and lists files that no longer exist; `ARCHIVE_GUIDE.md`, `ISSUE_TRACKING_TEMPLATE.md`, `INTEGRATION_POINTS.md`, `ERRL_GOO_FIXES_SUMMARY.md`, `QUICK_START_FOR_FUTURE_WORK.md`, `future-features.md`, `documentation-map.md` are superseded. Either delete the whole tree or keep only `future-features.md`/`QUICK_START` after rewriting.
- `docs/internal/DOCUMENTATION_CLEANUP_SUMMARY.md` — Jan 2026 reorg log.

**Link rot:** 1 broken relative link in active docs: `docs/reference/errl-phone-capabilities.md` → `../scene3d-nav-agent-handoff.md` (moved to `docs/archive/`). Also missing referenced log `05-Logs/Daily/2026-01-15-future-plans.md` (in archived docs).

**Keep (after review/update):**
- `README.md` (trim Monaco/Fabric/playwright claims & project tree), `PURPOSE.md` (minor)
- `docs/PROJECT_STATUS.md` (north star, update)
- `docs/cinematic-scene-master-plan.md` (check Metaball references)
- `docs/border-fx-experiments.md` → move to `docs/reference/`
- `docs/effects-master-reference.md` (61 KB, Jan 2026 — verify still accurate, then move to `docs/reference/`)
- `docs/gallery-immersive-architecture.md` → move to `docs/reference/`, note spikes shipped status
- `docs/reference/errl-phone-capabilities.md` (update Dec 20–22 changes, fix link)
- `docs/reference/portal-seamless-ux.md` (July 2026, review against current code)
- `docs/reference/portal-nav-and-design-visibility.md` (Apr 2026 — review; merge into seamless-ux if redundant)
- `docs/deployment/cloudflare-setup.md`, `docs/deployment/DEPLOYMENT_CHECKLIST.md` (review)
- `docs/environment-variables.example` — only documents the chatbot Ollama variable; untrack with the local notes (see Phase 3).

**Target `docs/` layout:**
```
docs/
  PROJECT_STATUS.md
  architecture.md              ← rewritten (actually current stack/build/routes)
  deployment/
    cloudflare-setup.md
    DEPLOYMENT_CHECKLIST.md
  reference/
    border-fx-experiments.md
    effects-master-reference.md
    errl-phone-capabilities.md
    gallery-immersive-architecture.md
    portal-nav-and-design-visibility.md
    portal-seamless-ux.md
    runtime-global-api.md      ← rewritten
    static-experiments.md      ← rewritten (or folded into PROJECT_STATUS)
  internal/future-features.md  ← optional; only if you want a roadmap
```
Add root `AGENTS.md` (short, current: routes, commands, "do not edit archive", phone test gate, doc map) if agents/Cursor will keep working here — the old handoff docs were doing this job badly.

### 2.9 Config rot
- `vite.studio.config.ts`, `vite.designer.config.ts` — delete.
- `vite.config.ts`:
  - remove aliases `@studio`, `@legacy`, `@designer`;
  - remove dev rewrite mapping `/designer(.html)` → `apps/designer/index.html` (keep `/errl-designer/` rewrites and `/studio/svg-colorer` → `/errl-designer/` redirects);
  - remove `/api/component-library` proxy if the static Studio hub doesn't use it (verify);
  - later (Phase 5) extract the 10 inline plugins into `vite/plugins/*.ts`; `copyIframeHtmlFilesPlugin` must stay (it copies `errl-designer.html` for the live iframe page);
  - note the build copies the whole `src/apps/landing/fx` dir to `dist/fx` + `dist/apps/landing/fx`, so deleting `dev-system.js` / `parameter-controls.js` removes them from the deploy too.
- `tsconfig.json`: remove paths `@studio/*`, `@legacy/*`, `@errl-design-system`, `@errl-design-system/styles/*` (and the `../all-components` reference in tsconfig/vite.studio); decide whether to un-exclude `src/apps/landing/fx/**/*` (would actually typecheck the FX modules — do as separate change expecting errors) and whether to include `tests/` in typecheck.
- `tailwind.config.ts`, `postcss.config.js`, `src/shared/styles/tailwind.css` — only consumed by the dead studio app; remove.
- `.github/workflows/deploy-cloudflare.yml` is fine (Node 22, typecheck, build, CF pages). Consider adding `portal:test` (with Playwright install + cache) in Phase 6.
- `package.json` `precommit` isn't a real hook; it's just a script — harmless but note. `main: electron/main.js` remove.
- `.gitignore`: add `.local/`, `dist-mini/` (if keeping artifact folders locally), `05-Logs/` (if logs stay local), `.dev-server.pid`.

### 2.10 Structural issues (biggest payoff, do after cleanup)
1. **`src/index.html` is 2,344 lines / 171 KB** (26 script tags, 2 inline `<style>` blocks, 190-line inline bootstrap script around lines 964–1154, more inline JS at the bottom).
2. **`src/apps/landing/scripts/portal-app.js` is 5,981 lines** and owns almost everything in recent commits (phone layout/drag/resize, tab switcher, sliders, resets, undo/redo, presets, bubbles, scene bridge). Every polish change has a huge blast radius.
3. **`src/apps/landing/styles/styles.css` is 4,089 lines**; `phone-border-fx.mjs` is 1,189 lines (already nicely isolated).
4. **`vite.config.ts` is 487 lines with 10 inline plugins** doing manual copy/reorganize logic. Works, but hard to reason about; several can likely collapse into one `closeBundle` copy step plan or `public/` layout.
5. **`src/shared/` is a junk drawer** mixing live runtime scripts/styles with dead designer leftovers. After cleanup it becomes small and honest.
6. **Tests are smoke-level** (4 specs run, 49 tests; a 5th spec sits unrun). No unit test runner. The riskiest logic (slider bounds, tab resets, presets, phone drag/resize, undo/redo) has the least coverage.

### 2.11 Assets / repo weight
- `src/shared/assets/legacy/gallery` is 208 MB / 315 files, **all referenced** by `src/apps/static/pages/gallery/manifest.json` (0 unreferenced). Largest file is 4.1 MB — under Cloudflare Pages' 25 MiB limit (CI deletes files >25 MB from `dist`). It is not cleanup material, but if clone/build size becomes painful, the long-term move is hosting gallery images outside git (R2/Pages assets or Git LFS) — separate project, not part of this cleanup.
- `node_modules` is large mainly because of dead deps (Monaco, Fabric, Electron, Express, Tailwind, R3F postprocessing…). Removing them should shrink installs noticeably.

---

## 3. Phased execution plan

### Phase 0 — Baseline & guardrails (30 min, low risk)
- [ ] Create branch `refactor/cleanup-2026-12`; tag/note base commit `7eb9db7`.
- [ ] Run `npm run typecheck && npm run portal:build && npm run portal:test`; fix anything already red before touching code.
- [ ] Capture the shipped file manifest: `find dist -type f | sed 's#^dist/##' | sort > /tmp/dist-before.txt`.
- [ ] Smoke-check these routes on `npm run portal:dev` (or `npm run portal:preview`):
  `/`, `/?dev=1`, `/about/`, `/about/between-the-glow/`, `/about/meaningful-object/`, `/forum/`, `/gallery/`, `/assets/`, `/assets/errl-head-coin-v4/`, `/assets/errl-face-popout/`, `/assets/walking-errl/`, `/assets/errl-shatter-loader/`, `/design/`, `/studio/`, `/studio/limewire-simulator/`, `/studio/bubble-blitz/`, `/studio/pin-widget/ErrlPin.Widget/designer`, `/errl-designer/`, `/fx/hue-examples.html`.

### Forum integration contract (cross-repo audit 2026-12-23)

The standalone Forum (`../errl-portal-forum-docs`, deployed at `forum.errl.wtf`) has live runtime contracts with the Portal. The cleanup must not break:

- **Portal routes hardcoded by the Forum** (`SiteHeader.js`, `HomeWelcomeHero.js`, `AccountSettings.js`): `/`, `/about/`, `/gallery/`, `/studio/`, `/studio/bubble-blitz/`, `/studio/limewire-simulator/`, `/assets/`, `/errl-designer/`, `/fx/hue-examples.html`. Keep these Vite inputs/copy paths live; `/fx/hue-examples.html` also needs `src/shared/styles/*`, `src/shared/scripts/*` (`portal-nav-visibility.mjs`, `errl-session.mjs`), and `src/shared/assets/portal/L4_Central/errl-face-2.svg`.
- **Portal → Forum API bridge** in `src/shared/scripts/errl-session.mjs` (kept): `/api/auth/me`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/ui-prefs`, `/api/auth/google`, `/api/public/pulse`, `/api/account/portal-state`, `/api/portal/presets`, `/api/notifications*`, `/api/account/avatar`, `/api/telemetry/click`. Keep `errl-session.mjs` exports, `window.errlSession`, `errl-design-sync.mjs` + `window.ErrlDesignSync`, `errl-mood-themes.mjs`, and all `portal-*.mjs` scripts intact during cleanup.
- **Cross-origin storage/cookie contracts**: `errl_fx_v1` cookie is written by `portal-app.js` (`syncCompactFxCookie`), `hue-controller.ts`, and `hue-examples.html`, and parsed by the Forum's `PortalBackdrop.js`. Preserve its key schema (`h,s,b,he,vg,st,rb,rbm,rbs,rbd,rba,rbw,rbat,rbrip,rbh,pr`), name, and `Domain=.errl.wtf` on production. `errl_ui_prefs_v1` syncs via `/api/auth/ui-prefs`; `errl_vid` is the shared telemetry cookie; `errl_forum_origin` is the local override. Phase 5b must keep `syncCompactFxCookie` behavior when splitting `portal-app.js`.
- **Dev/test origin**: Forum CORS (`src/lib/cors.js`) and safe-next allowlist (`ClaimUsernameForm.js`) allow `http://127.0.0.1:5174` / `localhost:5174` (plus `:3000`), matching Portal's Playwright config. Don't change the Portal dev/Playwright port without coordinating an update to those Forum files.
- **Existing regression coverage**: `tests/site-health.spec.ts` includes mocked Forum bridge tests (Browse Account Hub identity/color sync, Phone profile strip + `/api/account/portal-state` backup/restore). Keep them passing. Baseline currently fails the `/forum/` "Live Community" text assertion (stale; page says "The Errl Forum is live at forum.errl.wtf") and the Browse drawer color-mode click; fix these in Phase 0. Phase 2's chatbot removal also requires deleting `/chat/` from `DESKTOP_ROUTES` and `MOBILE_ROUTES` in `tests/site-health.spec.ts`. Add `/studio/bubble-blitz/` (Forum-linked) to the automated route smoke list.

### Phase 1 — Tracked junk, duplicates, empty dirs (~45 min, low risk)
- [ ] `git rm .dev-server.pid .npm-logs/2026-01-14T06_27_38_762Z-eresolve-report.txt`
- [ ] `git rm -r dist-mini`
- [ ] Remove empty dirs: `src/portal`, `src/studio`, `src/assets`, `tools/gallery` (only `.DS_Store`/empty).
- [ ] `git rm src/shared/vendor/pixi.min.js` (after confirming `public/vendor/pixi.min.js` exists and `/vendor/pixi.min.js` loads).
- [ ] Verify duplicate `errl-defaults.json`: with dev server running, `curl -s http://127.0.0.1:5174/apps/landing/config/errl-defaults.json | head`; confirm it matches `src/apps/landing/config/errl-defaults.json`; then `git rm public/apps/landing/config/errl-defaults.json` and re-check after `portal:build` (`dist/apps/landing/config/errl-defaults.json` still exists).
- [ ] Update `.gitignore` (`.local/`, `dist-mini/`, `05-Logs/` if decided, `.dev-server.pid`); no need to re-add what's deleted.
- [ ] Verify: `git status`, `npm run portal:build`, `find dist -type f ...` diff vs baseline (only expected removals/additions), quick smoke `/?dev=1`, `/?dev=1` phone settings reset still loads defaults.

### Phase 2 — Remove dead apps, dead shared code, dead deps (~2–3 h, medium risk)
**2a. Remove retired apps & dead trees**
- [ ] `git rm -r src/apps/designer src/apps/studio src/apps/chatbot src/components`
- [ ] `tests/site-health.spec.ts`: remove `/chat/` from `DESKTOP_ROUTES` and `MOBILE_ROUTES` (chatbot removal makes those 404); keep the mocked Forum bridge tests intact; add Forum-linked `/studio/bubble-blitz/` to the route check.
- [ ] `git rm vite.designer.config.ts vite.studio.config.ts`
- [ ] `git rm -r src/shared/components` (ui, projects, component-library, svg — all dead after studio/cleanup; verify no live import remains)
- [ ] `git rm src/shared/utils/{assetStore.js,bus.js,cloudAdapter.js,cookies.ts,historyManager.ts,paper.ts,settings.ts,urlResolver.ts,zipBundler.js} src/shared/hooks/index.ts src/shared/examples/cookie-usage.ts`
- [ ] `git rm -r src/shared/tools src/shared/data src/shared/partials src/shared/parser`
- [ ] `git rm src/types/errl-design-system.d.ts src/apps/landing/fx/dev-system.js src/apps/landing/fx/parameter-controls.js`
- [ ] `git rm src/shared/styles/tailwind.css tailwind.config.ts postcss.config.js`

**2b. Dead tools & scripts**
- [ ] `git rm tools/portal/{extract-framer-browser.mjs,generate-component-rips-manifest.mjs,generate-component-thumbnails.mjs,update-component-inventory.mjs,doctor-studio.mjs,doctor-deps.sh,doctor-structure.sh,start-studio.sh,stop-studio.sh,logs-studio.sh}`
- [ ] `package.json`: delete `main`, and remove scripts:
  `designer:build`, `studio:dev`, `studio:stop`, `studio:logs`, `studio:build`, `studio:preview`, `portal:preview`, `portal:preview:dev`, `agent:browser`, `catalog:component-rips`, `thumbnails:generate`, `thumbnails:force`, `inventory:scan`, `extract:framer`, `portal:doctor:deps`, `portal:doctor:studio`, `portal:doctor:structure`.
- [ ] Fix live scripts: `portal:test` — add `tests/portal-upgrades.spec.ts` or deliberately drop it; keep `portal:doctor:build`, `doctor:env`, `doctor:safe-mode`, `safety-check`, `visual-test`, `checkpoint`, `rollback`, `backup`, `deploy`.
- [ ] `vite.config.ts`: remove aliases `@studio`, `@legacy`, `@designer`; remove the `/designer(.html)` → `apps/designer` dev rewrite block; remove the `/chat` dev rewrite and the `'chat': resolve(..., 'src/apps/chatbot/index.html')` build input; remove the `/api/component-library` proxy after confirming nothing live calls it (the static Studio hub does not). Keep `/errl-designer/` rewrites and `/studio/svg-colorer` redirects.
- [ ] `tsconfig.json`: remove stale `paths` entries (`@studio/*`, `@legacy/*`, `@errl-design-system*`), remove `../all-components` mention; decide on `src/apps/landing/fx` exclude (leave for later).

**2c. Dependencies**
- [ ] `npm uninstall` (from `dependencies`): `@monaco-editor/react monaco-editor fabric flubber framer-motion lucide-react react-router-dom react-markdown zod @react-three/postprocessing paper express cors multer mime-types electron tailwindcss autoprefixer postcss playwright`
- [ ] `npm uninstall -D` (dev): `@types/express @types/paper tsx baseline-browser-mapping`
- [ ] Verify no remaining import needs them: `grep -rn` each (excluding node_modules/.git), then `npm run typecheck`, `npm run portal:build`, `npm run portal:test`.
- [ ] Compare `dist/` manifest to Phase 0 baseline: shipped HTML/JS/CSS should be the same set minus dead entries; diff large/unexpected changes (e.g. code-split vendor chunks may change hash).
- [ ] Commit. *If anything breaks, restore only the culprit from git and keep the rest deleted.*

### Phase 3 — Untrack archive, logs, and old notes locally (~30 min, low risk)
Goal: keep every file on disk, remove it from git tracking so HEAD is the real product.
- [ ] First, one-time safety copy of the keeping-local folders to a sibling directory (e.g. `cp -R archive 05-Logs docs/archive docs/internal ../errl-portal-local-archive/`) — once ignored, `git clean -fdx` would delete them.
- [ ] Untrack without deleting files: `git rm -r --cached archive 05-Logs docs/archive docs/internal docs/environment-variables.example`
- [ ] Add ignore entries so they stay local-only: `archive/`, `05-Logs/`, `docs/archive/`, `docs/internal/`, `docs/environment-variables.example` in `.gitignore` (individual `archive/cleanup-*` entries already exist; the whole `archive/` entry covers them).
- [ ] Confirm files still on disk: `ls archive | head`, `ls 05-Logs`, `ls docs/archive | head`, `ls docs/internal`.
- [ ] Tracked docs must no longer link into the local-only trees (handled in Phase 4 rewrites).
- [ ] Verify build/tests unaffected, commit only the index/.gitignore changes.

### Phase 4 — Documentation rewrite & consolidation (~1–2 h)
- [ ] Rewrite `docs/PROJECT_STATUS.md`: add the **Dec 22** entry; refresh "Live routes" (drop `/chat`; note removed apps); rewrite "Known gaps" (remove designer-only Paper.js/shortcuts items and retired Metaball chunk; keep only real current gaps — e.g. landing monolith, test coverage, no unit runner); update "Frozen/legacy" to say `src/apps/{designer,studio,chatbot}` were removed to git history; fix "Repo layout".
- [ ] Rewrite `docs/architecture.md` to match reality: Vite multi-page build from `src/`, landing DOM/JS + React scene islands, static pages, shared scripts/styles, Cloudflare Pages, no Monaco/Fabric/Tailwind/React Studio.
- [ ] Delete (tracked stale docs): `docs/index.md`, `docs/project-structure.md`, `docs/upgrade-merge-handoff.md`, `docs/test-fixes-plan-2026-01-15.md`, `docs/active/README.md`, `docs/deployment/URL_SIMPLIFICATION_*.md`; optionally `docs/reference/README.md` if unused. (`docs/internal/**` stays on disk as local untracked notes from Phase 3 — do not link to it from tracked docs.)
- [ ] Move: `docs/border-fx-experiments.md` → `docs/reference/border-fx-experiments.md`; `docs/effects-master-reference.md` → `docs/reference/`; `docs/gallery-immersive-architecture.md` → `docs/reference/`.
- [ ] Rewrite `docs/reference/runtime-global-api.md` against actual `boot-shell.js` / nav code (no "metaball default").
- [ ] Rewrite `docs/reference/static-experiments.md` (only pages that are actually built), or fold its content into `PROJECT_STATUS.md` and delete it.
- [ ] Update `docs/reference/errl-phone-capabilities.md`: fix broken link, add pointer to Dec 20–22 Border FX / switcher / stretch work; keep `docs/border-fx-experiments.md` info in sync.
- [ ] Review `portal-seamless-ux.md` + `portal-nav-and-design-visibility.md` for drift; merge if overlapping.
- [ ] Update `README.md` + `PURPOSE.md` (remove dead tech mentions, fix structure tree, add `PORTAL_STATUS` link, accurate scripts).
- [ ] Create root `AGENTS.md` (optional but recommended): start here → `docs/PROJECT_STATUS.md`; commands; "don't resurrect archive"; edit surface warnings (`portal-app.js` monolith); tests.
- [ ] Fix all doc links: run the link-check script (see §5) and ensure 0 broken.
- [ ] Commit.

### Phase 5 — Structural refactor of the landing core (multi-session, higher risk)
Do this **after** cleanup is merged so diffs stay readable. Characterize before you move.

**5a. Behavior tests first**
- [ ] Add Playwright coverage for the phone behaviors that keep changing:
  unlock gesture + `?dev=1`; phone drag by `#phone-vibe-bar`; stretch resize via `#phoneResizeHandle` (bounds + persistence key `errl_phone_custom_rect_v1`); per-tab Reset buttons restore defaults (all tabs); Play/Advanced expansion; saved scene presets (save/load); Border FX controls (at least mount/unmount + mode switch, remember reduced-motion guardrail).
- [ ] Keep Forum-bridge regression coverage green while moving code: mocked `/api/auth/me` + `/api/public/pulse` identity/activity, `/api/account/portal-state` cloud backup/restore, `errl_fx_v1` compact cookie schema (`h,s,b,he,vg,st,rb,rbm,rbs,rbd,rba,rbw,rbat,rbrip,rbh,pr` with `Domain=.errl.wtf`), Errl/Forum avatar face sync, and Portal preset API contract (`/api/portal/presets`).
- [ ] Decide test runner for pure logic (recommended: add `vitest` devDependency) to unit-test slider bounds/defaults/preset serialization once extracted.
- [ ] Add a `npm run verify` = `typecheck && portal:build && portal:test`.

**5b. `portal-app.js` split (5,981 lines)**
- [ ] Extract in this order, one commit each, keeping `portal-app.js` as the thin entry that wires them:
  1. `phone/state` (localStorage keys, defaults, merging) 
  2. `phone/history` (undo/redo)
  3. `phone/layout` (drag, resize, dock, persistence)
  4. `phone/tabs` (Play/Advanced switcher, dock indicator, hover-glide)
  5. `phone/controls` (slider registry, bounds, labels, per-tab resets)
  6. `phone/presets` (saved scene presets)
  7. `bubbles` / nav/orbit code where separable
- [ ] Put modules under `src/apps/landing/scripts/phone/` (or `src/apps/landing/phone/`) with normal ES imports; avoid globals where possible; expose only the existing `window.*` API used by tests/other scripts. Do **not** change the Forum-facing shared contracts: `syncCompactFxCookie` (name/keys/`.errl.wtf` domain), `errl-session.mjs` API calls/exports, `window.errlSession`, or cloud sync/avatar/notification flows.
- [ ] Run targeted Playwright tests + full `portal:test` after each extraction.

**5c. `src/index.html` split (2,344 lines / 171 KB)**
- [ ] Move the two inline `<style>` blocks and the ~190-line inline bootstrap script (lines ~964–1154) + bottom inline script into dedicated files under `src/apps/landing/styles/` and `src/apps/landing/scripts/`; keep only module `<script>` tags in HTML.
- [ ] Consider extracting the Errl Phone markup into a build-time HTML partial (small Vite plugin `transformIndexHtml` or `virtual` import) if churn continues; otherwise leave HTML flat but no inline JS/CSS.
- [ ] Drop stale commented-out script tag (`rise-bubbles.js`, line 1164) and audit unneeded `window` fallbacks.

**5d. `vite.config.ts` plugin cleanup**
- [ ] Move the inline plugins to `vite/plugins/*.ts` (pure move, no behavior change) and verify `dist` manifest identical (modulo hashes).
- [ ] Then look for collapse opportunities (e.g. combine copy steps), but only after the move commit.

**5e. Defaults duplication**
- [ ] Make `src/apps/landing/config/errl-defaults.json` the single source; keep or remove the inline `BUILTIN_REPO_DEFAULTS` fallback based on whether the fetch can fail in practice; test via dev + built preview.

### Phase 6 — Guardrails so it doesn't rot again (~1 h)
- [ ] CI (`.github/workflows/deploy-cloudflare.yml`): keep typecheck + build; add a PR-only job running `npm run portal:test` with Playwright browser cache, or at least document the local gate.
- [ ] Add a lightweight docs link checker script (`tools/portal/check-doc-links.mjs` or keep the §5 script), wire to `npm run verify` or CI.
- [ ] Add a tiny audit script to catch (a) HTML inputs in `vite.config.ts` that don't exist, (b) `package.json` scripts pointing at missing files, (c) docs links. Good candidate for `portal:doctor:docs`.
- [ ] Convention in `AGENTS.md`/`PROJECT_STATUS.md`: archive old docs by deleting them (git history is the archive) and record in the status doc; put session notes in one rolling doc or external notes, not `05-Logs/` in git.
- [ ] Optional: add `npm audit`? no; `npm dedupe`/lock refresh after uninstall; update Node engine note if needed.
- [ ] Optional follow-up: gallery asset size strategy (external storage / LFS) if repo weight matters.

---

## 4. What must NOT be deleted (traps)

- `src/apps/static/pages/errl-designer/` → **live** `/errl-designer/` (not the same as `src/apps/designer/`).
- `vite.config.ts` `copyIframeHtmlFilesPlugin` copies `errl-designer/errl-designer.html` — keep it.
- `src/apps/static/pages/assets/errl-components/**` + `forum-elements/**` → copied into `dist/assets/` by `copyElementVaultContentPlugin` (Element Vault); keep and ensure the plugin stays.
- `src/apps/static/pages/gallery/main.tsx` + `src/apps/gallery/**` → live gallery app; use `src/shared/assets/legacy/gallery` intact (all 315 files referenced).
- `public/vendor/pixi.min.js` → loaded as `/vendor/pixi.min.js`; `public/legacy/portal-legacy-bootstrap.js` → Safari `<script nomodule>`; `public/phone-previews/*.jpg` → Phone tab previews; `public/favicon/*`, `public/_headers`, `public/_redirects`, `public/.well-known/security.txt`.
- `src/shared/scripts/*` — all referenced by landing/static/shared code; keep.
- `src/shared/content/portal-changelog.mjs`, `src/shared/devpanel/*` (lazy import), `src/shared/types/global.d.ts` (ambient `PIXI`/`Window` types used while `fx/**` is excluded from tsc — re-check after tsconfig edits).
- `src/apps/landing/scripts/phone-border-fx.mjs` + `scene-presets.ts` + `scene-phone-controls.ts` + `dev-phone-unlock.js` — recent features; keep.
- `src/apps/static/pages/studio/**` — **live Studio hub** (`index.html`) + `limewire-simulator/`, `bubble-blitz/`, `pin-widget/ErrlPin.Widget/designer.html`. Removing `src/apps/studio/` does not touch these; keep them wired in `vite.config.ts` inputs.
- `src/apps/chatbot/**` — removed per decision (nothing else references `/chat`).
- `docs/border-fx-experiments.md`, `cinematic-scene-master-plan.md`, `reference/errl-phone-capabilities.md`, `reference/portal-seamless-ux.md`, `deployment/cloudflare-setup.md` — keep (update).
- `tools/portal/{deploy-pages.sh,backup-dist.sh,doctor-build.sh,doctor-env.sh,doctor-safe-mode.sh,safety-check.sh,visual-test.sh,checkpoint.sh,rollback.sh}` — operational scripts; keep.

---

## 5. Verification protocol (after every phase)

1. `npm run typecheck` — must pass.
2. `npm run portal:build` — must pass; capture `find dist -type f | sed 's#^dist/##' | sort > /tmp/dist-after.txt` and `diff /tmp/dist-before.txt /tmp/dist-after.txt`. Expected changes only (deleted dead files / changed hashes). Investigate **every** missing live entry (compare against the route list in Phase 0).
3. `npm run portal:test` — 4 current specs pass (plus added specs later).
4. Manual route smoke on built output (`npm run portal:preview`) for the Phase 0 list; check console errors on `/` and `/errl-designer/`, phone unlock, gallery loads manifest, `/assets/` items load, `/studio/` links to archived routes still redirect via `_redirects`.
5. Fast doc link audit (read-only):
   ```bash
   node -e "const fs=require('fs'),path=require('path'),cp=require('child_process');const files=cp.execSync('git ls-files \"*.md\"',{encoding:'utf8'}).trim().split('\n');let bad=0;for(const f of files){const t=fs.readFileSync(f,'utf8');for(const m of t.matchAll(/\]\(([^)#\s]+\.md)(#[^)]*)?\)/g)){const u=m[1];if(/^https?:/.test(u))continue;if(!fs.existsSync(path.resolve(path.dirname(f),u))){console.log(f,'->',u);bad++;}}}console.log('broken:',bad)"
   ```
6. Commit per phase with a message like `chore(cleanup): phase 1 — tracked junk & duplicates`.

---

## 6. Decisions

**Locked (2026-12-23):**
- `archive/`, `05-Logs/`, `docs/archive/`, `docs/internal/` — keep on disk, untrack via `git rm --cached` + `.gitignore` (no deletion).
- Remove `src/apps/designer/`, `src/apps/studio/`, `src/apps/chatbot/` from the repo; keep the static Studio hub pages.
- Tidy docs as planned; `docs/internal/` just becomes local archive notes.

**Still worth deciding during execution:**
1. Add a root `AGENTS.md`? (Recommended if agents/Cursor keep working in the repo.)
2. Gallery assets (208 MB) — leave in git for now, or start a separate externalization effort? (Recommend leaving it alone in this cleanup.)
3. Phase 5 landing refactor — separate branch after Phases 1–4 merge? (Recommended.)

**Resolved: staying in this chat** — no need to start a new one; this plan file is the durable handoff if a new chat is ever needed (point it at `docs/REFACTOR_CLEANUP_PLAN.md`).

---

## 7. Appendix — per-area disposition summary

| Item | Action | Phase |
|------|--------|-------|
| `.dev-server.pid`, `.npm-logs/*`, `dist-mini/`, empty dirs | `git rm` | 1 |
| `src/shared/vendor/pixi.min.js`, `public/apps/landing/config/errl-defaults.json` | dedupe (`git rm` duplicates) | 1 |
| `src/apps/designer`, `src/apps/studio`, `src/apps/chatbot`, `src/components` | remove from HEAD | 2 |
| `src/shared/{components,utils,hooks,examples,tools,data,partials,parser}`, `src/types/errl-design-system.d.ts`, dead fx files, `tailwind.css` | remove from HEAD | 2 |
| `vite.studio.config.ts`, `vite.designer.config.ts`, `tailwind.config.ts`, `postcss.config.js` | delete | 2 |
| dead tools (4 generators, doctor-studio/deps/structure, studio wrappers, `tools/gallery`) | delete | 2 |
| dead scripts + `main` in `package.json`; stale aliases/rewrites + `/chat` input in `vite.config.ts`; tsconfig paths | edit | 2 |
| dead deps (list §2.4, incl. `react-markdown`) | `npm uninstall`, lockfile update | 2 |
| `archive/`, `05-Logs/`, `docs/archive/`, `docs/internal/`, `docs/environment-variables.example` | `git rm --cached` + `.gitignore`; files stay on disk | 3 |
| `docs/` stale tracked files (§2.8) | delete/rewrite | 4 |
| `docs/` reference docs | move under `docs/reference/` | 4 |
| `PROJECT_STATUS.md`, `README.md`, `PURPOSE.md`, new `AGENTS.md` | rewrite | 4 |
| `portal-app.js`, `src/index.html`, `vite.config.ts` plugins, defaults | split/extract + tests | 5 |
| CI tests, link checker, conventions | add | 6 |
