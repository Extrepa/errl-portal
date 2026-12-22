# Portal Notes - 2026-12-19 (About Page Rework & Paper Archive)

Rebuilt `/about/` around Errl's real origin story, community history, and Extrepa's creative outlook, replacing the old abstract / `vibe-coding` copy with a 7-band visual layout and two readable primary-source paper archive pages.

---

## 1. Seven-Band About Page (`src/apps/static/pages/about/index.html`, `src/apps/static/content/about-content.mjs`, `src/shared/scripts/static-content-renderers.mjs`)

- **Band 1 (Meet Errl):** 2-column hero pairing the canonical Errl SVG (`/shared/assets/portal/L4_Central/errl-body-with-limbs.svg`) in an iridescent oil-and-water radial aura with the full name pill (`Effervescent Remnant of Radical Liminality`) and conversational intro.
- **Band 2 (The Origin):** May 1, 2015 / Mayday Heyday / Outside Bend, Oregon story of the Nomads and Geoff's overhead projector oil-and-water discovery, pull-quote linking to *Between the Glow and the Gathering*, and a swappable photo slot (currently `Errl_3DRender_RaindbowVeins.png`).
- **Band 3 (The Name):** 4-card `.errl-neon-card` acronym grid (**E**ffervescent, **R**emnant, **R**adical, **L**iminality).
- **Band 4 (The Journey & The People):** 6 milestone cards (2015 projection, York Signs vinyl stickers, crocheted plushies / Kandi / digital / 3D prints, Emery's baby shower doll, glowing totem, Errl Hunt & Errl Camp at The Happening) plus a community callout crediting the Nomads, Geoff, Pat, GoonSquad, Down 'n' Dirty, and The Clubhouse, linking to public Forum sections (`lore-memories`, `art-nostalgia`, `events`).
- **Band 5 (The Archive):** 2x2 grid linking to both original college papers, Forum Lore & Memories (`https://forum.errl.wtf/lore-memories`), and `/gallery/`.
- **Band 6 (Behind the Drips):** Extrepa 2-column panel with a swappable photo slot (currently `3D Errl Based on OG.png`), conversational creator intro, quick links, and a brief, low-key footnote on tools and paid work (keeping AI peripheral and human creativity central for commercial work).
- **Band 7 (Where to Drift):** Updated 4-card explore grid (Forum, Gallery, Studio, Portal) finished with `Keep it weird. Keep it drippy. Keep it Errl.`

### Swappable Photo Slots (To Fill Later)
Marked with `PHOTO SLOT` comments in `src/apps/static/content/about-content.mjs`:
1. `origin.visual` (currently `/assets/legacy/gallery/renders-3d/Errl_3DRender_RaindbowVeins.png`) -> swap with real Mayday Heyday / overhead projection photos.
2. `extrepa.visual` (currently `/assets/legacy/gallery/renders-3d/3D Errl Based on OG.png`) -> swap with personal / studio / handmade Errl artifact photo.

---

## 2. Readable Paper Archive Pages (`vite.config.ts`)

Preserved both original college papers verbatim as dedicated static routes wired into `vite.config.ts`:
- `/about/between-the-glow/` (`src/apps/static/pages/about/between-the-glow/index.html`) - *Between the Glow and the Gathering* (Chriss Thompson / Extrepa, Oct 6, 2025, WR131)
- `/about/meaningful-object/` (`src/apps/static/pages/about/meaningful-object/index.html`) - *Meaningful Object Revision* (Chriss Thompson / Extrepa, Oct 4, 2025)

---

## 3. Verification & Deploy

- Added `/about/between-the-glow/` and `/about/meaningful-object/` to desktop and mobile checks in `tests/site-health.spec.ts`.
- `npm run typecheck` passed cleanly.
- `npx playwright test tests/site-health.spec.ts --grep "about"` passed 6/6 (desktop + mobile across `/about/` and both archive pages).
- `npm run portal:deploy` built and deployed to Cloudflare Pages (`https://errl.wtf/`).

---

## 4. Follow-Up Visual Polish (2026-12-21)

- **Fixed Safari background SVG glitch:** Replaced the 69KB Pin Designer `errl-body-with-limbs.svg` (whose internal `<animate>` filter + CSS `drop-shadow` leaked leg artifacts outside `.about-hero-visual` in Safari) with the starry 3D render (`Errl_3DRender_FullOfStars.png`), removed the duplicate `body.errl-about-bg::before` backdrop so `portal-subpage-backdrop.mjs` renders cleanly without z-fighting, and added `overflow: clip; contain: paint; isolation: isolate` on visual cards.
- **Full-viewport desktop Hero & scroll flow:** Sized `.about-hero` to `calc(100svh - 68px)` on desktop with quick-jump section pills and a `Scroll for the origin story ↓` cue (wired through Lenis smooth scroll) so Origin only enters once the user scrolls.
- **Condensed layout + expanded photo scrapbook:** Combined Origin and the compact 4-column `E · R · R · L` strip into a single cohesive desktop screen, tightened Journey milestones into a 3x2 grid, and added a 4-slot `Snapshots & Artifacts` scrapbook grid (`journey.photos.items` in `about-content.mjs`) ready for real gathering and artifact photos.
- **Verified desktop (`1440x900`) and mobile (`390x844`) visually + Playwright `site-health.spec.ts` (6/6 passed).**
