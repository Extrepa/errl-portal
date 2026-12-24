# Deployment Checklist

Quick checklist for shipping Errl Portal to Cloudflare Pages at **https://errl.wtf/**.

---

## Local verification

```bash
npm ci                   # clean install from lockfile
npm run typecheck        # tsc --noEmit
npm run portal:test      # Playwright smoke suite (starts local Vite on 127.0.0.1:5174)
npm run portal:build     # production build → dist/
```

- [ ] Typecheck passes
- [ ] Playwright suite runs; note any known-stale specs (see `docs/PROJECT_STATUS.md` → Known gaps)
- [ ] `dist/index.html`, `dist/about/index.html`, `dist/gallery/index.html`, `dist/studio/index.html`, `dist/errl-designer/index.html` exist
- [ ] `dist/_redirects` and `dist/_headers` exist
- [ ] No file in `dist/` exceeds 25 MiB (Cloudflare Pages per-file limit; CI deletes larger files)

## Smoke routes (built preview or dev)

| Route | Expected |
|-------|----------|
| `/` | Landing loads directly into DOM nav; Phone hidden until unlock; no console errors |
| `/?dev=1` | Phone unlocked |
| `/?intro=1` | Arrival overlay with ENTER |
| `/?zen=1` | Nav hidden; `Esc` or Zen pill restores |
| `/about/`, `/about/between-the-glow/`, `/about/meaningful-object/` | Pages load, Lenis scroll works |
| `/forum/` | Launchpad links to `https://forum.errl.wtf/` |
| `/gallery/` | Grid loads from manifest; lightbox opens; collections/search work |
| `/assets/` + four standalone element pages | Element Vault loads; standalone pages render |
| `/studio/`, `/studio/limewire-simulator/`, `/studio/bubble-blitz/`, `/studio/pin-widget/ErrlPin.Widget/designer` | Studio hub + tools load |
| `/errl-designer/` | Unified Errl Designer loads (iframes/preview intact); stage left, controls right at desktop and 390px widths |
| `/design/` | Handoff page loads |
| `/fx/hue-examples.html` | Hue playground loads |
| `/designer`, `/studio/svg-colorer/`, `/pin-designer/`, `/studio/math-lab/`, `/studio/shape-madness/`, `/fx/metaball-lab/` | Redirects per `public/_redirects` |

## Cloudflare configuration (one-time)

- [ ] GitHub repo secrets set: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`
- [ ] Cloudflare Pages project `errl-portal` exists (production branch `main`, build output `dist`)
- [ ] `errl.wtf` nameservers point to Cloudflare; SSL/TLS mode **Full (strict)**
- [ ] Custom domain `errl.wtf` active in the Pages project
- [ ] `.github/workflows/deploy-cloudflare.yml` runs on `main` pushes (Node 22 → `npm ci` → typecheck → build → wrangler deploy)

## After deploy

- [ ] `https://errl.wtf/` loads latest build (hard refresh once if old HTML cached)
- [ ] Check the deployment log in GitHub Actions and Cloudflare Pages
- [ ] Verify `https://errl.wtf/.well-known/security.txt` returns `text/plain`
- [ ] Spot-check Gallery images and Phone unlock on a real mobile device
- [ ] Spot-check `/errl-designer/` on a real mobile device: stage left, controls right (pin-widget Split likewise)

## Rollback

- Cloudflare Pages dashboard → project → Deployments → choose previous deployment → **Rollback**, or
- `git revert <commit>` and push to `main` (CI redeploys), or
- local fallback: `npm run portal:rollback` (see `tools/portal/rollback.sh`)

## Troubleshooting

- **404s**: confirm `dist/_redirects` was copied from `public/_redirects`; confirm route is an input in `vite.config.ts`.
- **Missing assets**: confirm base path is `/` and paths in HTML/manifest resolve from root.
- **Build failures**: confirm Node 22, run `npm run portal:build` locally, read the CI log.
- **Slow or stale page**: check `public/_headers` no-cache rules for `/` and `/index.html`.

Full setup guide: [cloudflare-setup.md](./cloudflare-setup.md). Production domain: [https://errl.wtf/](https://errl.wtf/).
