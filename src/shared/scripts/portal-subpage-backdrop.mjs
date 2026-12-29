/**
 * Shared Main Portal cosmic backdrop + Fresnel soap-bubble Rising Bubbles
 * for all Portal subpages (About, Gallery, Studio, Assets, Designer, etc.).
 *
 * Syncs with Errl Phone settings (`errl_portal_settings_v1` / `errl_fx_v1`)
 * and runs the full Bubble Lab Canvas 2D engine with passive, non-interruptive
 * pointer checks so creative tools, canvases, menus, and cards are never hijacked
 * while open background space remains interactive.
 */
import {
  BACKDROPS,
  DEFAULT_BUBBLE_LAB_CONFIG,
  deserializeCompactBubbleLab,
  normalizeBubbleLabConfig,
} from '../../apps/landing/scripts/landing/bubble-lab-config.js';
import { createBubbleLabCanvas } from '../../apps/landing/scripts/landing/bubble-lab-canvas.js';
import { createBubbleAvatarPool } from '../../apps/landing/scripts/landing/bubble-avatar-pool.js';
import { isSiteStyleIsolated } from './portal-border-fx-host.mjs';

const SETTINGS_STORAGE_KEY = 'errl_portal_settings_v1';
const FX_COOKIE_NAME = 'errl_fx_v1';

const DEFAULT_FX = {
  hueDeg: 0,
  satPct: 100,
  brightPct: 104,
  hueEnabled: false,
  vignette: true,
  stars: true,
  rbEnabled: true,
  rbMode: 'ambient',
  rbSpeed: 1,
  rbDensity: 1,
  rbAlpha: 0.95,
  rbWobble: 1,
  rbAttract: true,
  rbRipples: true,
  rbHue: null,
  preset: 'atmospheric',
  bubbleLab: { ...DEFAULT_BUBBLE_LAB_CONFIG },
};

function readCookie(name) {
  if (typeof document === 'undefined' || isSiteStyleIsolated()) return null;
  const parts = document.cookie ? document.cookie.split('; ') : [];
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx > 0 && part.slice(0, idx) === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1));
      } catch {
        return null;
      }
    }
  }
  return null;
}

function parseCompactFx(raw) {
  if (!raw) return null;
  try {
    const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!obj || typeof obj !== 'object') return null;
    const mode = obj.rbm === 'pop' ? 'pop' : obj.rbm === 'classic' ? 'classic' : 'ambient';
    const base = {
      hueDeg: Number.isFinite(Number(obj.h)) ? ((Number(obj.h) % 360) + 360) % 360 : 0,
      satPct: Number.isFinite(Number(obj.s)) ? Math.max(0, Math.min(260, Number(obj.s))) : 100,
      brightPct: Number.isFinite(Number(obj.b)) ? Math.max(60, Math.min(160, Number(obj.b))) : 104,
      hueEnabled: Boolean(obj.he),
      vignette: obj.vg !== 0,
      stars: obj.st !== 0,
      rbEnabled: obj.rb !== 0,
      rbMode: mode,
      rbSpeed: Number.isFinite(Number(obj.rbs)) ? Math.max(0.25, Math.min(2.5, Number(obj.rbs))) : 1,
      rbDensity: Number.isFinite(Number(obj.rbd)) ? Math.max(0.3, Math.min(2.0, Number(obj.rbd))) : 1,
      rbAlpha: Number.isFinite(Number(obj.rba)) ? Math.max(0.15, Math.min(1, Number(obj.rba))) : 0.95,
      rbWobble: Number.isFinite(Number(obj.rbw)) ? Math.max(0, Math.min(2.5, Number(obj.rbw))) : 1,
      rbAttract: obj.rbat !== 0,
      rbRipples: obj.rbrip !== 0,
      rbHue: obj.rbh !== null && obj.rbh !== undefined && Number.isFinite(Number(obj.rbh)) ? Number(obj.rbh) : null,
      preset: typeof obj.pr === 'string' ? obj.pr : 'atmospheric',
    };
    base.bubbleLab = deserializeCompactBubbleLab(obj.bl, base);
    return base;
  } catch {
    return null;
  }
}

