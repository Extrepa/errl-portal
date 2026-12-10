# Portal Notes — 2026-12-09

Summary of all changes since the last daily note (`2026-12-03-cursor-notes.md`), covering the Dec 5 shipped commits plus the Dec 6 & Dec 9 unpushed updates verified and pushed today.

---

## Previously pushed (2026-12-05)

- **`339d6d4`** — Site-wide QA & bug fixes: Errl Phone BG/WebGL/sizing/history/defaults fixes, `/studio/shape-madness/` wired into build & Studio hub, header overflow fixes, broken asset fixes, and `tests/site-health.spec.ts` added.
- **`5e8a017`** — Tools vs. Site Resources audit & cleanup: split `/studio/` into **Interactive Tools & Toys** vs **Site Elements & Lab Vault**, wired `/studio/math-lab/` (100 toys), consolidated reusable loaders/coins/CSS primitives into `/assets/` (Element Vault), and archived legacy drafts under `archive/cleanup-20261205/`.

---

## Shipped in today's push (2026-12-06 → 2026-12-09)

### 1. Ecosystem & Seamlessness Upgrade (Dec 6)
- **Reconnected live Forum (`https://forum.errl.wtf/`)**:
  - Updated all `Forum` nav links across landing (`src/index.html`, `navConfig.ts`), shared partial (`portal-nav-four.html`), React Studio (`PortalHeader.tsx`), `about-content.mjs`, and all static pages to point directly to `https://forum.errl.wtf/`.
  - Removed the "Leave portal?" confirmation interstitial modal from `portal-nav-visibility.mjs` and `src/apps/studio/src/app/components/PortalHeader.tsx`.
  - Converted `/forum/` into a live community launchpad linking to Forum home, Events, Music, and Art & Nostalgia.
  - Updated `/design/` into a Studio handoff page and pointed `/designer`, `/designer/`, `/designer.html` redirects in `public/_redirects` to `/studio/`.
- **Shared Browse Mega-Drawer & Live Forum Pulse**:
  - Added `src/shared/scripts/portal-browse-drawer.mjs` (native modal `<dialog>` with search filter, current-route highlight, horizontal swipe-to-dismiss, and scroll-driven backdrop fade) and corresponding styles in `src/shared/styles/errlPortalHeader.css`.
  - Added `src/shared/scripts/portal-live-pulse.mjs` to show the logged-in Errl Forum user pill (`/api/auth/me`) and live "Live on Forum" feed section (`/api/public/pulse`) inside the Browse drawer on production `errl.wtf` (or `?pulse=1`).
- **Zero-delay Warp Nav (`src/shared/scripts/warp-portal-nav.mjs`)**:
  - Prefetched routes navigate immediately with zero artificial delay; the Walking Errl transition overlay only appears if a fetch genuinely takes >160ms (`WARP_SHOW_DELAY_MS`).
- **Gallery Search, Deep-Linking & Cleanup**:
  - Added cross-collection search input and match counter in `src/apps/static/pages/gallery/main.tsx` + `src/apps/gallery/gallery.css`.
  - Added `?album=&item=` URL state sync, lightbox **Copy link**, and **Discuss on Forum ↗** action in `src/apps/gallery/GalleryLightbox.tsx`.
  - Moved unused prototype spikes (`CrtWall.tsx`, `GooVitrine.tsx`, `PinShelf.tsx`) from `src/apps/gallery/` to `archive/cleanup-20261206/gallery-spikes/`.
- **SVG Color Customizer (`/studio/svg-colorer/`)**:
  - Added the shared portal header + Browse drawer (`index.html`, `styles.css`).
  - Added compact URL-hash `#preset=` encoding/decoding (`encodePreset`, `decodePreset`, `buildShareUrl`, `applyPreset`), **Copy Share Link**, and **Share to Forum ↗** export actions in `app.js`.

### 2. Errl Phone Hardening, Zen Mode, Nav Physics & Security (Dec 9)
- **Zen Mode (`?zen=1`)**:
  - Added Zen Mode toggle (`#zenModeToggle`), `Copy Zen link` (`?zen=1`), and status feedback to the Heads-up tab (`src/index.html`, `portal-app.js`, `errl-defaults.json`).
  - Added early boot-class detection (`errl-zen-mode`) in `src/apps/landing/scripts/boot-shell.js`, nav-hiding CSS in `arrival.css`, unobtrusive `Zen · Show Nav` exit pill (`#errlZenExitBtn`) in `styles.css`, `Esc` exit shortcut, and WebGL orb suppression in `webgl.js`.
- **Nav Bubble Collision Physics & Hit-Testing**:
  - Upgraded DOM nav orbit (`portal-app.js`) with spring-damped 2D velocity, 3-pass pairwise elastic collision separation, and 4-axis phone-panel avoidance so nav bubbles stay separated even on mobile with the Errl Phone open.
  - Added matching multi-pass pairwise & phone-panel separation to metaball nav physics (`src/apps/landing/scene/nav/useNavPhysics.ts`).
  - Made `#navOrbit`, `#navOrbitBehind`, `.scene-layer`, and `#errl` non-blocking (`pointer-events: none`) with `.bubble { pointer-events: auto }` in `arrival.css`, and suppressed DOM reparenting while hovered/pressed so both upper-half and lower-half nav bubbles stay reliably clickable.
