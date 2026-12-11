# 2026-12-10 — Unified Portal + Forum Visitor Telemetry Integration

## Summary
Wired lightweight, cross-domain visitor and navigation tracking into `errl-portal` (`errl.wtf`) so visitor sessions seamlessly link with `forum.errl.wtf` and surface in the Forum's Admin **System Log → Recent Visitors** panel and admin notifications.

---

## Changes Made
* **`src/shared/scripts/errl-session.mjs`**:
  * Added `initPortalInteractionTracker()` (auto-initialized on boot whenever `shouldConnectForum()` is true, and exposed on `window.errlSession`).
  * Shares the same `.errl.wtf` cookie (`errl_vid`) and `localStorage` fallback (`errl_visitor_id`) as `forum.errl.wtf`'s `ClickTracker`.
  * Logs pageviews and passive `a[href]` navigation clicks (no capture-phase click interception, no `setInterval` polling).
  * Debounces and flushes batched events to `${getForumOrigin()}/api/telemetry/click` (`credentials: 'include'`, `keepalive: true`) after 2.5s or on `visibilitychange` (hidden) / `pagehide`.

---

## Companion Changes in `errl-portal-forum-docs`
* Enabled Cloudflare Smart Placement, added missing D1 indexes (`0081_performance_indexes_and_visitor_telemetry.sql`), batched heavy D1 queries (`HomePage`, `getStatsForUser`, `Lobby`, `Notifications`), and deduplicated session/layout queries.
* Upgraded `/api/telemetry/click` with CORS for `https://errl.wtf`, `db.batch()` inserts, `visitor_sessions` tracking, and one-time `new_visitor` admin notifications after 2+ interactions.
* Normalized hover outlines to match button colors, split the Forum header Library dropdown into two columns (`Forum` | `Errl Portal`), tightened mobile Feed sort buttons, and fixed `/feed` freeze issues (`prefetch={false}` + simplified tracking).

---

## Verification & Deployments
* **Commits on `main`:** `f304567` (initial portal tracker) and `4984042` (simplified passive debounced navigation tracking).
* **Build:** `npm run portal:build` (`vite build`) passed cleanly (`2.60s`).
* **Deploy:** Cloudflare Pages `https://b93c2c14.errl-portal.pages.dev` → `https://errl.wtf/`.
* **Live Checks:** `GET https://errl.wtf/` → `200` (`0.21s`); cross-origin preflight to `https://forum.errl.wtf/api/telemetry/click` → `204` with `Access-Control-Allow-Origin: https://errl.wtf`.