function extractFxFromPortalSettings(settings) {
  if (!settings || typeof settings !== 'object') return null;
  const bgHue = settings?.hue?.layers?.background || null;
  const rbHue = settings?.hue?.layers?.riseBubbles || null;
  const rb = settings?.rb || {};
  const ui = settings?.ui || {};
  const hueDeg = bgHue && Number.isFinite(Number(bgHue.hue)) ? ((Number(bgHue.hue) % 360) + 360) % 360 : 0;
  const sat = bgHue && Number.isFinite(Number(bgHue.saturation)) ? Number(bgHue.saturation) : 1;
  const intensity = bgHue && Number.isFinite(Number(bgHue.intensity)) ? Number(bgHue.intensity) : 1;
  const brightPct = Math.round(100 + (0.05 + 0.25 * intensity) * 10);
  const mode = rb.interactionMode === 'pop' ? 'pop' : rb.interactionMode === 'classic' ? 'classic' : 'ambient';
  const base = {
    hueDeg,
    satPct: Math.round(Math.max(0, Math.min(2.6, sat)) * 100),
    brightPct: Math.max(60, Math.min(160, brightPct)),
    hueEnabled: Boolean(bgHue?.enabled),
    vignette: ui.bgVignette !== '0' && ui.bgVignette !== false,
    stars: ui.bgStars !== '0' && ui.bgStars !== false,
    rbEnabled: settings?.flags?.risingBubbles !== false,
    rbMode: mode,
    rbSpeed: Number.isFinite(Number(rb.speed)) ? Math.max(0.25, Math.min(2.5, Number(rb.speed))) : 1,
    rbDensity: Number.isFinite(Number(rb.density)) ? Math.max(0.3, Math.min(2.0, Number(rb.density))) : 1,
    rbAlpha: Number.isFinite(Number(rb.alpha)) ? Math.max(0.15, Math.min(1, Number(rb.alpha))) : 0.95,
    rbWobble: Number.isFinite(Number(rb.wobble)) ? Math.max(0, Math.min(2.5, Number(rb.wobble))) : 1,
    rbAttract: rb.attract !== false,
    rbRipples: rb.ripples !== false,
    rbHue: rbHue?.enabled && Number.isFinite(Number(rbHue.hue)) ? Number(rbHue.hue) : null,
    preset: settings?.scene?.preset || 'atmospheric',
  };
  base.bubbleLab = (settings?.bubbleLab && typeof settings.bubbleLab === 'object')
    ? normalizeBubbleLabConfig(settings.bubbleLab)
    : deserializeCompactBubbleLab(null, base);
  return base;
}

function readCurrentFx() {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = extractFxFromPortalSettings(JSON.parse(raw));
      if (parsed) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  const fromCookie = parseCompactFx(readCookie(FX_COOKIE_NAME));
  return fromCookie || { ...DEFAULT_FX };
}

function isOverInteractiveUi(target) {
  if (!target || typeof target.closest !== 'function') return false;
  return Boolean(
    target.closest(
      'a, button, input, textarea, select, label, canvas, svg, video, audio, iframe, ' +
        '[contenteditable="true"], [role="button"], [role="dialog"], [role="menu"], [role="slider"], [role="tab"], ' +
        'header, footer, nav, dialog, .box, .card, .errl-static-card, .vault-card, .gallery-lightbox, ' +
        '.studio-card, .errl-browse-drawer, .designer-stage, .designer-panel, .designer-toolbar, .tool-panel, .controls, .sidebar'
    )
  );
}

function ensureBackdropStyles() {
  if (document.getElementById('errl-subpage-backdrop-styles')) return;
  const style = document.createElement('style');
  style.id = 'errl-subpage-backdrop-styles';
  style.textContent = `
.errl-subpage-bg {
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  overflow: hidden;
  background-color: #04060f;
}
.errl-subpage-bg__base {
  position: absolute;
  inset: 0;
  background-color: #04060f;
  background-image:
    radial-gradient(64% 58% at 50% 42%, rgba(92, 68, 172, 0.16), transparent 64%),
    radial-gradient(50% 48% at 18% 22%, rgba(36, 86, 132, 0.14), transparent 60%),
    radial-gradient(48% 50% at 84% 74%, rgba(88, 36, 128, 0.12), transparent 62%),
    linear-gradient(180deg, #04060f 0%, #050816 50%, #03050c 100%);
}
.errl-subpage-bg__stars {
  position: absolute;
  inset: 0;
  opacity: 0.42;
  background-image:
    radial-gradient(1.2px 1.2px at 14% 22%, rgba(236, 249, 255, 0.85), transparent 60%),
    radial-gradient(1px 1px at 28% 68%, rgba(186, 230, 255, 0.65), transparent 60%),
    radial-gradient(1.4px 1.4px at 44% 16%, rgba(236, 249, 255, 0.8), transparent 60%),
    radial-gradient(1px 1px at 62% 38%, rgba(220, 200, 255, 0.65), transparent 60%),
    radial-gradient(1.2px 1.2px at 78% 24%, rgba(236, 249, 255, 0.8), transparent 60%),
    radial-gradient(1px 1px at 88% 72%, rgba(186, 230, 255, 0.7), transparent 60%),
    radial-gradient(1.3px 1.3px at 22% 84%, rgba(236, 249, 255, 0.72), transparent 60%),
    radial-gradient(1px 1px at 56% 86%, rgba(220, 200, 255, 0.6), transparent 60%),
    radial-gradient(1.1px 1.1px at 92% 14%, rgba(236, 249, 255, 0.7), transparent 60%),
    radial-gradient(1px 1px at 8% 48%, rgba(186, 230, 255, 0.65), transparent 60%);
  background-size: 460px 460px;
}
.errl-subpage-bg__rb-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.errl-subpage-bg__vignette {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    ellipse 78% 76% at 50% 48%,
    transparent 46%,
    rgba(2, 4, 10, 0.42) 78%,
    rgba(1, 2, 7, 0.78) 100%
  );
  box-shadow: inset 0 0 120px rgba(0, 0, 0, 0.58);
}
`;
  document.head.appendChild(style);
}

