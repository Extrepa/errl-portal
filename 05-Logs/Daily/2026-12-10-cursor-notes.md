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

---

## 5. Session Part 2 — Two-Way Errl ↔ Face Sync, Metaball Archive, Atmospheric Default, Accessibility, Rising Bubbles Modes & Studio Polish

### Two-Way Full Errl ↔ Face / Forum Avatar Sync (Both Repos)
- **Shared Sync Module (`src/shared/scripts/errl-design-sync.mjs`)**: Added `extractFaceFromFullSvg`, `mergeFaceIntoFullSvg`, `getFullHomeErrlSvg`, and `saveHomeErrlSvg` using exact face framing (`viewBox="70 191 983 983"`) so body colors stay intact when pulling a Forum face onto Home Errl and vice versa.
- **Pin Designer & Face Designer (`src/apps/static/pages/pin-designer/`, `pin-designer-face-only/`)**:
  - Added a segmented **Full Errl | Face / Avatar** view toggle in Pin Designer (preserving body fills while zooming cleanly to face framing) plus a dedicated **Portal & Forum Sync** card (`Use on Home`, `Load Home`, `Set Forum Avatar`, `Pull Forum Face`) and quick sibling-view header links.
  - Fixed `#outline-plating` and `#glitter-region-body` bleed in Face Designer and wired two-way sync (`Pull Home Face`, `Apply to Home`, `Pull Forum`, `Set Forum Avatar`).
- **SVG Color Customizer (`src/apps/static/pages/studio/svg-colorer/`)**:
  - Fixed `encodePreset(getConfig())` bug, removed the redundant dynamic `Save to Portal` button, and redesigned the `#exportStack` flyout into a compact 2-column grouped grid (**Portal & Forum Sync** + **Export & Preset**) so it never overflows horizontally.
- **Errl Phone & Pin Widget (`phone-account-bridge.mjs`, `ErrlPin.Widget/designer.html`)**: Wired `Wear Forum Face` / `Set Forum Avatar` and live Home SVG sync cleanly through `errl-design-sync.mjs`.
- **Forum Repo (`errl-portal-forum-docs`)**: Exposed parsed `avatarState` on `/api/auth/me` (`src/app/api/auth/me/route.js`) and hardened `AvatarCustomizer.js` to normalize incoming `initialState.layers` and include `accessory` on save.

### Metaball Archive & Full Removal (`errl-portal`)
- Archived all 14 metaball source files to `archive/cleanup-20261210/metaball/` (with `README.md`) and moved 3 metaball docs to `docs/archive/`.
- Removed metaball render modes, UI toggles, shaders, and `/fx/metaball-lab/` route across `vite.config.ts`, landing scene/phone scripts, Studio, Assets, Browse drawer, and tests; added `301 /fx/metaball-lab/* -> /studio/` in `public/_redirects`; restored generic `detectQualityTier()` / `maxDpr()` in `src/apps/landing/scene/quality.ts` for `FloatingHall.tsx`.

### Atmospheric Default, Resets, Accessibility & Rising Bubbles Modes (`errl-portal`)
- **Atmospheric Default & Resets**: Unified `errl-defaults.json`, `scene-defaults.json`, `src/index.html`, `sceneTypes.ts`, and `scene-presets.ts` around Atmospheric defaults (`rbAlpha: 0.52`, `rbWobble: 0.28`, `rbFreq: 0.42`, `navOrbitSpeed: 0.55`, `navRadius: 1.05`, `vignetteToggle: true`, `scrollInfluence: 0.85`, WebGL dormant). Fixed `hue-controller.ts` bundle version downgrade, `scene-controls-init.ts` preset hydration race, and global + per-tab resets (wired to `#hudResetAllDefaultsBtn` and `#comfortResetDefaults`).
- **Comfort & Accessibility**: Added an always-visible bottom-left **Comfort** trigger and native `popover="auto"` panel on `/` (with `@supports (position-area: block-start)` anchor positioning + fixed fallback), stacked `#errlZenExitBtn` cleanly above it, added pre-paint A11y hydration in `boot-shell.js`, `Alt+M` reduced-motion toggle, `Ctrl+K` / `Cmd+K` nav focus, composed `<html>` filters (`--errl-f-contrast`, `--errl-f-mono`, `--errl-f-invert`), and true reduced-motion pausing across Rising Bubbles, particles, ErrlBG, Pixi bubbles, scroll orbit, and classic SVG goo.
- **Rising Bubbles Interaction Modes**: Restored `#rbInteractionMode` (`Ambient (Default)`, `Drag & Fling`, `Pop (Click / Tap)`) in the Errl Phone `RB` tab and fixed `scrollBridge.ts` `setScrollDrift`.

