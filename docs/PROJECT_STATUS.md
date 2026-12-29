# Errl Portal — Project Status

**Last updated:** 2026-12-29
**Purpose:** Single entry point for what is live, what changed recently, and what is left to do.
**Companion repo:** [Extrepa/forum](https://github.com/Extrepa/forum) (`https://forum.errl.wtf/`) — accounts/SSO, community rooms, messaging, notifications, Avatar Studio, **Themes & UI**, Cloud Errls (`0086` / `?design=<id>`), and D1 cloud sync. (Cross-site contracts & Dev Update CLI live in workspace-root `AGENTS.md` and `tools/dev-update/cli.mjs`.)

---

## Live routes (product spine)

Built by `vite build` from `src/` and deployed to [https://errl.wtf/](https://errl.wtf/).

| Route | What it is | Code |
|-------|------------|------|
| `/` | Classic DOM bubble landing (Errl + orbiting DOM nav bubbles + Rising Bubbles + Errl Phone). Phone is hidden until unlocked (double-tap / long-press) or `?dev=1`. | `src/index.html`, `src/apps/landing/` |
| `/?dev=1` | Phone available immediately without the unlock gesture | `src/apps/landing/scripts/dev-phone-unlock.js` |
| `/?zen=1` | Zen Mode — hides nav bubbles to watch Errl & rising bubbles (`Esc` or `Zen · Show Nav` pill exits) | `boot-shell.js`, `portal-app.js` |
| `/forum/` | Launchpad linking to live `https://forum.errl.wtf/` | `src/apps/static/pages/forum/` |
| `/gallery/` | Gallery app: grid / orbit / circles views, collections, lightbox, downloads, Floating Hall | `src/apps/gallery/`, `src/apps/static/pages/gallery/` |
| `/about/` | 7-band About page (Errl lore, origin, acronym, journey/people, archive, Extrepa) + Lenis scroll | `src/apps/static/pages/about/`, `src/apps/static/content/about-content.mjs` |
| `/about/between-the-glow/`, `/about/meaningful-object/` | Readable primary-source archive pages for the two original Errl college papers | `src/apps/static/pages/about/*/` |
| `/assets/` | **Element Vault** — reusable site elements (loaders, Head Coin v4, Errl UI components, CSS UI primitives) | `src/apps/static/pages/assets/` |
| `/assets/errl-head-coin-v4/`, `/assets/errl-face-popout/`, `/assets/walking-errl/`, `/assets/errl-shatter-loader/` | Standalone reusable element pages | `src/apps/static/pages/assets/*/` |
| `/studio/` | Studio hub — Interactive Tools & Toys + Site Elements & Lab Vault | `src/apps/static/pages/studio/` |
| `/studio/limewire-simulator/`, `/studio/bubble-blitz/` | Standalone studio toys | `src/apps/static/pages/studio/*/` |
| `/studio/pin-widget/ErrlPin.Widget/designer` | Pin widget designer | `src/apps/static/pages/studio/pin-widget/` |
| `/errl-designer/` | Unified **Errl Designer** (Full / Face modes, presets, live preview) — also target of retired `/studio/svg-colorer/`, `/pin-designer/` redirects. Stage left, controls right at every width (incl. the pin widget's Split mode and region panel) | `src/apps/static/pages/errl-designer/` |
| `/design/` | Studio tool handoff page | `src/apps/static/pages/design/` |
| `/fx/hue-examples.html` | Hue / color effect playground | `src/apps/landing/fx/hue-examples.html` |

Retired routes redirect in `public/_redirects`: `/designer` → `/studio/` (302), `/studio/svg-colorer/` and `/pin-designer/` → `/errl-designer/` (301), `/studio/math-lab/`, `/studio/shape-madness/`, `/fx/metaball-lab/` → `/studio/` (301).

**Quick verify:** [reference/runtime-global-api.md](./reference/runtime-global-api.md), [reference/errl-phone-capabilities.md](./reference/errl-phone-capabilities.md), and `npm run portal:test`.

---

## Active work (December 2026)

1. **Classic DOM landing + Phone-gated Scene controls** — `PORTAL_LAYOUT_VERSION = 3` makes classic DOM bubble nav the sole shipped nav mode and enters the main scene immediately (no ENTER gate). Arrival / Transition scene islands are opt-in via `?intro=1`; stale stored Metaball settings are coerced back to DOM on load.
2. **Errl Phone polish (Dec 20–22, commit `7eb9db7` and predecessors)** — compact default footprint (`270×432` desktop, `200×320` base on mobile) with 100% of tabs and controls intact:
   - **Play / Advanced switcher:** single `.phone-tabs-pill` bottom switcher with gliding `#phoneDockIndicator` — Play (`Home | Errl | Bubbles | Scene | Pin | Adv ▴`) and expandable Advanced (`HUD | BG | Hue | Nav | GL | Dev`) — with `Undo` / `Redo` pinned above it.
   - **Drag-to-stretch resize:** `#phoneResizeHandle` stretches the phone up to `720×880`, persisted in `errl_phone_custom_rect_v1`; double-click or Panel Size resets.
   - **Real-site preview strip:** cropped screenshots in `public/phone-previews/*.jpg` inside each visual tab.
   - **Hover-glide switcher, per-tab gradient sliders, bulletproof tab resets:** scope bug fixed in `applyRepoTabReset`; `errl-defaults.json` copied into `src/apps/landing/config/` plus `BUILTIN_REPO_DEFAULTS` fallback; every `Reset [Tab]` restores Atmospheric defaults.
   - **Border FX experiment:** opt-in phone border effects (Diffraction, Gradient Jumper, Static Noise, Bubble Snake, Audio Wave) in HUD → Border FX, stored in `errl_phone_border_fx_v2` — see [reference/border-fx-experiments.md](./reference/border-fx-experiments.md).
   - **Bubble modes & gallery orbit fix:** Rising Bubbles Ambient / Drag & Fling / Pop modes; mobile drawer/studio polish; saved scene presets.
3. **Unified Errl account & Forum cohesion (Dec 10)** — cross-subdomain session/theme sync (`errl-session.mjs`, `errl-mood-themes.mjs`), Browse Mega-Drawer Account Hub, Errl Phone Profile Strip + D1 cloud sync (`/api/account/portal-state`), Forum-matched backdrops, and two-way Errl ↔ Avatar sync (`errl-design-sync.mjs`) across Phone, Errl Designer, Pin Designer, and Face Designer.
4. **Metaball retirement & Atmospheric default (Dec 10)** — Metaball nav, Metaball Lab, and their shader/controls were retired to the local archive; `/fx/metaball-lab/*` redirects to `/studio/`. Atmospheric (DOM) became the default preset; Comfort & Accessibility popover added (`Alt+M`, `prefers-reduced-motion` auto-init, composed filters).
5. **Ecosystem & seamlessness upgrades (Dec 6–9)** — shared `<dialog>` Browse mega-drawer across pages, live Forum Pulse + identity pill, Gallery cross-collection search & `?album=&item=` deep links, shareable `#preset=` links, Zen Mode, Undo/Redo history, self-hosted PixiJS (`/vendor/pixi.min.js`), security headers (`public/_headers`) and `/.well-known/security.txt`.
6. **Repo cleanup (Dec 23)** — removed the retired React Studio (`src/apps/studio/`), frozen legacy Designer (`src/apps/designer/`), and placeholder Chatbot (`src/apps/chatbot/`); untracked local-only archive/logs (`archive/`, `05-Logs/`, `docs/archive/`, `docs/internal/`); trimmed dead shared code, broken scripts, duplicate assets, and unused dependencies; refreshed docs. See [REFACTOR_CLEANUP_PLAN.md](./REFACTOR_CLEANUP_PLAN.md).
7. **Errl Designer left-to-right layout (Dec 23, commit `589e2f1`, deployed to errl.wtf)** — stage on the left, controls on the right at every width, in both the full Designer (`src/apps/static/pages/errl-designer/errl-designer.html`) and the pin widget (`src/apps/static/pages/studio/pin-widget/ErrlPin.Widget/designer.html`, incl. the Errl Phone's Mini Designer and its Larger modal): pin Split stays side-by-side on phones and its region panel is a right-hand sheet; the desktop splitter drag was inverted for the right-hand panel, and Split now opens the panel on first click (computed-style check). Below 360px the pin widget stacks again (no room for both). Covered by `tests/designer-mobile-layout.spec.ts` (53-test suite).
8. **AI-ergonomics & modular refactor (Dec 24, branches `refactor/ai-ergonomics-2026-12` & `refactor/portal-app-split-2`)** — added [PORTAL_MAP.md](./PORTAL_MAP.md) (linked first in `AGENTS.md`), `data-ui-part` semantic anchors across landing/Phone/drawer/Designer, the dev-only `?inspect=1` badge overlay (`portal-ui-inspector.mjs`), and `npm run portal:map-shots` (`tools/portal/capture-portal-maps.mjs`). Centralized CSS z-index/geometry tokens in `errlDesignSystem.css` and JS keys/events/defaults in `src/apps/landing/scripts/portal-constants.js` (removing the duplicate inline `BUILTIN_REPO_DEFAULTS` copy). Split `errlPortalHeader.css` (3,045 → 5 files in `header/`), landing `styles.css` (4,089 → 7 files in `landing/`), `src/index.html` (2,347 → 1,026 lines), `errl-designer.html` (2,615 → 428 lines + `.css`/`.js`), extracted Vite plugins to `vite/plugins/`, and reduced `portal-app.js` across passes 1–3 (5,982 → ~1,358 lines) into `phone/` (`state-bundle.js`, `history.js`, `phone-ui.js`, `presets.js`, `debug-harness.js`, `tab-resets.js`) and `landing/` (`nav-orbit.js`, `nav-audio.js`, `nav-skins.js`, `classic-goo.js`, `rising-bubbles-controls.js`, `zen-mode.js`, `comfort-a11y.js`).
9. **Errl Designer selection, copy/layers, flips & Library modal (Dec 24)** — added crisp `#selection-overlay` dashed bounding boxes, corner handles, hover outlines, and label badges on stage (cyan primary, magenta multi-select) with reliable threshold-based click/drag/pan disambiguation. Added part duplication (`⌘/Ctrl+D`, `C`/`V`, quick bar, context menu) backed by `extraParts` and a **Pieces** tracker (z-order `↑`/`↓`, visibility toggle, duplicate, delete, drag & arrow-key nudge). Added whole-Errl (`↔`/`↕`) and per-part (`↔`/`↕`, scale, rotate) flip & transform controls. Restored the missing **Library** UI as a native `<dialog>` with live SVG thumbnails (`Rename`, `Delete`, `Load`, built-in examples) and replaced `prompt()` Save Design with a `<dialog>` preview modal, saved-count badge, and floating toast with `Open Library` action (v2 snapshots, backward-compatible with v1 `dataUrl` entries). Covered by `tests/errl-designer-features.spec.ts`.
10. **Bubble Lab integration — Portal Home (`/`) (Dec 25, branch `feat/bubble-lab-integration`)** — bumped desktop default Errl Phone footprint to `~338×540px` (`250×400` base × `1.35`, compact mobile preserved), added reusable progressive-reveal primitives (`slider-anim.js`, `bubble-swatches.js`, `phone-reveal-ui.js`, `phone-reveal.css`, conditional `#phoneAnimBar`), and upgraded HUD `Site Style` to Forum-matched circular theme swatches. Unified Rising Bubbles on **Bubble Lab 2D** directly on `#riseBubbles` with depth-split foreground layer `#riseBubblesFront` (`depth >= 0.68` floats in front of Errl; retired `rise-bubbles-three.js`, dropping the 736 kB Three.js chunk from landing): 12 palettes, 8 shapes, 8 blendable fills incl. cached **face-only** `errl-face-2.svg` / custom extracted face / opt-in Community Avatars via `GET /api/public/pulse`, 4 finishes, 4 blend modes, 5 interaction modes, 4 backdrops + `Portal Default`, 6 Curated Mixes, Shuffle, Pick/Pin/Clone/Delete, Errl boop ripple. Added 5 Nav Bubble layout modes (`Orbital Drift` default, `Lava Lamp`, `Mercury Tides` analytic pooled SVG bridges behind Errl, `Buoyant Constellation`, `Whirlpool Vortex`), `Mode | Look | Orbs` sub-tabs, palette/finish styling, grab-and-hold drag-and-spring-back physics (`draggable="false"`, 200ms hold / 7px drag threshold), and per-orb overrides driving the real `<a class="bubble menuOrb">` elements. Consolidated Errl Phone to **Option B** (Play: `Home | Bubbles | Nav | Errl | Pin | More ▴`; More: `Scene | BG & FX (Backdrop | Color | GL) | Prefs | Dev`), fixed concentric tab-switcher pill alignment, stripped dead legacy Three.js controls from `Bubbles`, and retired the unused Arrival intro scene (`?intro=1`, `ArrivalPhase.tsx`, `TransitionPhase.tsx`, `#scenePreviewIntro`). Completed a performance pass eliminating slider listener leaks, 60fps Phone DOM rebuilds, `ctx.shadowBlur`, moving `backdrop-filter`, per-frame SVG `innerHTML` reparsing, and orbit layout thrashing.
11. **Bubble avoidance, compact Phone action bar, Nav spacing/contrast, Skins grid, Dev refresh & Admin global defaults (Dec 25)** — Rising Bubbles now stay strictly on `#riseBubbles` behind Errl (`#riseBubblesFront` kept cleared/hidden) and smoothly deflect around Errl's silhouette ellipse. Replaced the two-button Undo/Redo row and duplicate per-tab resets with a compact 1-line bottom bar (`Undo | Redo | Reset | Save | ★ Default | ↑` tucked under the scrollbar) and flattened heavy pill buttons across Phone tabs. Removed default Nav Mode `Pair with …` buttons (now gated under Dev), made Nav layout labels/copy mode-aware with a new **Spacing** slider across all 5 modes, and added luminance-aware **Label Text** (`Auto | Light | Dark`) contrast across Orb Palettes/Finishes. Streamlined **Bubble Skins & Custom Upload** into a 7-item swatch grid (all 6 built-in skins + Random), target chip bar, styled upload button, and auto-clear on palette selection. Refreshed the **Dev** tab with live diagnostics (Nav mode/spacing, Bubble Lab, Default source, viewport/DPR), live UI Inspector toggle (`window.errlUiInspector`), Perf-Safe/layer/DPR controls, and Admin Global Site Default publish/revert backed by `/api/portal/presets` (`kind: 'site_default'`, forum branch `feat/portal-site-default`).
12. **Rising Bubbles control audit, multi-style mixing, hover safety & 10px font floor (Dec 25)** — Restored lost Rising Bubbles controls from previous build (`wobbleFreq`, `minSize`, `maxSize`, `sizePulseHz`, `jumboPct`, `jumboScale`, `attract`/`attractIntensity`, `ripples`/`rippleIntensity`, and `errl:rb-pop` audio/shard burst dispatch) inside **Pointer & Ripples** and **Spawn Shaping & Jumbo** accordions, plus custom **Label text** and per-orb **Palette override** in Nav Orbs. Added `Mix: On/Off` multi-select mixing and per-section `Shuffle` controls across Bubbles (`Palettes`, `Interior Fill`, `Bubble Shape`, `Finish & Layer Blend`, plus `Backdrop`/`Layer Blend`/`Fine Tuning` shuffle) and Nav (`Orb Palette`, `Optical Finish`). Removed destructive `scale(1.05)` from `.panel-section button:hover` in favor of clipped-safe micro-lift on swatch/skin cards (disabled under `reduced-motion`), enforced `overflow-x: hidden !important` on `#errlPanel .panel-content-wrapper`, and raised sub-`10px` font sizes inside `#errlPanel` to a `>= 10px` floor. Live browser visual testing at `1440×900` and `390×844` verified all tabs and caught/fixed four issues: passed `loadRepoDefaults` into `initTabResets` (fixing a `ReferenceError` on the bottom bar `Reset` button), wrapped swatch/mode card subtitles so text no longer clips mid-character, wired live summary updates for **Spawn Shaping & Jumbo** and **Pointer & Ripples** accordions, and added a `resize` listener for the Dev tab `Viewport` diagnostic.
13. **Errl Phone comprehensive overhaul (Dec 26)** — Implemented true **Draft-until-Save** state management (`setBundle(..., { persist: false })`, `commitBundleToStorage`, `isBundleDirty`, `.is-dirty` glow on `#phoneQuickSaveBtn`) so unsaved tweaks to sliders, presets, skins, and Border FX revert cleanly on reload. Renamed the `Pin` tab to **`Paint`** (`data-tab="paint"`, keeping `pin` alias for compatibility). Removed redundant arrowed `.phone-tab-bridge` bars and obsolete `Bubble Lab 2D` header labeling. Reworked **Home / Quick Play** with all 5 real Bubble Lab modes (`Ambient`, `Fling & Pop`, `Repel`, `Zero-G`, `Oil Rain`), live Bubbles slider synced directly to `window.errlBubbleLab`, and dynamic global presets *(Explore grid subsequently replaced in item 14 below)*. Reworked **`#phoneProfileTray`** with Forum-matched role badges (`Drip Warden` / `Drip Guardian` / `Drip Nomad` / `Driplet`), inline **Alerts**, **Updates**, **Quick Docs**, and **Admin Site Default** controls. Upgraded **Scene** presets to v2 full-scene snapshots with per-section scope toggles (`Bubbles`, `Nav`, `Errl`, `BG & FX`), descriptions, update/delete actions, and `?scenePreset=<slug>` deep-links. Fixed **Scroll Orbit** across all 5 nav modes using continuous unwrapped turns in `scrollBridge.ts` (removing the blocked `.errl-scroll-runway` + Lenis driver). Fixed **Dev** panel session/role detection, replaced obsolete `Design Nav` with `BG Particles`, synced layer/vignette/orbs/DPR toggles (incl. `#riseBubbles` DPR cap), and added an offline local `<canvas>` compositor for PNG capture. Added a gentle configurable **Avoid Errl** toggle + **Avoid Strength** slider (`0.35×` default, cushioned lateral drift without hard snap/piling) inside **Bubbles → Motion → Pointer, Ripples & Errl**, and slowed the default bubble rise speed to **`0.45×`**.
14. **Mobile & desktop UI overhaul, presets cohesion & compact Paint (Dec 26)** —
    - **Element Vault (`/assets/`):** Replaced the 4 wrapping category filter pills with a single compact `#vaultCatTrigger` / `#vaultCatMenu` dropdown showing per-category counts. Tightened hero and controls spacing (`75px` mobile hero, `34px` desktop controls) and fixed `.errl-static-page h1` specificity so typography scales down cleanly on mobile (`20.28px` `h1`) and up on desktop (`33.6px` `h1`).
    - **Errl Phone Home tab:** Removed duplicate `.phone-home__explore` link cards (site navigation lives on the orbiting nav bubbles) and reordered Home to **Explanation first → Quick Play controls → Go Deeper** (with compact `data-jump-tab` Phone lab chips).
    - **Presets, Curated Mixes & Dev panel cohesion:** Updated `SCENE_PRESETS.atmospheric` to reflect the current modern look (**Lava Lamp** nav + **Soap Pearl** spheres, count `31`) and `SCENE_PRESETS.portal` (**Portal Classic**) to restore the classic look (**Orbital** nav + **Soap Pearl** oil halos + shimmer backdrop). Added preset scope badge, Dev hidden-layer conflict warning with 1-click `Show layers`, Curated Mix side-effect tags + persistent inline revert notice (`Keep prev backdrop`), and clarified Dev `Pair Style` feedback and hidden-layer diagnostics.
    - **Mobile Paint Errl:** Added `?compact=1` embedded mode to the inline Phone Paint iframe (`src="/studio/pin-widget/ErrlPin.Widget/designer.html?compact=1"`), giving mobile a slim topbar, hidden `#tip`, single-row region chips, bottom-sheet `.ctx` drawer, and a taller SVG stage (`144.8 × 187px` at `390×844`, up from `40.8 × 53px`) while preserving `Larger ⤢`, `Split`, and `Full ↗`.
    - **Desktop Errl Phone typography lift:** Added `@media (min-width: 641px)` readability rules in `phone-modern-and-zen.css` lifting sub-`11px` text (`6.8px–10px`) up to comfortable desktop sizes (`panel: 12.5px`, `buttons: 11.5px`, `card titles/tabs: 11px`, `profile tray/hints: 10.5px`).
    - **Tests updated:** Updated `tests/portal-upgrades.spec.ts` (Home tab order, zero Explore cards) and `tests/site-health.spec.ts` (`#vaultCatTrigger` dropdown).
15. **Small-screen & touch scroll-safe slider lock (Dec 26)** — Added `src/apps/landing/scripts/phone/mobile-slider-lock.js` (active on `(max-width: 640px), (pointer: coarse)`, opt-out stored in `errl_phone_mobile_slider_lock_v1`) to prevent accidental slider scrubs while scrolling Errl Phone on mobile. Sliders lock by default with `pointer-events: none` and unlock per whole section via either the header/bar `🔒 Edit` pill or a clean tap (`<= 8px` move, `< 350ms`) on a slider row, auto-relocking on `🔓 Done`, tab/subtab switch, minimize, accordion collapse, or scrolling away. Added the mobile-only `Lock controls while scrolling` toggle + inline explanation (`#errlPhoneMobileSliderLock`, excluded from `bundle.ui` in `snapshotUiControls()`), increased mobile bottom scroll padding (`padding: 4px 3px 26px` at `<= 640px`), and added Playwright coverage in `tests/portal-upgrades.spec.ts`.
16. **Mobile polish, Browse parity, Bubble Snake smoothness & public Spot a Bug (Dec 29 — deployed to errl.wtf)** —
    - **Browse drawer close/re-render fixes:** Fixed a detached-node bug where clicking controls that re-rendered `innerHTML` inside the drawer triggered outside-click close (`target.isConnected` guard in `portal-browse-drawer.mjs`), and added a `260ms` `closeFallbackTimer` fallback so closing via `✕` or backdrop tap always completes even with Border FX / Bubble Snake active.
    - **Header centering:** Updated `.errl-header` in `header-bar.css` to `display: flex; align-items: center;` (`min-height: 48px` desktop / `42px` mobile, `.errl-header-content { width: 100%; }`) removing bottom dead space above the glowing divider.
    - **Bubble Snake overhaul & drawer clipping fix:** Defaulted `snakeGrowthMode` to `'manual'` (`25%` fill; removed `session60m`/`siteTime` modes, keeping `Manual`, `24h Clock`, `60s Cycle`) and default `snakeTargets` to `drawer` only; hid rail and used `6px` outer rim inset on Viewport target; kept drawer Bubble Snake & Audio Wave layers strictly inside `.errl-browse-drawer__sheet` (`inset: 0; overflow: hidden`); switched to smooth frame-paced rAF (`32ms` mobile / `16ms` desktop, `18` mobile / `26` desktop dot cap).
    - **Browse → Style parity & scroll-lock guard:** Added Forum-matched Border FX mini frame swatches (`.errl-border-chip-row`, Safari-safe CSS static speckle), mobile/touch scroll-lock guard (`🔒 Style controls locked | Edit`, auto-relock on close, `errl_mobile_slider_lock_v1`), `Lock controls while scrolling` toggle, and opt-in `Customize Portal separately` toggle (`errl_site_style_isolated_v1`, OFF by default so cross-site cookie sync stays on).
    - **Friendly public Spot a Bug modal:** Reworked `portal-spot-a-bug.mjs` with welcoming copy, plain-English `Pick Element` / `Capture Screenshot` tool cards, admin/nomad/`?debug=1`/`?inspect=1`-only `Toggle UI Map`, collapsed `<details>` for auto-collected technical details, and a note that direct team submission is coming next.
16. **Errl Phone Quick Play descriptions, full-card mobile lock, Browse Drawer color parity & cloud Errl Designer sync (Dec 27)** — Added Quick Play sub-headers (`Rising Bubbles · Mouse / Touch Reactivity`, `Portal Look · Nav Bubbles & Stage`) and live dynamic descriptions (`#phoneHomeBubbleModeDesc`, `#phoneHomePresetDesc`) in `src/index.html`, `phone-ui.js`, and `phone-controls.css`. Upgraded `mobile-slider-lock.js` and `phone-reveal.css` to lock all controls inside a card (mode/preset buttons, sliders, checkboxes) until unlocked via `🔒 Edit` or clean tap (Option A). Added matching per-item `--nav-item-accent` tokens and colored open-fold reveals (with Mono/Neon overrides) in `portal-browse-drawer.mjs` and `browse-drawer.css`. Added cloud Errl Designer library sync (`listCloudErrlDesigns`, `getCloudErrlDesign`, `saveCloudErrlDesign`, `renameCloudErrlDesign`, `deleteCloudErrlDesign` in `errl-session.mjs`; merged Library modal, `asset.cloudUrl` thumbnails, and `?design=<id>` deep-link loading in `errl-designer.js`). Streamlined `#phoneProfileTray` (`phone-account-bridge.mjs`) to match the Forum Browse mini-card layout (role + `Sign out`, 3 equal-width `Profile`/`Messages`/`Account` chips, 4-tab `Alerts`/`Sync`/`Updates`/`?` bar with dedicated Cloud Backup & Forum Face Sync inside `Sync`), made the tray cleanly scrollable, and lifted Errl Phone typography and default footprint on both mobile (`min(94vw, 340px)`, `11.5–12.5px` floors) and desktop (`310×480` base, `12–13px` floors). Expanded `tests/portal-upgrades.spec.ts` and updated `tests/site-health.spec.ts` (60/60 Playwright tests passing).
17. **Ecosystem unification, subpage Bubble Lab, target-aware Border FX & Audio Wave, Changelog & Spot-a-Bug (Dec 29)** — Matched Portal subpage headers to Forum (`52px`/`46px`), changed the Browse trigger to a flat non-pill button, enlarged the corner Errl SVG (`32px`/`26px`), removed stray `@` prefixes before displayed usernames across Portal, expanded `Forum Rooms` by default with a zero-overlap push-up Style panel, extended Neon/FX styling to subpage cards, replaced duplicate Phone HUD `Site Style` with `#hudEcosystemStyle` bridge card, kept `/fx/hue-examples.html` synced (preserving `errl_fx_v1.bl`), and fixed `.errl-browse-item[hidden]` so signed-out `Nomads` stays hidden. Upgraded `portal-subpage-backdrop.mjs` to run the full **Bubble Lab 2D** engine (DPR cap `1.25`, mobile/desktop count caps, dialog-open pause, passive pointer gating) with compact `errl_fx_v1.bl` cookie sync (`serializeCompactBubbleLab` / `deserializeCompactBubbleLab`) and **Bubble Preset** + **Bubble Motion** controls in Browse → Style. Added `portal-border-fx-host.mjs` with per-target checkboxes (`Header`, `Cards`, `Drawer`, `Divider`, `Background`), Safari-safe SVG **Audio Wave** Border FX (`-16 -16` viewBox padding), animated `.errl-browse-group--community::before` drawer divider, and `errl_bfx_v1` cross-site cookie sync. Upgraded `portal-changelog.mjs` with structured Development Update summaries (#10–#13 + Dec 29) and added a one-tap guest `What's New` button (`#phoneGuestWhatsNewBtn`) on the signed-out Errl Phone bar. Added `portal-spot-a-bug.mjs` (`Alt+Shift+B`, role/`?debug=1`/`?inspect=1`-gated) with Element Picker, `getDisplayMedia` drag/resize screenshot crop, UI Map (`?inspect=1`) toggle, PII-safe auto-context/error buffer, Download PNG, and AI-ready Markdown report. Verified with `npm run typecheck`, `npm run portal:test` (60/60), and live Playwright checks on `/` and `/gallery/`.
18. **Live-feedback polish pass: public Spot-a-Bug icon, live drawer bubbles, custom selects, targetable Bubble Snake & simplified controls (Dec 29)** — Moved `Spot a Bug` out of `Admin & Nomads` into the Browse drawer footer directly beside `Changelog` as a compact custom inline SVG bug icon button (`.errl-browse-bug-btn`, 26×26) and opened access to all visitors (signed-in and signed-out) while preserving PII redaction (`portal-spot-a-bug.mjs`, `portal-browse-drawer.mjs`, `browse-drawer.css`). Excluded `#errl-browse-drawer` and `.mobile-nav-drawer` from `dialog[open]` pause checks in `bubble-lab-canvas.js` and `portal-border-fx-host.mjs` so bubbles and Bubble Snake keep animating live while tweaking controls. Removed `Bubble Preset` quick combos in favor of a collapsible `Background & Bubbles` accordion (`Motion`, `Form`, `Fill`, `Finish`, `Palette`, `Backdrop`, `Count`, `Speed`) powered by vanilla `.errl-pselect` custom dropdowns with upward auto-flip and hardened native `<select>` CSS fallback (`account-hub.css`). Added multi-target **Bubble Snake Orbit** (`Header`, `Cards`, `Drawer`, `Viewport` with 14px inset, `Orbit head`, `Speed`) synced with Forum via the `errl_bfx_v1` cookie `sk` field. Renamed the Browse drawer mini-account `Account ↗` chip to `Settings ↗`.

---

## Frozen / removed

| Area | State |
|------|-------|
| Legacy React `src/apps/studio/` | Removed from repo (git history). Static Studio pages remain under `src/apps/static/pages/studio/`. |
| Frozen React `src/apps/designer/` | Removed from repo (git history). Live Errl Designer is `src/apps/static/pages/errl-designer/`. |
| Placeholder `/chat` chatbot (`src/apps/chatbot/`) | Removed from repo (git history). |
| Metaball nav & `/fx/metaball-lab/` | Retired; archived copy kept only in the local untracked archive. Route redirects to `/studio/`. |
| `archive/`, `05-Logs/`, `docs/archive/`, `docs/internal/` | Kept on disk as local-only (gitignored) reference; not part of the repo. |

---

## Known gaps

| Item | Priority | Location |
|------|----------|----------|
| Remaining `portal-app.js` Phase 5 split (~1.3k lines left: bundle bootstrap, Hue bindings, export/import, auto-sync; `phone/{state-bundle,history,phone-ui,presets,debug-harness,tab-resets}.js`, `landing/{nav-orbit,nav-audio,nav-skins,classic-goo,rising-bubbles-controls,zen-mode,comfort-a11y}.js`, `index.html`, `errl-designer.html`, and CSS monoliths are extracted) | Low | `src/apps/landing/scripts/portal-app.js` |
| No unit-test runner; pure logic (defaults, presets, resize math) only covered by Playwright smoke | Medium | `tests/`, `package.json` |
| Gallery assets (315 files, ~208 MB) live in git; build is fine under the 25 MiB Cloudflare cap, but clones are heavy | Low | `src/shared/assets/legacy/gallery/` |
| `tests/` not included in `tsc --noEmit`; `src/apps/landing/fx/**` excluded from typecheck | Low | `tsconfig.json` |

---

## Build, test & deploy

```bash
npm install
npm run portal:dev       # Local Vite dev server (127.0.0.1:5174)
npm run typecheck        # tsc --noEmit
npm run portal:test      # Playwright (7 specs): scene-prewarm, phone-unlock, gallery, portal-upgrades, site-health, designer-mobile-layout, errl-designer-features
npm run portal:build     # Production dist/
npm run portal:deploy    # Build + wrangler → Cloudflare Pages project errl-portal
```

**Production domain:** [https://errl.wtf/](https://errl.wtf/) via Cloudflare Pages (`cloudflare/wrangler-action@v3`, Node 22 in CI). See [deployment/cloudflare-setup.md](./deployment/cloudflare-setup.md).

---

## Documentation map

| Doc | Role |
|-----|------|
| **This file** | North star — routes, recent work, gaps, commands |
| [PORTAL_MAP.md](./PORTAL_MAP.md) | Visual-to-code UI map (`data-ui-part` anchors, exact files, `?inspect=1`) |
| [AI_EDITING_PLAYBOOK.md](./AI_EDITING_PLAYBOOK.md) | Copy-paste prompt starters, `?inspect=1` guide, and Forum contract checklist |
| [architecture.md](./architecture.md) | Current architecture, build entries, plugins |
| [REFACTOR_CLEANUP_PLAN.md](./REFACTOR_CLEANUP_PLAN.md) | Cleanup plan, decisions, remaining phases (5–6) |
| [reference/runtime-global-api.md](./reference/runtime-global-api.md) | `window.*` globals, events, storage keys, boot shell |
| [reference/errl-phone-capabilities.md](./reference/errl-phone-capabilities.md) | Errl Phone tabs, layers, gestures, tests |
| [reference/errl-designer-guide.md](./reference/errl-designer-guide.md) | Errl Designer modes, selection, layers, Library & Forum sync |
| [reference/studio-and-element-vault.md](./reference/studio-and-element-vault.md) | Studio Hub toys (Bubble Blitz, LimeWire, Pin Widget) & Element Vault |
| [reference/border-fx-experiments.md](./reference/border-fx-experiments.md) | Opt-in Border FX experiment |
| [reference/gallery-immersive-architecture.md](./reference/gallery-immersive-architecture.md) | Gallery views, Floating Hall, manifest, assets |
| [reference/portal-seamless-ux.md](./reference/portal-seamless-ux.md) | Landing/subpage UX notes & deploy checklist |
| [reference/portal-nav-and-design-visibility.md](./reference/portal-nav-and-design-visibility.md) | Design nav visibility flag + shared header |
| [reference/static-experiments.md](./reference/static-experiments.md) | Static pages built today + retired/redirected routes |
| [reference/effects-master-reference.md](./reference/effects-master-reference.md) | Effect → tab → control → file reference |
| [cinematic-scene-master-plan.md](./cinematic-scene-master-plan.md) | Current landing scene architecture + follow-ups |
| [deployment/cloudflare-setup.md](./deployment/cloudflare-setup.md) | Deploy to errl.wtf on Cloudflare Pages |
| [deployment/DEPLOYMENT_CHECKLIST.md](./deployment/DEPLOYMENT_CHECKLIST.md) | Pre/post deploy checklist |

Local-only history (untracked, not listed above): `archive/`, `05-Logs/`, `docs/archive/`, `docs/internal/`.

---

## Repo layout

```
src/
  index.html              ← landing page markup (Errl, nav orbit, Errl Phone)
  apps/
    landing/              ← landing scripts, styles, scene (React islands), fx, config
    gallery/              ← Gallery React app components
    static/
      pages/              ← static HTML pages (about, forum, gallery, assets, studio, errl-designer, design)
      content/            ← content modules for static pages
      app-legacy.js, dev/ ← static page legacy bridges
  shared/
    assets/               ← gallery images, portal/shared/studio assets
    scripts/              ← shared .mjs (session, browse drawer, nav visibility, design sync, …)
    styles/               ← errlDesignSystem.css, errlPortalHeader.css, errlStaticPage.css
    content/, devpanel/, types/
public/                   ← _headers, _redirects, favicon, vendor/pixi.min.js, phone-previews, legacy/
tests/                    ← Playwright specs
tools/portal/             ← deploy, backup, doctor, safety, checkpoint/rollback scripts
docs/                     ← this documentation set
```
