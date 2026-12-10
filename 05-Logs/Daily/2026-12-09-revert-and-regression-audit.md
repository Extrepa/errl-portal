# Portal Revert & Visual Regression Audit — 2026-12-09

**Status:** All root causes below have been **fixed locally on `main`** (pending `git push origin main` once reviewed at home). Live `errl.wtf` remains on the reverted `5e8a017` build until pushed.  
**Verification:** Verified with `npm run typecheck`, `npm run portal:build`, `npm run portal:test` (49/49 passing including default-load WebGL cleanliness assertions), and Retina (DPR=2) visual screenshots across fresh load, stale `localStorage` (`glOrbsToggle: true`), Zen Mode (`?zen=1`), WebGL Goo (`Slow Gradient`), and Studio Browse drawer.

---

## 1. Visual Symptoms Observed on Live `errl.wtf` (Safari)

After pushing `6cfe1d7`, the landing page (`/`) displayed multiple unintended visual layers immediately on load:

1. **Hundreds of blue glowing dots flooding the entire viewport** (PixiJS `ErrlFX.Bubbles` 3-layer background particle field).
2. **Large faint white/purple oval halo behind Errl** (PixiJS `overlay` `gradientTexture` sprite rendered with `SCREEN` blend mode).
3. **Tiny duplicate black Errl silhouette stuck in the top-left corner** (PixiJS WebGL Errl `sprite` displaced/shrunk by a PixiJS v7 custom vertex shader mismatch).
4. **Dark square/circular filter artifact covering the `FORUM` nav bubble** (PixiJS `orbContainer` + `orbFilter` mirror orb rendering a shader bounding artifact over the DOM bubble).
5. **Classic SVG `#errlGoo` hidden** while `.errl-webgl-layer` became visible at `opacity: 1`.

---

## 2. Exact Root Causes (The 5-Part Chain Reaction)

By design in `src/apps/landing/styles/styles.css:377–383`, the PixiJS WebGL canvas (`<canvas id="errlWebGL" class="errl-webgl-layer">`) is hidden by default (`opacity: 0`) and only becomes visible when `body` has `data-errlMode="errl"`:

```css
.errl-webgl-layer { opacity: 0; }
body[data-errlMode="errl"] .errl-webgl-layer { opacity: 1; }
body[data-errlMode="errl"] #errlGoo { opacity: 0; display: none; }
```

In `5e8a017`, `webgl.js` never set `data-errlMode="errl"`, AND `portal-app.js`'s `debugHarness` forcibly disabled `overlay`, `orbs`, and `vignette` on every load. In `6cfe1d7`, five changes combined to expose every dormant PixiJS layer at once on initial page load:

### Root Cause A — `webgl.js` `enable()` forced `.errl-webgl-layer` to `opacity: 1`
- **Where:** `src/apps/landing/scripts/webgl.js` (`enable()` / `disable()`)
- **What changed:** Added `document.body.setAttribute('data-errlMode', 'errl')` inside `enable()`.
- **Impact:** Any code calling `window.enableErrlGL()` immediately flipped `.errl-webgl-layer` from `opacity: 0` to `opacity: 1` (and hid `#errlGoo`).

### Root Cause B — `autoInitDomWebGL()` + `glOrbsToggle: true` auto-booted PixiJS on every load
- **Where:** `src/apps/landing/scripts/portal-app.js` (`autoInitDomWebGL`) + `public/apps/landing/config/errl-defaults.json` (`"glOrbsToggle": true`)
- **What happened:** On every DOM-mode page load, as soon as `window.PIXI` loaded, `autoInitDomWebGL()` called `window.enableErrlGL()` and `window.errlGLShowOrbs(true)`.
- **Why it broke now:** Combined with Root Cause A (and self-hosted `/vendor/pixi.min.js` loading reliably every time), PixiJS initialized immediately on page load and became visible at `opacity: 1` — unconditionally spawning:
  - 3 stacked `ErrlFX.Bubbles` layers (`alpha: 0.90`, `0.75`, `0.55`) → **hundreds of blue bubbles everywhere**
  - `overlay` gradient sprite (`0xffffff @ 0.12` + `0xff00ff @ 0.05` at `alpha: 0.28`) → **giant center oval glow**
  - `orbContainer` + `orbFilter` mirror orbs → **dark square/circle artifact on Forum bubble**

