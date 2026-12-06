# Cursor notes — 2026-12-03

## Classic DOM homepage revert, repo cleanup & GitHub CI fix

### Completed
- **Reverted homepage default to classic DOM bubbles (`PORTAL_LAYOUT_VERSION = 3`)**:
  - Updated `portalVersion.ts`, `boot-shell.js`, `sceneTypes.ts`, `sceneControls.ts`, `scene-defaults.json`, and `portal-app.js` so `/` boots directly into classic DOM orbiting bubbles + Rising Bubbles without the Arrival / ENTER gate.
  - Fixed `portal-app.js` resetting `bundle.version` back to `1` on slider updates/exports and rejecting `version > 1` on import.
  - Fixed `scenePrewarm.ts` / `App.tsx` so `errl-scene-booting` never blocks DOM mode pointer events.
- **Hidden newer Scene features behind the Errl Phone**:
  - Phone remains hidden until unlocked (double-tap Errl on touch / 800ms hold on desktop / `?dev=1`).
  - Re-exposed `DOM bubbles` / `Metaball SDF` toggle + added `Preview intro` (`?intro=1`) inside the Phone's **Scene** tab (`scene-phone-controls.ts`, `src/index.html`).
  - Updated `Portal` and `Atmospheric` presets back to `dom`, keeping `Metaball` preset on `metaball`.
- **Fixed broken assets & scripts**:
  - Pruned 30 deleted image entries from `src/apps/static/pages/gallery/manifest.json` (315 valid images remain, 0 missing in `dist/`).
  - Removed 8 missing `phone-tabs/*_300.png` CSS URLs from `src/apps/landing/styles/styles.css`.
  - Removed dead `gallery:sync` script from `package.json`.
- **GitHub & CI cleanup**:
  - Untracked `.npm-cache/` (706 cached files incl. 38.6 MB blob) from git while keeping it ignored.
  - Modernized `.github/workflows/deploy-cloudflare.yml` to run typecheck + build on PRs and deploy `main` via `cloudflare/wrangler-action@v3` (with >25 MiB safeguard).
  - Updated Playwright suite (`tests/scene-prewarm.spec.ts`, `tests/errl-phone-unlock.spec.ts`) and `docs/PROJECT_STATUS.md`.

### Follow-up (GitHub Secrets)
- Refresh `CLOUDFLARE_API_TOKEN` (Cloudflare Pages: Edit permission) and `CLOUDFLARE_ACCOUNT_ID` in GitHub Repo Settings → Secrets and variables → Actions so pushes to `main` auto-deploy to `errl.wtf`.