export function mountSubpageBackdrop() {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !document.body) return;
  // Never mount on Main Portal home (Three.js scene runs there) or inside preview iframes
  if (document.getElementById('errlPanel')) return;
  try {
    if (window.self !== window.top) return;
  } catch {
    return;
  }
  if (document.querySelector('.errl-subpage-bg')) return;

  ensureBackdropStyles();

  let fx = readCurrentFx();

  const root = document.createElement('div');
  root.className = `errl-subpage-bg errl-subpage-bg--${fx.preset}`;
  root.setAttribute('aria-hidden', 'true');

  const baseEl = document.createElement('div');
  baseEl.className = 'errl-subpage-bg__base';
  root.appendChild(baseEl);

  const starsEl = document.createElement('div');
  starsEl.className = 'errl-subpage-bg__stars';
  root.appendChild(starsEl);

  const canvas = document.createElement('canvas');
  canvas.className = 'errl-subpage-bg__rb-canvas';
  root.appendChild(canvas);

  const vignetteEl = document.createElement('div');
  vignetteEl.className = 'errl-subpage-bg__vignette';
  root.appendChild(vignetteEl);

  const applyLayerState = () => {
    root.className = `errl-subpage-bg errl-subpage-bg--${fx.preset}`;
    if (fx.hueEnabled) {
      root.style.filter = `hue-rotate(${fx.hueDeg}deg) saturate(${fx.satPct}%) brightness(${fx.brightPct}%)`;
    } else {
      root.style.filter = '';
    }
    const bdMeta = BACKDROPS.find((b) => b.id === fx.bubbleLab?.backdrop);
    if (bdMeta && bdMeta.id !== 'portal-default') {
      baseEl.style.background = bdMeta.cssBackground;
    } else {
      baseEl.style.background = '';
    }
    const showStars = fx.stars && (!bdMeta || bdMeta.id === 'portal-default' || bdMeta.stars);
    starsEl.style.display = showStars ? '' : 'none';
    vignetteEl.style.display = fx.vignette ? '' : 'none';
    canvas.style.display = fx.rbEnabled ? '' : 'none';
  };

  applyLayerState();
  document.body.prepend(root);

  const reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const isMobile = window.innerWidth < 640;
  const avatarPool = createBubbleAvatarPool();
  const engine = createBubbleLabCanvas({
    canvas,
    avatarPool,
    passivePointer: true,
    ignoreTarget: isOverInteractiveUi,
    manageBackdropElement: false,
    maxCount: isMobile ? 20 : 38,
    maxDpr: 1.25,
    pauseWhenDialogOpen: true,
  });

  engine.setConfig(fx.bubbleLab || DEFAULT_BUBBLE_LAB_CONFIG);
  if (!reducedMotion && fx.rbEnabled) {
    engine.start();
  }

  const refreshFromStorage = () => {
    const next = readCurrentFx();
    if (JSON.stringify(next) !== JSON.stringify(fx)) {
      fx = next;
      applyLayerState();
      engine.setConfig(fx.bubbleLab || DEFAULT_BUBBLE_LAB_CONFIG);
      if (!reducedMotion && fx.rbEnabled) {
        engine.start();
      } else {
        engine.stop();
      }
    }
  };

  window.addEventListener('storage', (e) => {
    if (!e.key || e.key === SETTINGS_STORAGE_KEY) refreshFromStorage();
  });
  window.addEventListener('errl:fx-changed', refreshFromStorage);
  window.addEventListener('focus', refreshFromStorage, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshFromStorage();
  });
}