### Root Cause C — `applyUiSnapshot()` synthetic `input` events triggered `enableErrlGL()` and revealed WebGL Errl `sprite`
- **Where:** `src/apps/landing/scripts/portal-app.js` (`glOverlay`, `navGoo`) + `src/apps/landing/scripts/webgl.js` (`applyGooParams`)
- **What changed:**
  - `glOverlay` and `navGoo` listeners changed to `on(el, 'input', () => apply(true))`, passing `fromUser = true` unconditionally without checking `ev.isTrusted`.
  - `applyGooParams(p)` in `webgl.js` was changed to set `sprite.visible = ('visible' in p) ? !!p.visible : true;`.
- **Impact:** During startup, `applyUiSnapshot()` restores saved/default slider values by dispatching synthetic `new Event('input', { bubbles: true })` on `glOverlayAlpha`, `navWiggle`, `navFlow`, `navGrip`, `navDrip`, `navVisc`. That fired `apply(true)` → called `window.enableErrlGL()` AND `window.errlGLSetGoo(params)` → flipped **`sprite.visible = true` on initial load**.

### Root Cause D — Broken PixiJS v7 custom vertex shader shrunk & shifted WebGL Errl to top-left
- **Where:** `src/apps/landing/scripts/webgl.js` (`vert`, `filter`, `orbFilter`, `overlayFilter`, and `sprite` ticker alignment)
- **What happened:**
  - `filter` uses a hand-written Pixi v4/v5-style vertex shader (`gl_Position = vec4((projectionMatrix * vec3(aVertexPosition, 1.0)).xy, 0.0, 1.0)`), instead of PixiJS v7's `undefined` (default vertex shader) / `outputFrame` coordinate mapping. (Note that `moodFilter` in the same file explicitly comments `// Use default vertex to avoid uniform mismatch on some platforms`.)
  - On Safari Retina (`resolution: 1.5` after `dprCap: 1.0` was removed), `sprite` rendered with `filter` collapses to a **tiny black Errl in the top-left corner** and `orbFilter` renders a dark square artifact on nav orbs.

### Root Cause E — `debugHarness` default suppression was removed
- **Where:** `src/apps/landing/scripts/portal-app.js` (`debugHarness`, `DEFAULT_FLAGS`)
- **What changed:** `DEFAULT_FLAGS` was flipped from `{ overlay: false, orbs: false, risingBubbles: false, vignette: false, dprCap: 1.0 }` to `{ overlay: true, orbs: true, risingBubbles: true, vignette: true, dprCap: null }`, and `applyAllFlags()` was skipped unless `errl_debug_flags_v1` existed in `localStorage`.
- **Impact:** Previously, `debugHarness` was acting as a safety net that forced `overlay` (`alpha: 0`), `orbs` (`visible = false`), `vignette`, and `dprCap: 1.0` off on default load. Removing that safety net without fixing the underlying PixiJS init/defaults unmasked all of those layers simultaneously.

### Why Automated Tests Missed It
- `tests/site-health.spec.ts` checks console errors, page errors, broken `<img>` elements, horizontal overflow, and DOM hit-testing, **not** visual canvas appearance or whether `body[data-errlMode]` / `.errl-webgl-layer` stayed hidden on default load.

---

## 3. Complete Inventory of All Changes in `6cfe1d7` (50 Files)

Everything from `6cfe1d7` grouped by risk so we can fix and re-apply cleanly in small, visually verified batches:

