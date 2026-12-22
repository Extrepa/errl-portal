# Errl Portal — Project Status

**Last updated:** 2026-12-21  
**Purpose:** Single entry point for what is live, what is in progress, and what is legacy.

---

## Live routes (product spine)

| Route | What it is | Code |
|-------|------------|------|
| `/` | Classic DOM bubble landing (Errl + orbiting DOM bubbles + Rising Bubbles); Errl Phone hidden until unlocked (double-tap / hold) | `src/index.html`, `src/apps/landing/scripts/portal-app.js` |
| `/?dev=1` | Phone available immediately without unlock gesture | `dev-phone-unlock.js` |
| `/?zen=1` | Zen Mode — hides nav bubbles to watch Errl & rising bubbles (`Esc` or `Zen · Show Nav` pill exits) | `boot-shell.js`, `portal-app.js`, `arrival.css` |
| `/?intro=1` | Optional cinematic Arrival / ENTER overlay (also via Phone → Scene → Preview intro) | `App.tsx`, `scenePrewarm.ts` |
| `/forum/` | Live launchpad linking to `https://forum.errl.wtf/` (feed, events, music, art) | `src/apps/static/pages/forum/` |
| `/gallery/` | Gallery grid + collections | `src/apps/gallery/`, `src/apps/static/pages/gallery/` |
| `/about/` | 7-band About page (Errl lore, origin, acronym, journey/people, archive, Extrepa) + Lenis scroll | `src/apps/static/pages/about/`, `src/apps/static/content/about-content.mjs` |
| `/about/between-the-glow/`, `/about/meaningful-object/` | Readable primary-source archive pages for the two original Errl college papers | `src/apps/static/pages/about/*/` |
| `/studio/` | Studio hub split into **Interactive Tools & Toys** (SVG Color Customizer, LimeWire Simulator, Pin/Face Designers) and **Site Elements & Lab Vault** | `src/apps/static/pages/studio/` |
| `/assets/` | **Element Vault** — reusable site elements (loaders, Head Coin v4, Errl UI components, 24 CSS UI primitives) | `src/apps/static/pages/assets/` |
| `/design/` (and `/designer` → `/studio/`) | Studio tool handoff page (legacy designer app frozen in `src/apps/designer/`) | `src/apps/static/pages/design/` |
| `/chat` | Placeholder (unlisted from Browse drawer until rebuilt) | `src/apps/chatbot/` |