### Studio Hub Redesign & Visual QA Fixes (`errl-portal`)
- **Studio Hub (`studio-projects-content.mjs`, `static-content-renderers.mjs`, `studio/index.html`)**: Updated statuses (**SVG Color Customizer**, **Pin Designer**, and **Face Designer** marked **Complete**; **LimeWire Simulator** marked **Playable Toy**), replaced generic tag pills and stale dev blockers/readiness bars with concise **Highlights** callouts, and moved the 4 tools into a balanced 2×2 desktop grid with aligned pill CTAs.
- **Dark Root Canvas Fix (`src/apps/landing/fx/errl-bg.css`)**: Replaced `html, body { background: transparent !important; }` with `html { background: var(--errl-bg, #04060f); }` + `html.is-embedded { background: transparent; }` + `body { background: transparent !important; }`, fixing the white viewport bleed behind `/studio/`, `/pin-designer/`, and `/pin-designer-face-only/`.

### Part 2 Verification
- `errl-portal`: `npm run typecheck` (0 errors), `npm run build` (2.52s), **42 / 42 Playwright tests passed** (`portal-upgrades.spec.ts`, `scene-prewarm.spec.ts`, `errl-phone-unlock.spec.ts`, `site-health.spec.ts`), plus visual screenshot QA across `/`, `/studio/`, `/pin-designer/` (Full + Face modes), `/pin-designer-face-only/`, and `/studio/svg-colorer/` (Export flyout).
- `errl-portal-forum-docs`: `eslint` on modified files (0 warnings/errors) and `npm run build` (`next build`, 50/50 routes) passed.

---

## 6. Session Part 3 — Browse/Header Consolidation, Cloud Sync & Avatar Clarity, Idle Auto Zen, Accessibility Polish & Dev Tab Audit

### Browse Drawer, Header Trigger & Vibe Placement (`errl-portal`)
- **Single Combined Header Button (`portal-browse-drawer.mjs`, `portal-live-pulse.mjs`, `errlPortalHeader.css`)**: Merged the separate `Browse` trigger and `@username` pill into a single button (`☰ Browse` when signed out; `☰` + avatar + `@handle` + unread badge when signed in) so clicking either never duplicates behavior.
- **Vibe / Display Style De-emphasized**: Removed `Site Vibe` (and `Invert`) from the top Browse Account card and from the Errl Phone account tray. Moved **Display style** (`Rainbow (default)` / `Mono` / `Neon`) into a collapsed `<details>` footer at the very bottom of the Browse drawer and into a **Site style** section at the bottom of the Phone **HUD** tab (synced with Forum `Account → Settings → UI`, which was already tucked away in Forum settings).

### Errl Phone Account Tray, Undock/Move Handle & Cloud Sync Clarity
- **Cloud Backup vs. Restore (`phone-account-bridge.mjs`, `styles.css`)**: Renamed `Sync Up` / `Pull Cloud` to **`⬆ Back up`** and **`⬇ Restore`** with `?` tooltips, inline helper text, and a confirmation prompt on destructive restore.
- **Separate Edit & Directional Face Copy**: Split avatar actions into **`Edit Errl`** (`/studio/svg-colorer/`) and **`Edit Forum Avatar ↗`** links (also added to the Browse Account card), plus explicit **`Forum face → Errl`** and **`Errl face → Forum`** copy buttons with confirmation on Forum overwrite.
- **Top-Left Phone Handle (`src/index.html`, `portal-app.js`, `styles.css`)**: Flipped the docked diagonal expand arrow (`↗↙`) and switched the expanded/floating icon to a **4-way move crosshair** (`↑↓←→`) with `cursor: grab`; dragging either the 4-way move icon or the top rainbow bar moves the phone freely, while clicking without dragging docks it back to the corner.

### Idle Auto Zen, Accessibility Polish & Reduced-Motion Centering Fix
- **Idle Auto Zen (`portal-app.js`, `arrival.css`, `styles.css`, `src/index.html`)**: Added **Auto Zen when idle (~60s)** on `/` (on by default, toggleable under **HUD → Zen Mode**, persisted in `errl_auto_zen_v1`). Smoothly fades out the orbiting nav bubbles and corner chrome after 60s of inactivity while panels/overlays are closed; any mouse movement, touch, scroll, or keypress immediately restores everything.
- **Reduced-Motion Off-Center Fix (`src/apps/landing/styles/styles.css`)**: Fixed duplicate `transform: translateZ(0)` on `.errl-wrapper` that overwrote `translate(-50%, -50%) scale(var(--errlScale, 1))`, which previously snapped Errl and the entire nav orbit down-right whenever `reduced-motion` stopped the `floaty` animation.
- **Ghosted Corner Accessibility Icon & Popover (`src/index.html`, `styles.css`, `portal-app.js`)**: Replaced the `✦ Comfort` pill with an ultra-subtle neon mini wheelchair SVG (`opacity: 0.2`, glowing cyan on hover/focus/active), suppressed the stray `"Normal colors restored."` boot-hydration announcement (with auto-clear after 2.6s on real changes), and added **Open Phone Settings →** inside the Comfort popover to jump directly to Phone **HUD → Accessibility**.

### Dev Tab Audit (`src/index.html`, `portal-app.js`)
- Added `errl_auto_zen_v1` to `performFullDefaultsReset()`, added `phoneLoginId` / `phoneLoginPw` / `autoZenToggle` to `IGNORED_HISTORY_IDS` and `snapshotUiControls()` exclusions, included `errl_ui_prefs_v1`, `errl_a11y_comfort_v1`, `errl_auto_zen_v1`, and `errl_rb_score_state_v3` in HTML/JSON Snapshots & Settings Export/Import, and added a live read-only **Ecosystem & Sync** status readout in the Dev tab.