### Group 1 — HIGH RISK / Root Cause of Visual Breaks (Must Redesign Before Re-applying)
| File | Change in `6cfe1d7` | What Needs Updating |
|------|---------------------|---------------------|
| `src/apps/landing/scripts/webgl.js` | Set `data-errlMode="errl"` in `enable()`, set `sprite.visible = true` in `applyGooParams()`, aligned `sprite` in ticker, suppressed orbs in Zen mode | 1. **Never** flip `data-errlMode="errl"` or show `.errl-webgl-layer` on default page load.<br>2. Make every Pixi sub-layer (`bubblesFXLayers`, `overlay`, `orbContainer`, `sprite`) **start hidden (`visible = false` / `alpha = 0`)** until explicitly enabled by the user.<br>3. Fix `filter`, `orbFilter`, and `overlayFilter` vertex shaders to use Pixi v7 default vertex (`undefined`) or proper `inputSize`/`outputFrame` so sprites never shrink/offset to top-left on Retina/Safari.<br>4. Verify Safari DPR scaling (`resolution`). |
| `src/apps/landing/scripts/portal-app.js` | `debugHarness` default flags flipped to `true`; `glOverlay` & `navGoo` calling `enableErrlGL()` on synthetic `input` events; `autoInitDomWebGL()` calling `enableErrlGL()` + `errlGLShowOrbs(true)`; Undo/Redo rebuild; Zen Mode; DOM bubble collision physics; GL Mood persistence; Hue WebGL auto-init; RB animation baseline fix | 1. Remove or gate `autoInitDomWebGL()` — **never auto-boot Pixi WebGL on default landing load**.<br>2. Guard `enableErrlGL()` inside `glOverlay`, `navGoo`, `glOrbsToggle`, `hue`, `glMood`, `bgSpeed`/`bgDensity`/`glAlpha` so **synthetic events (`!ev.isTrusted` or `window.__errlHistorySkip`) NEVER boot WebGL or reveal layers**.<br>3. Keep explicit default-off state for Pixi `overlay`, `orbs`, `bubbles`, and `sprite` without relying on `debugHarness` hacks.<br>4. Split landing changes into separate small PRs (Undo/Redo, Zen Mode, Bubble Physics, WebGL fixes) and visually test each in Safari + Chrome. |
| `public/apps/landing/config/errl-defaults.json` | Added `zenModeToggle: false`, `glMood: "off"`; kept `glOrbsToggle: true`, `glOverlayAlpha: "0.28"`, `glAlpha: "0.85"` | Change `glOrbsToggle` default to `false` (and consider `glOverlayAlpha: "0"` / explicit `glBubblesEnabled: false` toggle) so defaults match the intended clean landing look. |
| `src/index.html` | Switched Pixi from `unpkg.com` to `/vendor/pixi.min.js`; added Zen Mode controls & exit pill; renamed Back/Forward → Undo/Redo; updated WebGL Goo labels & Play button; removed `rbInteractionMode` select; updated Forum link to `https://forum.errl.wtf/` | Keep Forum link update separate; only re-introduce Pixi self-hosting & WebGL UI changes **after** WebGL is strictly opt-in and visually verified on Safari. |
| `public/vendor/pixi.min.js` | Self-hosted PixiJS v7 (445 KB) | Good goal (removes `unpkg.com` dependency), but because it makes `window.PIXI` reliably present offline/on Safari, it must wait until `autoInitDomWebGL()` and `webgl.js` default-hidden behavior are fixed. |

### Group 2 — MEDIUM RISK / Landing Layout, Physics & Security Headers (Re-apply in Isolated, Visually Checked Commits)
| File | Change in `6cfe1d7` | What Needs Checking Before Re-applying |
|------|---------------------|----------------------------------------|
| `src/apps/landing/styles/arrival.css` | Set `pointer-events: none` on `#navOrbit`, `#navOrbitBehind`, `.scene-layer`, `#errl` (and `auto` on `.bubble`); added `body.errl-zen-mode` hiding rules | Verify desktop long-press & mobile double-tap unlock on Errl still work smoothly across Safari/Chrome when `#errl` has `pointer-events: none` (relies on `dev-phone-unlock.js` document listener). |
| `src/apps/landing/styles/styles.css` | Added Undo/Redo disabled styles, `.moodBtn2.active`, and `.errl-zen-exit` pill styles | Safe CSS; re-apply alongside Zen Mode & Undo/Redo. |
| `src/apps/landing/scripts/boot-shell.js` | Early `?zen=1` / `zenModeToggle` detection applying `errl-zen-mode` class | Re-apply alongside Zen Mode. |
| `src/apps/landing/scene/nav/useNavPhysics.ts` | Multi-pass pairwise separation + phone-panel avoidance in metaball nav | Visually check metaball nav motion and mobile spacing in `?scene3d=1`. |
| `src/apps/landing/scene/bridge/sceneControls.ts` & `scene-phone-controls.ts` | Recorded Scene edits into `__errlRecordExternalHistory`; updated preset confirm copy ("Undo") | Re-apply alongside Undo/Redo. |
| `public/_headers` & `public/.well-known/security.txt` | Added `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`, and `Content-Security-Policy` (including `cdn.tailwindcss.com`) | Test CSP in Cloudflare preview deploy across `/`, `/studio/limewire-simulator/`, `/studio/math-lab/`, `/studio/shape-madness/`, `/assets/`, `/fx/metaball-lab/`, and `forum.errl.wtf` live pulse before merging to `main`. Check if Safari or any studio iframe logs CSP violations. |

