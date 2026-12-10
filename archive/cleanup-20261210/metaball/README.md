# Archived Metaball Nav & Metaball Lab (2026-12-10)

Metaball navigation and the standalone `/fx/metaball-lab/` shader sandbox were retired from the active Errl Portal on 2026-12-10 due to GPU performance overhead, mode-switching glitchiness, and a broken Studio Lab route. All source code is preserved here for future reference or revival.

## Archived Files
- `fx-metaball-lab/` — formerly `src/apps/static/pages/fx/metaball-lab/{index.html,main.tsx}` (Rollup entry `fx/metaball-lab/index` in `vite.config.ts`)
- `scene/effects/` — formerly `src/apps/landing/scene/effects/MetaballNavCanvas.tsx` and `shaders/metaballSDF.ts`
- `scene/nav/` — formerly `src/apps/landing/scene/nav/{MetaballNavLinks.tsx,NavSculptures.tsx,NavPhysicsContext.tsx,useNavPhysics.ts,orbitLayout.ts,navConfig.ts,navOrbColor.ts}`
- `scene/phases/MainPhase.tsx` — formerly `src/apps/landing/scene/phases/MainPhase.tsx`
- `scene/quality.ts` — full archived copy containing `shouldUseScene3dNav` and `sdfMarchSteps` (generic `detectQualityTier` and `maxDpr` remain active in `src/apps/landing/scene/quality.ts` for Gallery `FloatingHall.tsx`)
- `scripts/nav-render-mode-phone.ts` — formerly `src/apps/landing/scripts/nav-render-mode-phone.ts`

## Related Archived Docs
- `docs/archive/metaball-nav-merge-and-color-plan.md`
- `docs/archive/nav-bubble-color-animation.md`
- `docs/archive/scene3d-nav-agent-handoff.md`

## Notes
- Active portal navigation uses classic DOM orbiting bubbles (`navRenderMode: 'dom'`).
- Any stored `localStorage` or cloud-synced `navRenderMode: 'metaball'` values are automatically coerced to `'dom'` on boot.
- Classic DOM nav `#uiGoo` SVG filter, `ScrollNavDrive` (`scrollInfluence`), `ArrivalPhase`, and `WarpOverlay` remain active in `src/apps/landing/scene/`.