### Part 3 Verification
- `errl-portal`: `npm run typecheck` (0 errors), `npm run portal:build` (2.67s), **38 / 38 Playwright tests passed** (`tests/portal-upgrades.spec.ts` + `tests/site-health.spec.ts`, including new coverage for merged header trigger, collapsed Display style footer, Idle Auto Zen, centered reduced-motion positioning, clean initial Comfort status, and Comfort → Phone HUD jump).
- `errl-portal-forum-docs`: clean working tree (no changes required).

---

## 7. Session Part 4 — Header Redesign, True Errl Face SVG, Separate Account Popout & Borderless Avatars

### Minimal Subpage Header & True Errl Face (`errl-portal`)
- **Removed Inline Header Links (`src/apps/static/pages/*/index.html`, `src/shared/partials/portal-nav-four.html`, `portal-browse-drawer.mjs`)**: Stripped the redundant `Forum / About / Gallery / Studio` links from `<nav class="errl-nav">` across all subpages so every subpage header shows just `← [Errl Face] Portal` on the left and **`☰ Browse`** + **`Sign in` / `@username`** on the right.
- **Canonical Errl Face SVG (`portal-nav-visibility.mjs`)**: Replaced the generic hand-drawn smiley SVG in `.errl-home-face` with the canonical `src/shared/assets/portal/L4_Central/errl-face-2.svg`, preserving the subtle hue-drifting neon glow.
- **Moving Rainbow Borders (`errlPortalHeader.css`)**: Moved the animated `neonChase` rainbow border onto the **`☰ Browse`** button itself and extended the Browse Mega-Drawer's moving rainbow gradient to wrap around the **top, right, and bottom** edges (left edge flush) while keeping the directory list scrollable inside.

### Separate Account Button, Anchored Mini-Popout & Borderless Avatars
- **Account Button & Popout (`portal-browse-drawer.mjs`, `errlPortalHeader.css`)**: Separated the Account button (`#errl-account-trigger`) from Browse with its own anchored `popover="auto"` mini popout (`#errl-account-popover`):
  - **Signed out**: Clean `Sign in` pill that opens directly to the inline Sign-In form + Create Account / Forum Login links.
  - **Signed in**: Borderless circular avatar + `@handle` + unread badge framed in the user's chosen Forum username color (`--account-accent`); clicking opens Profile, Alerts, `Edit Errl`, `Edit Forum Avatar ↗`, and `Sign out`.
  - Removed the duplicate Account card from the top of the Browse drawer and wired sign-in prompts in `svg-colorer/app.js`, `pin-designer.html`, and `pin-designer-face-only.html` to open `errlOpenAccountPopover`.
- **Borderless Avatars (`errlPortalHeader.css`, `phone-account-bridge.mjs`, `styles.css`)**: Removed extra outer borders/rings around avatar images in the header Account trigger, Account mini popout, and Errl Phone Profile Strip so the circular Errl face itself serves as the border.

### Part 4 Verification
- `errl-portal`: `npm run typecheck` (0 errors), `npm run portal:build` (2.65s), and full **38 / 38 Playwright tests** (`tests/portal-upgrades.spec.ts` + `tests/site-health.spec.ts`) passing across all desktop and mobile routes.

---

## 8. Session Part 5 — Mobile Avatar Size Hotfix, Compact Phone Account Tray & Production Deploy

- **Borderless Avatar CSS Cascade Fix (`208b693`)**: Moved `.phone-profile__avatar.phone-profile__avatar--bare` (`20px × 20px`) in `src/apps/landing/styles/styles.css` and `.errl-browse-account__avatar.errl-browse-account__avatar--bare` (`38px × 38px`) in `src/shared/styles/errlPortalHeader.css` *after* their base `width: 100%; height: 100%` rules with explicit `min-width`/`max-width` locks so custom avatars never expand across the Phone on mobile. Added a mocked-avatar bounding-box assertion in `tests/site-health.spec.ts`.
- **Compact Errl Phone Account Tray (`dc2de07`)**: Collapsed `#phoneProfileTray` (`src/apps/landing/scripts/phone-account-bridge.mjs`, `src/apps/landing/styles/styles.css`) into two slim rows so it no longer pushes the tab switcher down:
  - Row 1: role badge + `Profile ↗` / `Forum ↗` / `Sign out` on the left, with icon-only **Cloud Back up** (`☁↑`), **Cloud Restore** (`☁↓`), and **`?`** info toggle tucked off to the right.
  - Row 2: `Edit Errl`, `Forum Avatar ↗`, `Face → Errl`, and `Errl → Forum`.
  - Clicking **`?`** toggles a compact inline legend explaining the cloud and face-sync controls (hidden by default).
- **Verification & Production Deploy**: Playwright Phone Profile + Browse/Account tests passed; built and deployed live to Cloudflare Pages (`errl-portal` → `https://errl.wtf/`, preview `https://47aba35f.errl-portal.pages.dev`).