### Group 3 — LOW RISK / Independent Subpage & Ecosystem Updates (Cleanest to Re-apply First)
These do **not** touch `webgl.js`, `portal-app.js`, or landing rendering and can be re-introduced cleanly in their own focused commit(s):

1. **Live Forum Reconnection & Routing**
   - `src/apps/landing/scene/nav/navConfig.ts`, `src/shared/partials/portal-nav-four.html`, `src/apps/static/content/about-content.mjs`, `src/apps/static/pages/forum/index.html` (live community launchpad), `src/apps/static/pages/design/index.html` (Studio handoff), `public/_redirects` (`/designer → /studio/`), `src/apps/studio/src/app/components/PortalHeader.tsx` (remove "Leave portal?" modal), and all static HTML headers (`about`, `assets`, `gallery`, `studio`, `math-lab`, `shape-madness`, `pin-designer*`, `chatbot`, `designer`).
   - `src/shared/scripts/portal-nav-visibility.mjs` (removes "Leave portal?" modal; mounts Browse drawer & Forum pulse).
   - `src/shared/scripts/warp-portal-nav.mjs` (zero-delay instant navigation for prefetched routes; 160ms threshold for Walking Errl overlay).
2. **Shared Browse Mega-Drawer & Live Forum Pulse**
   - `src/shared/scripts/portal-browse-drawer.mjs` (already fixed `.errl-browse-link__ext` class in `6cfe1d7`)
   - `src/shared/scripts/portal-live-pulse.mjs` (runs only on `errl.wtf` or `?pulse=1`; already fixed `.errl-browse-link__ext`)
   - `src/shared/styles/errlPortalHeader.css` (drawer & user pill styles)
   - *Verify visually:* open/close animation in Safari (where `scroll-initial-target` and `animation-timeline: scroll()` use fallback paths) and check mobile header button count so the nav bar doesn't crowd.
3. **Gallery Search, Deep-Linking & Spike Cleanup**
   - `src/apps/static/pages/gallery/main.tsx`, `src/apps/gallery/GalleryLightbox.tsx`, `src/apps/gallery/gallery.css`
   - Moving unused `CrtWall.tsx`, `GooVitrine.tsx`, `PinShelf.tsx` to `archive/cleanup-20261206/gallery-spikes/`.
4. **SVG Color Customizer Portal Header & `#preset=` Sharing**
   - `src/apps/static/pages/studio/svg-colorer/index.html`, `app.js`, `styles.css`.
   - *Verify visually:* ensure fixed portal header doesn't overlap top controls on smaller screens.

---

## 4. Recommended Next Steps (When Ready to Re-Apply)

1. **Add a landing visual-cleanliness guard to `tests/site-health.spec.ts` FIRST:**
   - Assert on `/` default load: `document.body.getAttribute('data-errlMode') !== 'errl'`, computed opacity of `#errlWebGL` is `0` (or `window.errlGLLoaded === false`), and capture/inspect a real screenshot in headless Chromium/WebKit before pushing.
2. **Re-apply Group 3 (Ecosystem / Forum / Gallery / SVG Colorer / Browse Drawer)** in a dedicated commit and verify visually on Safari + Chrome.
3. **Re-apply Group 2 (Security headers, Zen Mode, Undo/Redo, Nav Physics)** in focused commits — verifying each in a real browser.
4. **Fix WebGL properly (Group 1)** in its own PR:
   - Kill `autoInitDomWebGL()` on default load; keep `glOrbsToggle: false` by default.
   - Guard all `enableErrlGL()` triggers with `ev.isTrusted` (never fire from `applyUiSnapshot()`).
   - Start Pixi `bubblesFXLayers`, `overlay`, `orbContainer`, and `sprite` hidden (`visible = false` / `alpha = 0`) until the user explicitly enables that specific effect in Errl Phone.
   - Replace custom Pixi v4/v5 vertex shader `vert` in `webgl.js` with Pixi v7-compatible filter vertex setup so WebGL Errl goo and orbs never render offset/tiny in the top-left corner on Safari Retina.
