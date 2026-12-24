# Gallery architecture

**Last updated:** 2026-12-23
**Route:** `/gallery/`
**Code:** `src/apps/gallery/`, page shell in `src/apps/static/pages/gallery/`, manifest `src/apps/static/pages/gallery/manifest.json`, assets `src/shared/assets/legacy/gallery/`.

---

## What ships

- **React gallery app** (`src/apps/gallery/`) mounted into the `/gallery/` static page.
- **Views** selectable via `GalleryViewDial`: **Grid** (`GalleryGridView`), **Orbit** (`GalleryOrbitView` + `orbitPath.ts`), and **Circles** (`GalleryCirclesView`).
- **Collections:** `GalleryCollectionHeader`, collection picker, cross-collection search, `?album=&item=` deep-linking, and lightbox (`GalleryLightbox`) with download + copy link + Discuss on Forum actions.
- **Floating Hall** (`FloatingHall.tsx`) — R3F parallax hall using Three.js/Drei; lazy-loaded imagery via `GalleryLazyImage`.
- **Ambient layer** (`GalleryAmbient.tsx`), density control (`GalleryDensitySlider`), and Lenis-driven scroll chapters (`src/apps/landing/scene/scroll/`).
- **Downloads:** `galleryDownload.ts` uses JSZip to bundle selections.
- **Manifest loader:** `useGalleryManifest.ts` resolves `%BASE_URL%` paths.

## Assets

- `src/shared/assets/legacy/gallery/` holds the gallery imagery used by the manifest (all referenced; ~208 MB in git).
- The build copies shared assets and the manifest into `dist/` via `copySharedAssetsPlugin` / `copyGalleryManifestPlugin` / `legacyGalleryAssetsPlugin` in `vite.config.ts`.
- No external sync script is part of `package.json` today; add images + manifest entries together and keep `src`/`cover` paths relative to the manifest.

## Tier gating & reduced motion

- Quality tiers and DPR caps come from `src/apps/landing/scene/quality.ts`.
- `prefers-reduced-motion` / `body.reduced-motion` disables Lenis and heavy ambient motion; the grid remains fully usable.

## Tests

- `tests/gallery-floating-hall.spec.ts` — grid default, circles view + density slider, lightbox download, collection switch.
- `tests/site-health.spec.ts` — gallery search, lightbox copy-link/forum actions, mobile layout health.

## Follow-ups

- Manifest validation script/CI check.
- Texture fallback for missing images in `FloatingHall.tsx`.
- Optional asset externalization (R2 / Git LFS) if repo size becomes a problem — not part of the current cleanup.