- **Phone Undo/Redo History & WebGL / Hue / RB Fixes**:
  - Rebuilt settings history in `portal-app.js` with accurate baseline tracking, debounced commit + flush, disabled states (`↶ Undo` / `Redo ↷`), and external Scene tab recording (`window.__errlRecordExternalHistory` in `sceneControls.ts`).
  - Kept the WebGL Errl sprite hidden until WebGL Goo is explicitly adjusted and aligned it to `#errl`'s live bounding rect (`webgl.js`), exposed `Strength` (`navGrip` -> `intensity`) separately from `Viscosity` (`navVisc`), kept `Play`/`Pause` visible for Slow Gradient, persisted & highlighted GL Mood buttons (`glMood`), auto-initialized WebGL on Hue/Overlay/Goo interaction, fixed RB wobble/freq animation baseline drift, and prevented `debugHarness` from silently disabling features when no localStorage overrides exist.
- **Self-Hosted PixiJS & Security Headers**:
  - Self-hosted PixiJS v7 at `public/vendor/pixi.min.js` (replacing `unpkg.com` CDN in `src/index.html`).
  - Added `public/.well-known/security.txt` and Cloudflare Pages security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, and `Content-Security-Policy`) in `public/_headers`.

### 3. Compatibility & Visual Regression Fixes (post-revert resolution)
- **Made PixiJS WebGL strictly opt-in on landing load**:
  - Removed `autoInitDomWebGL()` from `portal-app.js`, defaulted `glOrbsToggle` to `false` in `src/index.html` and `public/apps/landing/config/errl-defaults.json`, and guarded `glOverlay`, `bgSpeed`/`bgDensity`/`glAlpha`, `glOrbsToggle`, `navGooPlus`, `hue`, `paintNavSkins`, and `navRenderMode.ts` so boot hydration (`window.__errlHistorySkip`) and stale `localStorage` never boot WebGL or reveal `#errlWebGL`.
  - Started every PixiJS sub-layer hidden (`sprite.visible = false`, `orbContainer.visible = false`, `overlay.visible = false` / `alpha = 0`, `bubblesFXLayers[*].root.visible = false`) so enabling one effect (e.g., Mood, Burst, or WebGL Goo) never leaks unrelated blue bubbles, center oval halo, or mirror orbs.
- **Fixed PixiJS v7 Retina / Safari alignment & shaders (`webgl.js`)**:
  - Switched `filter`, `orbFilter`, and `overlayFilter` to PixiJS v7's default filter vertex shader (`undefined`) with `resolution = app.renderer.resolution` and attached `moodFilter` to `fxRoot` only when mood !== `'off'`.
  - Passed live viewport `width`/`height` into `new PIXI.Application(...)` and switched positioning/sizing from physical `app.renderer.width/height` to CSS `app.screen.width/height`, fixing the top-left offset Errl sprite bug at DPR=2.
- **CSP compatibility for LimeWire Simulator**: Added `https://cdn.tailwindcss.com` to `script-src` in `public/_headers` after auditing all built `dist/**/*.html` files so `/studio/limewire-simulator/` styling is not blocked by CSP in production.
- **Browse drawer external-arrow CSS alignment**: Fixed `errl-browse-item__ext` → `errl-browse-link__ext` in `portal-browse-drawer.mjs` and `portal-live-pulse.mjs` to match `.errl-browse-link__ext` in `errlPortalHeader.css`.
- **Visual cleanliness test guard**: Added default-load WebGL dormancy assertions (`data-errlMode !== 'errl'`, `errlGLLoaded === false`, `#errlWebGL` opacity `'0'`, unrelated layers remain hidden when toggling Mood) in `tests/site-health.spec.ts`.
- **Docs sync**: Updated `docs/PROJECT_STATUS.md` (routes, active work, `/designer → /studio/` redirect note, 49-test count) and `docs/reference/errl-phone-capabilities.md` (layout v3 DOM default, Zen Mode, Undo/Redo).

---

## Verification

- `npm run typecheck` — passed (0 errors)
- `npm run portal:build` — passed (`dist/` built cleanly; verified `dist/_headers`, `dist/_redirects`, `dist/.well-known/security.txt`, `dist/vendor/pixi.min.js`, 0 files >25 MiB)
- `npm run studio:build` — passed (verified `PortalHeader.tsx` compatibility)
- `npm run portal:test` — **49 / 49 Playwright tests passed** across desktop routes, mobile overflow, Forum bridge, Browse drawer, Gallery search/lightbox, SVG Colorer presets, Studio/Assets/Math Lab, Errl Phone controls/Undo/Redo/Zen Mode/WebGL dormancy, bubble hit-testing & mobile separation, and self-hosted PixiJS/`security.txt`.
- **Retina (DPR=2) visual verification**: Captured and visually inspected production `dist/` screenshots for default `/`, stale `localStorage` (`glOrbsToggle: true`), `/?zen=1`, `/?dev=1` with WebGL Goo (`Slow Gradient`), and `/studio/` Browse drawer — zero stray particles, halos, orb artifacts, or offset Errl sprites.
