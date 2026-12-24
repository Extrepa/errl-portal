# AGENTS.md — working in errl-portal

Start here for any agent or contributor session.

## Read first

1. [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) — live routes, recent work, known gaps, doc map
2. [docs/architecture.md](docs/architecture.md) — build entries, landing runtime, plugins, tests
3. [docs/reference/runtime-global-api.md](docs/reference/runtime-global-api.md) — `window.*` globals, events, storage keys

## Commands

```bash
npm install
npm run portal:dev      # Vite dev server on http://127.0.0.1:5174
npm run typecheck       # tsc --noEmit
npm run portal:test     # Playwright (5 specs; starts its own dev server)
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
- **Update docs when behavior changes**, especially `docs/PROJECT_STATUS.md` and `docs/reference/runtime-global-api.md`.

## Edit surface warnings

- `src/apps/landing/scripts/portal-app.js` (~6k lines) owns Phone UI, sliders, history, presets, DOM bubbles — high blast radius. Prefer small targeted edits, and run `npm run portal:test` after.
- `src/index.html` (~2.3k lines) has inline scripts/styles plus the Phone markup. Keep script ids/hooks stable for Playwright.
- `vite.config.ts` holds the build inputs and 10 inline plugins; keep `copyIframeHtmlFilesPlugin` and Element Vault copy behavior.
- `public/_redirects` and `public/_headers` are deployed as-is.

## Testing notes

- `npm run portal:test` runs `tests/scene-prewarm.spec.ts`, `errl-phone-unlock.spec.ts`, `gallery-floating-hall.spec.ts`, `portal-upgrades.spec.ts`, `site-health.spec.ts`.
- Three assertions in `tests/site-health.spec.ts` are currently known-stale (Forum "Live Community" text, Studio `#studio-tools-heading`, Vault grid without sign-in gate) — see Known gaps in `docs/PROJECT_STATUS.md`.
- After removing/moving build inputs or assets, build and diff the `dist/` file list.

## Remaining cleanup work

Phase 5–6 of [docs/REFACTOR_CLEANUP_PLAN.md](docs/REFACTOR_CLEANUP_PLAN.md) are still open: splitting `portal-app.js` and `src/index.html`, extracting Vite plugins, consolidating defaults, CI test job, and doc-link checks. Do those on a separate branch after cleanup merges.
