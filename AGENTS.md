# AGENTS.md — working in errl-portal

Start here for any agent or contributor session. For cross-site work with `forum.errl.wtf`, also read `../AGENTS.md` and `../errl-portal-forum-docs/AGENTS.md`.

## Read first

0. [docs/PORTAL_MAP.md](docs/PORTAL_MAP.md) — **start here when adjusting any visual part of the portal** (`data-ui-part` anchors, exact HTML/CSS/JS files, `?inspect=1` live overlay)
0b. [docs/AI_EDITING_PLAYBOOK.md](docs/AI_EDITING_PLAYBOOK.md) — copy-paste prompt starters, `?inspect=1` workflow, and Portal ↔ Forum contract checklist
1. [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) — live routes, recent work, known gaps, doc map
2. [docs/architecture.md](docs/architecture.md) — build entries, landing runtime, plugins, tests
3. [docs/reference/runtime-global-api.md](docs/reference/runtime-global-api.md) — `window.*` globals, events, storage keys

## Commands

```bash
npm install
npm run portal:dev      # Vite dev server on http://127.0.0.1:5174
npm run typecheck       # tsc --noEmit
npm run portal:test     # Playwright (7 specs; starts its own dev server)
npm run portal:build    # build → dist/
npm run portal:deploy   # build + wrangler deploy to errl.wtf
```

## Rules of the road

- **Do not delete or commit local-only folders:** `archive/`, `05-Logs/`, `docs/archive/`, `docs/internal/`, `docs/environment-variables.example` are intentionally kept on disk and gitignored. They are the only local copy of pre-cleanup history; don't run `git clean -fdx` casually.
- **Git history is the archive.** When retiring a tracked doc/page, move it to the local archive folder if wanted locally, then remove it from git — don't keep stale duplicates in tracked docs.
- **Removed apps stay removed:** legacy React Studio (`src/apps/studio`), frozen Designer (`src/apps/designer`), and `/chat` chatbot are retired. Do not confuse them with the live static pages under `src/apps/static/pages/` (especially `errl-designer/` and `studio/`).
- **Keep the static Studio hub** (`src/apps/static/pages/studio/**`) intact.
- **Metaball is retired.** DOM nav is the only nav mode (`PORTAL_LAYOUT_VERSION = 3`); keep scene/migration code DOM-only.
- **Don't touch gallery assets** in `src/shared/assets/legacy/gallery/` without checking `src/apps/static/pages/gallery/manifest.json` — all are referenced.
- **Update docs when behavior changes**, especially `docs/PORTAL_MAP.md`, `docs/PROJECT_STATUS.md`, and `docs/reference/runtime-global-api.md`. Keep new modules focused (~200–500 lines) and add `data-ui-part="..."` anchors to new major UI regions.

## Edit surface warnings

- `src/apps/landing/scripts/portal-app.js` (~1.3k lines) is the thin landing orchestrator; Phone modules live under `src/apps/landing/scripts/phone/` (`state-bundle`, `history`, `phone-ui`, `presets`, `debug-harness`, `tab-resets`) and landing modules under `src/apps/landing/scripts/landing/` (`nav-orbit`, `nav-audio`, `nav-skins`, `classic-goo`, `rising-bubbles-controls`, `zen-mode`, `comfort-a11y`). Run `npm run portal:test` after changes.
- `src/index.html` (~1k lines) is now pure landing/Phone markup (inline scripts extracted to `src/apps/landing/scripts/landing/`). Keep script ids/hooks stable for Playwright.
- `vite.config.ts` holds the build inputs and imports the modular build plugins from `vite/plugins/` (`copy-assets.ts`, `legacy-gallery-assets.ts`, `portal-pages-rewrite.ts`, `reorganize-build-output.ts`, `replace-base-url.ts`); keep `copyIframeHtmlFilesPlugin` and Element Vault copy behavior.
- `public/_redirects` and `public/_headers` are deployed as-is.

## Testing notes

- `npm run portal:test` runs `tests/scene-prewarm.spec.ts`, `errl-phone-unlock.spec.ts`, `gallery-floating-hall.spec.ts`, `portal-upgrades.spec.ts`, `site-health.spec.ts`, `designer-mobile-layout.spec.ts`, and `errl-designer-features.spec.ts` (7 specs; forum-sync surfaces need `?pulse=1` off `errl.wtf` hosts).
- `npm run docs:check-links` verifies tracked markdown links; both are enforced by `.github/workflows/ci.yml`.
- `vite.config.ts` is now just config; build plugins live in `vite/plugins/`.
- After removing/moving build inputs or assets, build and diff the `dist/` file list.

## Remaining cleanup work

Phase 5 is largely done: Vite plugins are extracted to `vite/plugins/`, `src/index.html` and CSS monoliths are split, `errl-designer` is split, and `portal-app.js` is down to ~1.3k lines. Phase 6 is done (`.github/workflows/ci.yml` + `docs:check-links`). Only optional remaining extraction of the last ~1.3k lines of `portal-app.js` and adding a unit-test runner remain open in [docs/REFACTOR_CLEANUP_PLAN.md](docs/REFACTOR_CLEANUP_PLAN.md).
