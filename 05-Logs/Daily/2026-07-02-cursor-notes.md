# Cursor notes — 2026-07-02

## Portal seamlessness UX fix (plan implementation)

### Shipped
- **Layout migration v2** — `PORTAL_LAYOUT_VERSION = 2` forces metaball; `public/_headers` no-cache for HTML
- **Scene prewarm** — Enter gated until nav snapped; `errl-scene-booting` on skipIntro
- **Mobile unlock** — double-tap (touch) / 800ms hold (mouse); config in `scene-defaults.json`
- **Metaball hits** — 44px touch targets, `--ready` after snap, coarse separation bump
- **Portal header** — larger tokens; F/A/G/S labels on About/Gallery/Studio/Design
- **Legacy phone** — removed `#errlPhoneHeader`; no cross-session position restore
- **Docs** — `docs/reference/portal-seamless-ux.md`, updated PROJECT_STATUS, master plan, phone capabilities, handoff, runtime API, cloudflare setup
- **Tests** — `npm run portal:test` (9/9 pass)

### Verification (2026-07-02)
```bash
npm run typecheck          # pass
npm run portal:build       # pass (~2.5s)
npm run portal:test        # 9/9 pass
```
- Click-through: arrival → Enter → About warp nav (Playwright)
- Layout migration: stale `dom` localStorage → metaball body class
- Phone unlock: pointer long-press unlocks panel
- Gallery: grid, circles, lightbox, collection picker

### Deploy to errl.wtf
```bash
npx wrangler login   # once
npm run portal:test
npm run portal:deploy
```
Post-deploy: hard refresh once if needed; migration runs client-side on first load.

### Known follow-ups
- Phone tab PNG assets referenced in CSS may 404 if not in repo (labels still show)
- Remaining static pages (pin-designer, assets, shape-madness) still use full nav label markup
