# Experimental Border FX (Errl Phone + Forum)

> **Status:** Opt-in experiment (off by default, local-only via `localStorage`, zero DB migrations).
> **Origin:** Adapted from the 7 standalone prototypes in `Border Examples/` (`diffraction-jump.html`, `gradient-jumper.html`, `static-border.html`, `neon-snake.html`, `bubble-snake.html`, `audio-viz.html`, `audio-viz-tool.html`).

## 1. Errl Portal — Phone Border FX (`#errlPanel`)

Because `#errlPanel` is a single fixed floating container, all 5 border effects run directly on the Phone frame with minimal overhead.

- **UI Location:** Errl Phone → **Adv ▴** → **HUD** tab → **Border FX (Experiment)** accordion (`#phoneBorderFxAccordion`).
- **Storage Key:** `errl_phone_border_fx_v1` (`localStorage`). Note: live mic state is never persisted across reloads so the browser never prompts unexpectedly.
- **Files:**
  - `src/apps/landing/scripts/phone-border-fx.mjs` — self-contained controller
  - `src/index.html` — HUD accordion controls & module script tag
  - `src/apps/landing/styles/styles.css` — `.phone-border-fx-overlay` styles & motion guards

### Modes Supported on the Phone
1. **Off (Default)** — original Phone border, zero overlay/loops.
2. **Diffraction** — rotating `conic-gradient` ring with palettes (`Prism`, `Solar`, `Ice`, `Matrix`, `Rainbow`, `Mint`), width, speed, random fracture jump %, mirror stops, and diffract contrast.
3. **Gradient Jumper** — `conic-gradient` / `repeating-conic-gradient` ring with palettes (`Rainbow`, `Cool`, `Warm`, `Cyber`), spin speed, mirror toggle, and periodic quantum-jump center shifts.
4. **Static Noise** — inline SVG `<feTurbulence>` filter on the border ring (throttled ~90ms seed ticks), with roughness, thickness, brightness, monochrome, and neon color cycle controls.
5. **Bubble Snake (SVG)** — true SVG perimeter `<path>` + glowing rail + orbiting rainbow `<circle>` bubbles synced to `#errlPanel` dimensions/radius via `ResizeObserver` (adapts live when stretching `#phoneResizeHandle` or resizing Phone Size).
6. **Audio Wave (SVG)** — true SVG perimeter waveform (`sine`, `triangle`, `square`, `sawtooth`, `noise`) with band (`bass`, `mid`, `treble`), stroke style (`neon`, `rainbow`, `heat`, `pink`), gain, stroke width, pulse-corners toggle, and an opt-in **Use Mic** button (`AnalyserNode`).

### Safety Guardrails
- Overlay is `pointer-events: none` (never blocks dragging, resizing, or scrolling).
- Automatically pauses loops and hides overlays when `#errlPanel` is `.minimized`, `document.hidden` is true, or `body.reduced-motion` / `body.perf-safe` / `prefers-reduced-motion: reduce` is active.

---

## 2. Companion Forum Implementation (`errl-portal-forum-docs`)

To keep long Forum feeds fast, effects are split by weight and live under **Account Settings → Additional Features (Opt-in experiments)**:

- **Site-wide CSS Border FX** (`errl_forum_border_fx`): `Off (Default)`, `Diffraction`, `Gradient Jumper`, `Static Noise`, `Neon Snake (CSS)`. Applied via `data-border-fx` on `<html>` to main chrome (`header`, `.card`, `.profile-card`, `.tabs-pill`, `.modal-content`) while keeping `.list-item` feed rows calm/static.
- **Header Bubble Snake (SVG)** (`errl_forum_header_snake`): true SVG rainbow bubble trail orbiting the single `header.site-header` element via `ResizeObserver`.
- **Boombox Audio Wave (SVG)** (`errl_boombox_wave_border`): **Wave** + optional **Mic** toggles right in the floating Errl Boombox header bar.

## 3. Future Ideas (When Ready)
- Promote favorite presets into Theme Lab (`/fx/hue-examples.html`).
- Optionally sync selected border FX across Portal ↔ Forum via the `errl_fx_v1` cookie or user preferences table once settled on final presets.
