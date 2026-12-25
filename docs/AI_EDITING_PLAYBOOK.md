# AI Editing Playbook — Errl Portal & Forum

A quick, practical guide for making fast, low-token, low-risk changes across **Errl Portal** (`errl.wtf`) and **Errl Forum** (`forum.errl.wtf`). Keep this open whenever you start a new AI session.

---

## 1. Open the Right Folder First

- **Portal-only work:** open `/Users/extrepa/Projects/Errl_Portal/errl-portal`
- **Cross-site Portal + Forum work:** open `/Users/extrepa/Projects/Errl_Portal`

`AGENTS.md` already tells any AI to read [PORTAL_MAP.md](./PORTAL_MAP.md) first so it jumps straight to 1–2 small files instead of scanning the repo.

---

## 2. Grab the Exact Part Name in 2 Seconds (`?inspect=1`)

1. Start dev mode: `npm run portal:dev`
2. Add `?inspect=1` to any local URL:
   - `http://127.0.0.1:5174/?dev=1&inspect=1` (Landing + Errl Phone)
   - `http://127.0.0.1:5174/gallery/?inspect=1`
   - `http://127.0.0.1:5174/errl-designer/?inspect=1`
   - `http://127.0.0.1:5174/studio/?inspect=1`
3. **Click any neon badge** on screen to copy its `data-ui-part` name (e.g. `phone-dock`, `nav-orbit`, `errl-center`, `browse-account-hub`, `comfort-trigger`, `designer-app`).
4. Paste that name into one of the copy-paste prompts in Section 6 below.

> **Optional visual reference:** Run `npm run portal:map-shots` to save fresh annotated PNGs under `docs/reference/maps/` (gitignored; regenerate whenever you want).

---

## 3. Where Things Live Now

| What you want to change | Exact file(s) |
|---|---|
| **Global colors, glows, z-index layers, Phone/Header sizes** | `src/shared/styles/errlDesignSystem.css` (`--errl-*`, `--z-*`, `--errl-phone-*`) |
| **Storage keys, events, layout version, canonical defaults** | `src/apps/landing/scripts/portal-constants.js` & `src/apps/landing/config/errl-defaults.json` |
| **Landing (`/`) markup** | `src/index.html` (~1k lines, pure HTML) |
| **Landing (`/`) CSS** | `src/apps/landing/styles/landing/` (`stage-and-errl.css`, `nav-orbit.css`, `comfort-and-a11y.css`, `phone-shell.css`, `phone-controls.css`, `phone-modern-and-zen.css`, `colorizer-modal.css`) |
| **Errl Phone logic** | `src/apps/landing/scripts/phone/` (`state-bundle.js`, `history.js`, `phone-ui.js`, `presets.js`, `debug-harness.js`, `tab-resets.js`) |
| **Landing features** | `src/apps/landing/scripts/landing/` (`nav-orbit.js`, `nav-audio.js`, `nav-skins.js`, `classic-goo.js`, `rising-bubbles-controls.js`, `zen-mode.js`, `comfort-a11y.js`, `dev-log-viewer.js`, `landing-inline-bridge.js`, `landing-module-init.mjs`) |
| **Shared Header, Browse Drawer & Account Hub (all subpages)** | CSS: `src/shared/styles/header/` (`header-bar.css`, `warp-nav.css`, `browse-and-account-triggers.css`, `browse-drawer.css`, `account-hub.css`)<br>JS: `src/shared/scripts/` (`portal-browse-drawer.mjs`, `errl-session.mjs`, `portal-live-pulse.mjs`, `portal-nav-visibility.mjs`) |
| **Errl Designer (`/errl-designer/`)** | `src/apps/static/pages/errl-designer/` (`errl-designer.html`, `errl-designer.css`, `errl-designer.js`) |
| **Gallery (`/gallery/`)** | `src/apps/gallery/*.tsx` & `src/apps/gallery/gallery.css` |

Full visual-to-code index: [PORTAL_MAP.md](./PORTAL_MAP.md).

---

## 4. Portal ↔ Forum Shared Contracts (Do Not Break)

When a change touches both `errl.wtf` and `forum.errl.wtf`, keep these 4 contracts aligned:

