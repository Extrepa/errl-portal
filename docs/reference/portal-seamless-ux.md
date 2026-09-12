# Portal seamless UX (July 2026)

**Status:** Shipped  
**Session log:** `05-Logs/Daily/2026-07-02-cursor-notes.md`

This document describes the landing and subpage UX fixes for returning users, first-visit Enter flow, mobile phone unlock, nav click targets, and header spacing.

---

## Summary of changes

| Area | Problem | Fix |
|------|---------|-----|
| Returning users | Stale `navRenderMode: dom` in localStorage showed legacy orbit bubbles | `PORTAL_LAYOUT_VERSION = 2` migration forces metaball; `?dom=1` dev escape hatch only |
| First visit Enter | Bubbles snapped from center after Enter | Background **scene prewarm** during arrival; Enter disabled until ready |
| skipIntro refresh | Same post-enter jank | `errl-scene-booting` blocks interaction until prewarm |
| Mobile Errl unlock | 2s long-press triggered iOS save-image callout | **Double-tap** on touch; **800ms hold** on mouse |
| Metaball clicks | Small / overlapping hit targets | 44px touch padding, orbit snap before `--ready`, coarse separation bump |
| Subpage header | Cramped Forum/About/Gallery/Studio pills | Larger header tokens; F/A/G/S abbreviations ≤480px |
| Deploy cache | Stale `index.html` after deploy | `public/_headers` — no-cache for `/` and `/index.html` |

---

## Layout migration

- **Constant:** `src/apps/landing/scene/portalVersion.ts` → `PORTAL_LAYOUT_VERSION = 2` (sync comment in `boot-shell.js`)
- **When:** On load, if `errl_portal_settings_v1.version < 2`, rewrite `bundle.scene.navRenderMode` to `metaball` and bump version
- **Debug:** `?debug=migrate` logs migration to console
- **Product default:** Metaball only; Scene tab DOM toggle hidden; all presets use metaball nav

---

## Scene prewarm

- **Module:** `src/apps/landing/scene/prewarm/scenePrewarm.ts`
- **Event:** `errl:scene-prewarm-ready` on `window`; body class `errl-scene-prewarm-ready`
- **Readiness:** `#errl` measured, `errl-layout-ready`, 4 `.errl-metaball-link--ready` snapped off-center, Meltdown MF font loaded
- **Timeout:** 8s fallback (dev warns)
- **Arrival:** Hidden `MainPhase` during `arrival` phase; Enter shows “Loading scene…” until ready
- **Nav snap signal:** `errl:nav-orbit-snapped` from `MetaballNavLinks.tsx`

---

## Phone unlock gestures

- **File:** `src/apps/landing/scripts/dev-phone-unlock.js`
- **Config:** `src/apps/landing/config/scene-defaults.json` → `devPhoneUnlock` (`longPressMs: 800`, `doubleTapMs: 350`, `moveCancelPx: 12`)
- **Touch/pen:** Double-tap Errl bounding box within 350ms
- **Mouse:** Long-press 800ms (move >12px cancels)
- **Hardening:** `contextmenu` and `selectstart` prevented on Errl during main scene

---

## Portal header (subpages)

- **CSS:** `src/shared/styles/errlPortalHeader.css` — taller bar, flex nav, coarse 44px targets
- **Partial:** `src/shared/partials/portal-nav-four.html`
- **React:** `src/apps/studio/src/app/components/PortalHeader.tsx`
- **Static pages:** About, Gallery, Studio, Design use abbreviated label markup

---

## Deploy checklist (errl.wtf)

```bash
npm run typecheck
npm run portal:test      # Playwright: prewarm, unlock, gallery
npm run portal:build
npm run portal:deploy    # wrangler → Cloudflare Pages project errl-portal
```

After deploy:

1. Hard refresh once if you still see old layout (migration runs client-side; `_headers` reduces HTML staleness going forward)
2. Verify `/` — Enter gated until load completes
3. Verify `/gallery/` — header nav readable on mobile width
4. Verify double-tap Errl on phone (or DevTools touch emulation)

**Domain:** Production at [https://errl.wtf/](https://errl.wtf/) via Cloudflare Pages (`tools/portal/deploy-pages.sh`). See [deployment/cloudflare-setup.md](../deployment/cloudflare-setup.md).

---

## Tests

| Spec | Covers |
|------|--------|
| `tests/scene-prewarm.spec.ts` | Enter gate, layout migration |
| `tests/errl-phone-unlock.spec.ts` | Desktop long-press unlock |
| `tests/gallery-floating-hall.spec.ts` | Gallery + header shell |

Run: `npm run portal:test`