**Quick verify:** [cinematic-scene-master-plan.md](./cinematic-scene-master-plan.md#how-to-verify-quickly) and [reference/portal-seamless-ux.md](./reference/portal-seamless-ux.md).

---

## Active work (December 2026)

1. **Classic DOM landing revert + Phone-gated experimental Scene** — `PORTAL_LAYOUT_VERSION = 3` restores classic DOM bubble nav + immediate landing (no ENTER gate) by default; Metaball nav, Arrival intro preview, and shader controls live behind the Errl Phone's Scene tab.

2. **Gallery & repo cleanup** — pruned 30 missing images from `manifest.json`, removed broken phone-tab CSS 404s, untracked `.npm-cache/`, and modernized GitHub Actions Cloudflare Pages workflow (`cloudflare/wrangler-action@v3`).

3. **Full-site QA, Phone fixes, Forum status page & Shape Madness (Dec 5, 2026)** — rerouted offline `forum.errl.wtf` links to `/forum/`, wired `/studio/shape-madness/` into the build and Studio hub, fixed header overflow, broken Studio/Hue/Pin-Designer assets, Errl Phone BG/WebGL/sizing/history/defaults controls, and added `tests/site-health.spec.ts`.

4. **Tools vs. Site Resources Audit & Cleanup (Dec 5, 2026)** — split `/studio/` into **Interactive Tools & Toys** vs **Site Elements & Lab Vault**, wired `/studio/math-lab/` (100 toys) into Vite & Studio, moved reusable UI primitives (`#01–#24`) and Errl UI components out of Shape Madness into `/assets/` (Element Vault), deduplicated loaders/coins, deleted 12 Shape Madness stub drafts + duplicate `.zip` backups, and archived unique legacy files under `archive/cleanup-20261205/`.

5. **Ecosystem & Seamlessness Upgrade (Dec 6, 2026)** — reconnected all `Forum` links to live `https://forum.errl.wtf/`, removed the "Leave portal?" interstitial modal, added shared `<dialog>` Browse mega-drawer across subpages + SVG Color Customizer, added cross-collection Gallery search & `?album=&item=` deep-linking + Copy link / Discuss on Forum lightbox actions, added `#preset=` shareable links + Forum publish flow in SVG Colorer, moved unused Gallery spikes (`CrtWall`, `GooVitrine`, `PinShelf`) to `archive/cleanup-20261206/`, upgraded warp nav to zero-delay instant transitions, and wired live Forum Pulse + cross-subdomain identity pill.

6. **Errl Phone Hardening, Zen Mode, Nav Physics, WebGL Opt-in & Security (Dec 9, 2026)** — added Zen Mode (`?zen=1`, Heads-up toggle, `?zen=1` link copier, unobtrusive `Zen · Show Nav` exit pill & `Esc`), upgraded DOM & metaball nav physics (elastic pairwise separation + 4-axis phone-panel avoidance + non-blocking `#errl`/`#navOrbit` hit-testing so upper/lower orbit bubbles stay clickable and separated on mobile), rebuilt Phone Undo/Redo settings history (`↶ Undo` / `Redo ↷` across sliders, presets, GL moods, Zen Mode, and Scene controls), made PixiJS WebGL strictly opt-in with every sub-layer hidden by default (fixing default-load blue-bubble/oval/orb leaks and PixiJS v7 Retina filter/viewport alignment), self-hosted PixiJS (`/vendor/pixi.min.js`), and added Cloudflare Pages security headers (`public/_headers` with CSP/HSTS/Permissions-Policy) + `/.well-known/security.txt`.

7. **Unified Errl Account, Forum Visual Cohesion & Public-Ship Cleanup (Dec 10, 2026)** — wired shared cross-subdomain session & UI theme syncing (`errl-session.mjs`, `errl-mood-themes.mjs`), Browse Mega-Drawer Account Hub (inline quick Sign In, mood/role/username color, unread badge, Rainbow/Mono/Neon/Invert vibe controls), Errl Phone Profile Strip + D1 Cloud Sync (`0080_portal_state.sql`, `/api/account/portal-state`) + 1-click Forum Avatar bridge, Forum-matched cosmic backdrops + calm 20–26s `neonChase` borders + chromatic warp ribbons, and archived Psychedelic Math Lab & Shape Madness to `archive/cleanup-20261210/` (with `/studio/` redirects).

8. **Metaball Retirement, Atmospheric Default, Accessibility Overhaul, Rising Bubbles Modes & Two-Way Avatar Sync (Dec 10, 2026)** — archived all Metaball nav & Metaball Lab code to `archive/cleanup-20261210/metaball/` (redirecting `/fx/metaball-lab/*` → `/studio/` and coercing stale stored metaball state to DOM), promoted **Atmospheric** to the unified shipped default with clean resets across every tab, added an always-visible **Comfort & Accessibility** popover on `/` (`Alt+M`, OS `prefers-reduced-motion` auto-init, composed `<html>` filters, true reduced-motion pausing across Three.js bubbles / starfield / SVG goo / DOM orbit / PixiJS), restored **Ambient / Drag & Fling / Pop** interaction modes in the `RB` tab, and built `errl-design-sync.mjs` + Forum `/api/auth/me` `avatarState` for two-way Full Errl ↔ Face Avatar extraction and non-destructive face merging across Errl Phone, Pin Designer (with Full/Face view toggle), Face Designer, Pin Widget, and SVG Colorer.

9. **Portal UX Cleanup, Header Redesign, Idle Auto Zen, Accessibility Centering Fix & Dev Tab Audit (Dec 10, 2026)** — simplified subpage headers to `← [Errl Face SVG] Portal` on the left + **`☰ Browse`** (animated rainbow border, plus top/right/bottom rainbow border on the Browse drawer) and a separate **Account** button (`Sign in` when signed out; borderless avatar + `@handle` in the user's chosen Forum color when signed in, opening an anchored mini popout), replaced the generic header face with canonical `errl-face-2.svg`, removed redundant avatar rings across header/popout/Phone, tucked Site Display Style (`Rainbow` / `Mono` / `Neon`) into a collapsed footer at the bottom of the Browse drawer and the bottom of Phone `HUD`, clarified Phone Cloud Backup (`⬆ Back up` / `⬇ Restore`) and separate `Edit Errl` / `Edit Forum Avatar ↗` + directional face copy actions, upgraded the Phone top-left handle to a flipped expand arrow / draggable 4-way move crosshair, added **Idle Auto Zen (~60s)** on `/` with instant wake on mouse/key input, replaced the bottom-left Comfort pill with a ghosted neon mini wheelchair icon + `Open Phone Settings →` jump, fixed the reduced-motion off-center `.errl-wrapper` transform bug and stray boot-time status text, and updated Dev tab Snapshot/Export/Import/Reset + added a live **Ecosystem & Sync** status readout.

10. **Errl Phone Simplification, Compact Stretch-to-Any-Size Frame, Play/Advanced Switcher & Real-Site Mini Previews (Dec 20, 2026)** — simplified the Errl Phone back to its compact unobtrusive default footprint (`270×432` on desktop, `200×320` base × user scale) while keeping 100% of original tabs, controls, and resets accessible (`src/index.html`, `src/apps/landing/scripts/portal-app.js`, `src/apps/landing/styles/styles.css`):
    - **Play vs. Advanced Word-Tab Switcher:** Replaced the top tab rows and experimental app-icon grid with a single compact Forum-adapted `.phone-tabs-pill` bottom switcher featuring a gliding `#phoneDockIndicator` — **Play** (`Home | Errl | Bubbles | Scene | Pin | Adv ▴`) and expandable **Advanced** (`HUD | BG | Hue | Nav | GL | Dev`) — with `↶ Undo` / `Redo ↷` pinned directly above it.
    - **Drag-to-Stretch Resize:** Added a subtle top-left corner resize handle (`#phoneResizeHandle`) so users can stretch the phone freely to any width/height (up to `720×880`, persisted in `errl_phone_custom_rect_v1`, double-click or adjust HUD Panel Size to reset) while all cards, sliders, dock indicator, and `#pinWidgetFrame` flex smoothly without clipping.
    - **Real-Site Mini Preview Windows:** Captured 7 real cropped screenshots of the live portal (`public/phone-previews/{errl,rb,scene,bg,hue,nav,glb}.jpg`) and placed a compact `.phone-preview-strip` inside each visual settings tab to show the exact layer being controlled.
    - **Pin Designer & Forum Line-Item Polish:** Collapsed `#pinTourBanner` behind `?` by default and gave `#pinWidgetFrame` full flex room so Mini Errl Designer (`Inject`, `Save`, `Reset`, `Larger ⤢`, canvas + instructions) renders completely unclipped even at compact size; applied calm Forum `.list-item` surfaces (`rgba(4,16,23,0.74)` cards, `rgba(22,58,74,0.72)` hairlines).

11. **Errl Phone Visual & Interaction Polish — Top Chrome, Hover-Glide Switcher, Color-Coded Sliders & Bulletproof Tab Resets (Dec 20, 2026 — commits `e11941b`, `44ca654`, `b5b6a1b`)** — refined the Errl Phone after live Safari visual audits:
    - **Top Chrome Above User Bar & Rainbow-Bar Drag:** Nestled corner-rounded **Stretch (`↖↘`)** and **Close (`×`)** buttons above `#phone-profile-strip` with `#phone-vibe-bar` centered between them; retired the separate move icon so `#phone-profile-strip` spans full width cleanly (fixing Safari oval clipping on the expanded Account dropdown). Touching/dragging `#phone-vibe-bar` moves the phone freely at its exact current size (no scale jump; double-click to dock), and dragging `#phoneResizeHandle` now keeps the bottom-right corner anchored when floating so it always stretches in the exact direction pulled.
    - **Unified ≤2× Expanding Neon Switcher with Hover-Glide:** Nested the Advanced row (`HUD | BG | Hue | Nav | GL | Dev`) inside `.phone-tabs-pill` (`33px → 63px`, `1.91×` height) and added smooth `pointermove`/`pointerleave` hover-glide + cross-row color-morphing glow on `#phoneDockIndicator`.
    - **Per-Tab Gradient Sliders & White Glowing Thumbs:** Restored glowing `14px` white ball slider thumbs with tasteful per-tab gradient tracks (Home/Errl magenta-cyan-lime, Bubbles cyan-violet-pink, Scene cyan-lime, BG/GL sky-mint, Nav coral-violet-cyan, Hue full rainbow + violet-cyan, Mono grayscale fallback) and fixed the Safari white strip in `designer.html` for the Larger View Pin modal.
    - **Tab Resets & Home Quick Guide:** Fixed a scope bug in `applyRepoTabReset` (`RESET_TAB_LABELS`), copied `errl-defaults.json` into `src/apps/landing/config/` plus added an inline `BUILTIN_REPO_DEFAULTS` fallback in `portal-app.js` so every `Reset [Tab] tab` button reliably restores Atmospheric defaults and syncs Home proxies; added Home tab reassurance copy + `?` quick guide drawer (`#phoneHomeHelpBtn` / `#phoneHomeGuide`).
    - **Always-Colored Neon Tab Labels & Slider Bounds Audit (Dec 21, 2026):** Kept all 12 Play/Advanced tab labels glowing in distinct Neon/Errl palette colors even when inactive (separating `Home` cyan `#34e1ff` from `Errl` purple `#a855ff`, with `#phoneDockIndicator` only circling the active or hovered tab), replaced the confusing `135%` Phone Size readout with `Compact` / `Default` / `Large` / `Custom` (`1.1–1.65` safe scale, `230×330`–`540×720` stretch clamp), and tightened min/max bounds across Errl, Nav, Rising Bubbles, GL Particles, BG Wave, Scene, and Hue Saturation sliders so none can clip or overwhelm the portal. Verified via visual audit screenshots, 8/8 Errl Phone Playwright tests, and live deployment to `https://errl.wtf/`.
    - **Errl Designer Live Preview Stroke Scaling & Controls Audit (Dec 21, 2026):** Removed `vector-effect="non-scaling-stroke"` from Errl Designer's mold/exports and normalized strokes to proportional user-space units (in both `errl-designer.html` and `errl-design-sync.mjs`) so Live Preview (`155px` Portal Home, `46px`/`28px` Forum avatars, corner orb) and published avatars scale cleanly without smashing the face; scoped Plating & Outlines swatches to the selected region (`state.strokes`, respecting `All` and **Link both eyes + mouth**); fixed Glitter Style overlay cleanup, Preset undo checkpoints (`#presetsRow`), context-menu UI sync, and `placeInto()` single-path stroke attributes.

---

## Frozen / legacy (not part of default landing scene)

| Area | Notes |
|------|-------|
| Metaball nav & `/fx/metaball-lab/` | Archived to `archive/cleanup-20261210/metaball/`; `/fx/metaball-lab/*` redirects 301 to `/studio/` |
| `src/apps/designer/` | Legacy standalone designer app — excluded from default `portal:build`; `/designer` redirects to `/studio/` |
| `archive/legacy/`, `archive/legacy-portal-pages-backup/` | Old HTML pages — reference only |

---

## Known gaps

| Item | Priority | Location |
|------|----------|----------|
| Paper.js utilities are placeholders | High (designer) | `src/shared/utils/paper.ts` |
| Keyboard shortcuts hook incomplete | High (designer) | `src/shared/hooks/index.ts` |
| Lazy-load Three/R3F chunk (~1.1MB metaball) | Medium | `MetaballNavCanvas.tsx` |
| Static pages beyond About/Gallery/Studio still use old nav label markup | Low | `src/apps/static/pages/**` |

Details: [internal/implementation/audit-incomplete-tasks.md](./internal/implementation/audit-incomplete-tasks.md)

---

## Build, test & deploy

```bash
npm run portal:dev       # Local Vite (127.0.0.1:5174)
npm run typecheck
npm run portal:test      # Playwright: prewarm, unlock, gallery, site-health (49 tests)
npm run portal:build     # Production dist/
npm run portal:deploy    # Build + wrangler → errl.wtf (Cloudflare Pages)
```

**Production domain:** [https://errl.wtf/](https://errl.wtf/) — see [deployment/cloudflare-setup.md](./deployment/cloudflare-setup.md).

---

## Documentation map

| Doc | Role |
|-----|------|
| **This file** | North star — routes, active work, legacy, gaps |
| [reference/portal-seamless-ux.md](./reference/portal-seamless-ux.md) | **July 2026 UX fix reference + deploy checklist** |
| [cinematic-scene-master-plan.md](./cinematic-scene-master-plan.md) | Landing scene audit + roadmap |
| [reference/errl-phone-capabilities.md](./reference/errl-phone-capabilities.md) | Phone tabs, layers, unlock gestures |
| [deployment/cloudflare-setup.md](./deployment/cloudflare-setup.md) | Deploy to errl.wtf |
| [active/README.md](./active/README.md) | Index of current docs |

---

## Repo layout

```
src/apps/
  landing/    ← cinematic scene (primary product)
  studio/     ← React studio (vite.studio.config.ts)
  designer/   ← design tool
  gallery/    ← gallery app
  static/     ← HTML pages (about, gallery, studio, …)
public/       ← _headers, _redirects (deployed with dist)
docs/         ← you are here
tests/        ← Playwright
tools/portal/ ← deploy-pages.sh, doctor scripts
```