1. **Backdrop FX Cookie (`errl_fx_v1`)** — Written by `syncCompactFxCookie()` in `src/apps/landing/scripts/phone/state-bundle.js` (`Domain=.errl.wtf`) and parsed by the Forum's `PortalBackdrop.js`. Keep its key schema (`h,s,b,he,vg,st,rb,rbm,rbs,rbd,rba,rbw,rbat,rbrip,rbh,pr`) identical on both sides.
2. **Session, Preferences & Cloud Sync** — `src/shared/scripts/errl-session.mjs` calls Forum APIs (`/api/auth/*`, `/api/account/portal-state`, `/api/portal/presets`, `/api/public/pulse`, `/api/notifications*`, `/api/account/avatar`). Update both repos together if any payload changes.
3. **Two-Way Avatar Sync** — `src/shared/scripts/errl-design-sync.mjs` depends on consistent SVG region IDs (`#region-body`, `#region-face`, `#region-eyeL`, `#region-eyeR`, `#region-mouth`) across Phone, Errl Designer, and Forum avatars.
4. **Hardcoded Cross-Linked Routes & Dev Port** — The Forum links directly to `/`, `/about/`, `/gallery/`, `/studio/`, `/studio/bubble-blitz/`, `/studio/limewire-simulator/`, `/assets/`, `/errl-designer/`, `/fx/hue-examples.html` and allows dev port `5174` for CORS. Add a redirect in `public/_redirects` and update Forum links if moving/retiring a route.

---

## 5. Workflow Guardrails & Verification Gate

- **One surface per chat/branch:** Avoid running two AI chats editing the same folder at the same time.
- **Keep new code modular:** Put new features in focused modules (~200–500 lines), add `data-ui-part="<name>"` to new major containers, and add a row to [PORTAL_MAP.md](./PORTAL_MAP.md).
- **Run all 4 checks before pushing:**

```bash
npm run typecheck && npm run portal:build && npm run docs:check-links && npm run portal:test
```

- **Deploy:** Pushing to `main` automatically runs GitHub Actions CI (57 Playwright tests) and deploys `dist/` to Cloudflare Pages (`errl.wtf`).

---

## 6. Copy-Paste Prompt Starters

Click the copy button on any block, fill in the `[...]` slots, and drag in a screenshot or file if helpful.

### Tweak a Specific Portal UI Part
```text
Read docs/PORTAL_MAP.md first.
Part / selector: [PASTE data-ui-part NAME OR DRAG FILE/SCREENSHOT HERE]
What I want to change: [DESCRIBE THE CHANGE]

Keep edits scoped to this part's module and CSS file (do not refactor unrelated code).
Run `npm run typecheck && npm run portal:test` when done and summarize what changed.
```

### Change a Global Style, Token, or Default
```text
Update the global token/default for: [DESCRIBE COLOR / SIZE / Z-INDEX / DEFAULT]
Reference (optional): [DRAG FILE OR SCREENSHOT HERE]

Check src/shared/styles/errlDesignSystem.css and src/apps/landing/config/errl-defaults.json (via portal-constants.js) first,
note anything that overrides it, make the smallest clean edit, and verify with `npm run portal:build`.
```

### Add a New Portal UI Section Cleanly
```text
Add a new UI section: [NAME & PURPOSE]
Where it goes: [PAGE / data-ui-part NEIGHBOR / DRAG MOCKUP OR SCREENSHOT HERE]

Follow our modular rules:
- Put logic in a focused module (~200–500 lines) rather than appending to a large file
- Put styles in the matching CSS folder (landing/ or header/) using --errl-* / --z-* tokens
- Add a data-ui-part="<name>" attribute on its container
- Add one row to docs/PORTAL_MAP.md
Verify with `npm run typecheck && npm run portal:build && npm run docs:check-links && npm run portal:test`.
```

### Cross-Site Portal + Forum Change
```text
Read AGENTS.md in both errl-portal and errl-portal-forum-docs, plus docs/PORTAL_MAP.md.
Feature / change: [DESCRIBE WHAT SHOULD CHANGE ACROSS BOTH SITES]
Reference (optional): [DRAG FILE OR SCREENSHOT HERE]

Before editing, list which files change in each repo and confirm how we'll preserve:
- errl_fx_v1 cookie schema (Domain=.errl.wtf)
- errl-session.mjs API contracts
- errl-design-sync.mjs SVG region IDs
- cross-linked routes and dev port 5174
```

### Debug a Visual or Layout Issue (Drag-in Screenshot)
```text
Read docs/PORTAL_MAP.md first.
Page / viewport: [e.g. /?dev=1 mobile 390x844, or /errl-designer/ desktop]
Part (from ?inspect=1, if known): [PASTE data-ui-part OR leave blank]
Screenshot / file: [DRAG SCREENSHOT OR FILE HERE]
What looks wrong: [DESCRIBE WHAT YOU SEE vs WHAT YOU EXPECT]

Find the exact CSS/JS file responsible, explain the root cause briefly, apply the minimal fix, and verify with Playwright.
```
