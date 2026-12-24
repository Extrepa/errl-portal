# Portal navigation, Design visibility, shared header

**Last updated:** 2026-12-23 (originally 2026-04)
**Status:** Shipped

## Behavior

- **Default:** The **Design** entry is hidden (not removed from HTML) until enabled.
- **Storage:** `localStorage` key `errl_portal_show_design_nav` — set to `'true'` only when the user enables **Show Design in navigation** (Errl Phone → **Dev** → Portal (admin)).
- **Document flag:** `html[data-errl-hide-design-nav]` toggles CSS that hides `[data-errl-nav="design"]`. Small inline scripts in page `<head>` reduce first-paint flash.
- **Subpages:** `src/shared/scripts/portal-nav-visibility.mjs` syncs the same key and dispatches `errl-design-nav-visibility` for same-tab updates.

## Code map

| Area | File(s) |
|------|---------|
| Phone toggle, visible-bubble helper, skin/GL sync | `src/apps/landing/scripts/portal-app.js` |
| Shared nav visibility script | `src/shared/scripts/portal-nav-visibility.mjs` |
| WebGL orbs (visible only + rebuild) | `src/apps/landing/scripts/webgl.js` |
| Shared header styles | `src/shared/styles/errlPortalHeader.css` |
| Shared Browse drawer + Account controls | `src/shared/scripts/portal-browse-drawer.mjs`, `src/shared/scripts/errl-session.mjs` |
| Shared session / identity pill | `src/shared/scripts/portal-live-pulse.mjs`, `errl-session.mjs` |

## Tests

- `tests/site-health.spec.ts` — desktop/mobile route health, Browse drawer, Account Hub, Phone controls.
- `tests/portal-upgrades.spec.ts` — Comfort popover, default scene behavior, Errl Designer sync.

## Admin note

Controls are **client-only** (anyone can change `localStorage`). Server-side or signed flags are out of scope.

## Reference

- Forum visual reference: sibling `errl-portal-forum-docs` repo.
- Errl Phone layers and WebGL: [errl-phone-capabilities.md](./errl-phone-capabilities.md).
