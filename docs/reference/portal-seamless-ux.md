# Portal seamless UX

**Last updated:** 2026-12-25 (originally July 2026)
**Status:** Shipped

This document tracks the landing/subpage UX behaviors that should remain true: returning-user settings migration, first-visit arrival, mobile Phone unlock, nav click targets, subpage headers, and deploy caching.

---

## Behaviors

| Area | Behavior | Where |
|------|----------|-------|
| Returning users | Stored settings from older layouts (including legacy `metaball` values) are migrated to `PORTAL_LAYOUT_VERSION = 3` → classic DOM nav + Atmospheric preset | `src/apps/landing/scene/portalVersion.ts`, `boot-shell.js`, `portal-app.js` |
| Default landing | Loads directly into the main scene (no ENTER gate); optional Arrival overlay via `?intro=1` | `src/apps/landing/scene/App.tsx` |
| Scene prewarm | DOM nav marks ready immediately (`errl-scene-prewarm-ready`, `errl:scene-prewarm-ready`); no hidden shader prewarm | `src/apps/landing/scene/prewarm/scenePrewarm.ts` |
| Mobile Errl unlock | Double-tap on touch; 800ms long-press on mouse; move >12px cancels; `?dev=1` bypasses | `src/apps/landing/scripts/dev-phone-unlock.js` |
| Nav clicks | Orbiting DOM bubbles stay separated and clickable on mobile (elastic separation + phone-panel avoidance); upper/lower halves both hit-testable | `portal-app.js` |
| Subpage header | Shared compact header (`← [Errl Face] Portal` + `☰ Browse` + Account) with larger touch targets / abbreviated labels on narrow screens | `src/shared/styles/header/*` (imported by `errlPortalHeader.css`), `src/shared/scripts/portal-browse-drawer.mjs` |
| Design nav visibility | Design entry hidden by default; toggle stored in `localStorage` `errl_portal_show_design_nav` | `src/shared/scripts/portal-nav-visibility.mjs`, `portal-app.js` |
| Deploy cache | `Cache-Control: no-cache, must-revalidate` for `/` and `/index.html` | `public/_headers` |

---

## Deploy checklist (errl.wtf)

```bash
npm run typecheck
npm run portal:test      # Playwright (starts local dev server on 127.0.0.1:5174)
npm run portal:build
npm run portal:deploy    # wrangler → Cloudflare Pages project errl-portal
```

After deploy:

1. Hard refresh once if old HTML is cached (`_headers` prevents future staleness).
2. Verify `/` — main scene loads directly, DOM nav bubbles visible, Phone hidden until unlock.
3. Verify `/?dev=1` — Phone unlocked.
4. Verify `/gallery/` — grid loads, mobile header readable, lightbox opens.
5. Verify double-tap Errl on a touch device (or DevTools touch emulation).

**Domain:** Production at [https://errl.wtf/](https://errl.wtf/) via Cloudflare Pages (`tools/portal/deploy-pages.sh`). See [deployment/cloudflare-setup.md](../deployment/cloudflare-setup.md).

---

## Tests

| Spec | Covers |
|------|--------|
| `tests/scene-prewarm.spec.ts` | Default direct landing, stale metaball coercion, opt-in `?intro=1`, Scene tab presets |
| `tests/errl-phone-unlock.spec.ts` | Desktop long-press unlock |
| `tests/gallery-floating-hall.spec.ts` | Gallery views, density, lightbox |
| `tests/portal-upgrades.spec.ts` | Comfort popover, Atmospheric default, RB modes, Errl Designer sync |
| `tests/site-health.spec.ts` | Route health, Browse drawer, Gallery search, Studio, Vault, Phone controls, Account Hub |
| `tests/designer-mobile-layout.spec.ts` | Designer stage-left/controls-right layout at every width, pin-widget Split and region sheet |
| `tests/errl-designer-features.spec.ts` | Designer selection overlay, duplication/Pieces tracker, flips/transforms, and Save/Library modals |

Run: `npm run portal:test`
