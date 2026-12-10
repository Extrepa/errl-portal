# Portal Notes — 2026-12-10

Unified **Errl Portal (`errl.wtf`)** and **Errl Forum (`forum.errl.wtf`)** into a single login, visual theme, and profile experience, calmed neon motion speeds across both sites, fixed Forum feed repaint glitches, and trimmed rough Studio experiments for public launch.

---

## 1. Single Login, Shared Session & Account Hub (`errl-portal`)

- **Shared Session & Theme Runtime (`src/shared/scripts/errl-session.mjs`, `src/shared/scripts/errl-mood-themes.mjs`)**:
  - Centralized cross-subdomain session hydration (`/api/auth/me` with `credentials: 'include'`, 45s `sessionStorage` cache, `errl:session-changed` event), inline password login (`/api/auth/login`), logout (`/api/auth/logout`), UI preference syncing (`/api/auth/ui-prefs`), D1 cloud state sync (`/api/account/portal-state`), Forum avatar upload (`/api/account/avatar`), and safe `?next=` Forum login/signup links.
  - Ported the Forum's exact 8-color username palette, role accent colors, 48 mood gradients, and `data-ui-color-mode` (`0` Rainbow / `1` Mono / `2` Custom Neon) + `data-ui-invert` attributes so theme changes persist seamlessly between `errl.wtf` and `forum.errl.wtf`.
- **Browse Mega-Drawer Account Hub (`src/shared/scripts/portal-browse-drawer.mjs`, `src/shared/scripts/portal-live-pulse.mjs`)**:
  - Added a pinned **Account Card** at the top of the Browse drawer showing the user's R2 Errl avatar with mood-gradient ring, Forum-colored `@username`, role pill, mood chip, live unread alert count, quick Profile/Alerts/Avatar/Sign-out actions, and live **Site Vibe** (`Rainbow` / `Mono` / `Neon` + color picker / `Invert`) controls synced to D1.
  - Added an autofill-ready inline **Quick Sign In** form (with password show/hide) plus **Create Account ↗** (`?mode=signup&next=...`) for guests.
  - Added **Upcoming Events** alongside **Live on Forum** inside the drawer, and wired the desktop header user pill to open the drawer (with a subtle session dot on the mobile Browse button so narrow headers never overflow).
- **Errl Phone Profile Strip, Cloud Sync & Avatar Bridge (`src/apps/landing/scripts/phone-account-bridge.mjs`, `src/index.html`, `src/apps/landing/styles/styles.css`, `src/apps/static/pages/studio/svg-colorer/`)**:
  - Added a compact expandable identity strip right under `#phone-vibe-bar` (padded clear of the corner `⤡` and `×` buttons) displaying `@username`, mood emoji, unread count, inline sign-in for guests, **Sync Up / Pull Cloud** (saving/restoring `errl_portal_settings_v1` and `errl_rb_score_state_v3`), **Wear Avatar / Set Forum Avatar**, and synced Site Vibe controls — while keeping WebGL strictly dormant on landing load.
  - Added one-click **Set as Forum Avatar** inside `/studio/svg-colorer/`.

---

## 2. Forum Color Cohesion, Calm Motion & Public-Ship Studio Cleanup

- **Forum Design Language Across Portal (`errlDesignSystem.css`, `errlStaticPage.css`, `errlPortalHeader.css`, `portal-nav-visibility.mjs`, `warp-portal-nav.mjs`)**:
  - Ported the Forum's layered cosmic backdrop (tri-radial cyan/magenta/acid-cream glow + subtle 45° micro-hatch), per-section ambient washes (`about`, `gallery`, `studio`, `assets`, `forum`), tightened neon-rimmed nav capsule, section-coded nav pill accents, hue-drifting Errl mini-mark on `.errl-home-btn`, and destination-tinted chromatic warp ribbons (including outbound `forum.errl.wtf` jumps).
  - Calmed all `neonChase` and hue-drift cycles to a subtle **20–26s** ambient drift so nothing feels frantic or hypnotic.
  - Fixed `/studio/` header contrast against the background banner.
- **Studio Cleanup for Public Ship**:
  - Archived **Psychedelic Math Lab** and **Shape Madness** cleanly to `archive/cleanup-20261210/` (preserving all files).
  - Removed both from `vite.config.ts`, `studio-projects-content.mjs`, `portal-browse-drawer.mjs`, `docs/PROJECT_STATUS.md`, and Playwright route checks, and added 301 redirects to `/studio/` in `public/_redirects`.
  - Studio now showcases only polished, public-ready creations (**SVG Color Customizer**, **LimeWire Simulator**, **Pin Designer**, **Face Designer**) alongside **Element & UI Vault** and FX workbenches.

---

## 3. Paired Forum Updates (`errl-portal-forum-docs`)

- Added shared CORS + CSRF origin guard (`src/lib/cors.js`), credentialed CORS across auth/profile/notifications/avatar/media routes, enriched `/api/auth/me`, safe `?next=` login/signup return handoff, expanded **Errl Portal** links in the Forum Library menu, D1 migration `0080_portal_state.sql`, and `/api/account/portal-state`.
- Fixed mobile & desktop **Feed page visual glitchiness / repaint tearing** by removing `.card`'s giant `backdrop-filter: blur(12px)`, converting `.list-item` rows to calm static staggered neon gradient borders (`contain: layout style` + glow on hover/focus), slowing global `neonChase` / footer / logo drifts to **20–30s**, halving Feed per-type query fetches (`20 → 10`), and parallelizing unread-state D1 queries.

---

## 4. Verification

- `errl-portal`: `npm run typecheck`, `npm run portal:build`, `npm run studio:build` passed; **46 / 46 Playwright tests passed** (including Browse Account Hub, UI color modes, Errl Phone Profile Strip + Cloud Sync, WebGL dormancy, mobile overflow, and cleaned Studio hub); Retina screenshots verified.
- `errl-portal-forum-docs`: `npm run build` (`next build`) passed cleanly (50/50 routes).
