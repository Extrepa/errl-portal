/**
 * Shared Border FX & Safari-safe SVG Audio Wave host for Errl Portal subpages.
 * Syncs mode + target checkboxes + Audio Wave tuning with forum.errl.wtf via
 * the `errl_bfx_v1` cookie (`Domain=.errl.wtf`, `SameSite=Lax`).
 *
 * Safari-safe: uses a cached 48x48 PNG canvas tile for Static Noise (zero feTurbulence)
 * and expands Audio Wave SVG viewBoxes by 16px on every side so wave crests never clip.
 */

import { getCachedSessionSnapshot } from './errl-session.mjs';

const ERRL_FACE_SVG_URL = new URL('../assets/portal/L4_Central/errl-face-2.svg', import.meta.url).href;

export const PORTAL_BORDER_FX_KEY = 'errl_portal_border_fx_v1';
export const BORDER_FX_COOKIE = 'errl_bfx_v1';
export const PORTAL_BORDER_FX_EVENT = 'errl:border-fx-changed';
export const PORTAL_MIC_STATUS_EVENT = 'errl:border-fx-mic-status';
export const SITE_STYLE_ISOLATED_KEY = 'errl_site_style_isolated_v1';
export const SITE_STYLE_ISOLATED_EVENT = 'errl:site-style-isolated-changed';

export function isSiteStyleIsolated() {
  return false;
}

export function setSiteStyleIsolated() {
  // Deprecated: Basic theme syncs; Forum pulls Phone bubbles explicitly on demand.
}

export const BORDER_FX_MODES = [
  { id: 'off', label: 'Off' },
  { id: 'diffraction', label: 'Diffraction' },
  { id: 'jumper', label: 'Jumper' },
  { id: 'static', label: 'Static' },
  { id: 'snake-css', label: 'Neon Snake' },
  { id: 'audio', label: 'Audio Wave' },
];

export const BORDER_FX_TARGETS = [
  { key: 'header', label: 'Header' },
  { key: 'cards', label: 'Cards' },
  { key: 'drawer', label: 'Drawer' },
  { key: 'divider', label: 'Divider' },
  { key: 'background', label: 'Screen Edge' },
];

export const SNAKE_TARGETS = [
  { key: 'header', label: 'Header' },
  { key: 'cards', label: 'Cards' },
  { key: 'drawer', label: 'Drawer' },
  { key: 'background', label: 'Screen Edge' },
];

const VALID_MODES = new Set(BORDER_FX_MODES.map((m) => m.id));
const DEFAULT_TARGETS = {
  header: true,
  cards: false,
  drawer: false,
  divider: false,
  background: false,
  boombox: false,
};

export const VALID_SNAKE_GROWTH_MODES = new Set(['manual', 'perSecond', 'perMinute', 'timeOfDay', 'hyper60s']);

const DEFAULT_SNAKE_TARGETS = {
  header: false,
  cards: false,
  drawer: true,
  background: false,
  boombox: false,
};

export const VALID_SNAKE_HEAD_MODES = new Set(['auto', 'avatar', 'errl', 'both', 'bubbles']);
export const VALID_SNAKE_POSITIONS = new Set(['rail', 'inside', 'outside']);
const SNAKE_POS_COOKIE_MAP = { rail: 'r', inside: 'i', outside: 'o' };
const SNAKE_POS_FROM_COOKIE = { r: 'rail', i: 'inside', o: 'outside' };

const DEFAULT_BFX_STATE = {
  mode: 'off',
  targets: { ...DEFAULT_TARGETS },
  fxWidth: 2.0,
  fxSpeed: 1.0,
  fxPaused: false,
  fxReverse: false,
  staticCrt: false,
  staticAnimated: false,
  staticAnimSpeed: 30,
  staticWidth: 2.0,
  staticStyle: 'mono',
  staticMono: true,
  staticColor: '#34e1ff',
  audioShape: 'sine',
  audioBand: 'mid',
  audioStyle: 'rainbow',
  audioColor: '#ec4899',
  audioGain: 1.0,
  audioFreq: 1.0,
  audioWidth: 2.0,
  audioPulseCorners: true,
  audioPaused: false,
  snakeEnabled: false,
  snakeHead: 'auto',
  snakeGrowthMode: 'manual',
  snakeCount: 25,
  snakeSpeed: 0.22,
  snakeRailWidth: 1,
  snakePosition: 'rail',
  snakeRideWave: true,
  snakeTargets: { ...DEFAULT_SNAKE_TARGETS },
};

export const VALID_STATIC_STYLES = new Set(['mono', 'rainbow', 'neon', 'heat', 'cyan', 'magenta', 'color']);
const STATIC_PALETTES = {
  rainbow: ['#34e1ff', '#ff34f5', '#f5ffb7', '#00f5a0', '#ff0080', '#ffb800'],
  neon: ['#34e1ff', '#a855f7', '#ec4899'],
  heat: ['#f97316', '#ef4444', '#fbbf24'],
  cyan: ['#34e1ff'],
  magenta: ['#ff34f5'],
};

const AUDIO_GRADIENT_STOPS = {
  rainbow: [
    ['0%', '#34e1ff'],
    ['33%', '#ff34f5'],
    ['66%', '#f5ffb7'],
    ['100%', '#00f5a0'],
  ],
  neon: [
    ['0%', '#00f5d4'],
    ['50%', '#818cf8'],
    ['100%', '#ff2e97'],
  ],
  heat: [
    ['0%', '#f97316'],
    ['50%', '#ef4444'],
    ['100%', '#fbbf24'],
  ],
};

const SVG_NS = 'http://www.w3.org/2000/svg';
const CANVAS_PAD = 16;
const noiseTileCache = new Map();
const MAX_NOISE_CACHE = 16;

function parseHexRgb(hex) {
  const clean = (hex || '#34e1ff').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [52, 225, 255];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function makeNoiseTileDataUrl(style = 'mono', customHex = '#34e1ff') {
  if (typeof document === 'undefined') return '';
  const effStyle = VALID_STATIC_STYLES.has(style) ? style : 'mono';
  const key = `${effStyle}:${effStyle === 'color' ? customHex : ''}`;
  const cached = noiseTileCache.get(key);
  if (cached) return cached;
  const size = 48;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const pal = STATIC_PALETTES[effStyle] ? STATIC_PALETTES[effStyle].map(parseHexRgb) : null;
  const customRgb = parseHexRgb(customHex);
  for (let i = 0; i < d.length; i += 4) {
    if (Math.random() > 0.48) {
      d[i] = 8; d[i + 1] = 16; d[i + 2] = 22; d[i + 3] = 70;
    } else if (effStyle === 'mono') {
      const v = Math.floor(140 + Math.random() * 115);
      d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 225;
    } else {
      const [tr, tg, tb] = pal ? pal[Math.floor(Math.random() * pal.length)] : customRgb;
      const k = 0.58 + Math.random() * 0.42;
      d[i] = Math.min(255, Math.floor(tr * k + Math.random() * 36));
      d[i + 1] = Math.min(255, Math.floor(tg * k + Math.random() * 36));
      d[i + 2] = Math.min(255, Math.floor(tb * k + Math.random() * 36));
      d[i + 3] = 230;
    }
  }
  ctx.putImageData(img, 0, 0);
  const url = canvas.toDataURL('image/png');
  if (noiseTileCache.size >= MAX_NOISE_CACHE) {
    noiseTileCache.delete(noiseTileCache.keys().next().value);
  }
  noiseTileCache.set(key, url);
  return url;
}

function readCookie() {
  if (typeof document === 'undefined' || isSiteStyleIsolated()) return null;
  try {
    const parts = document.cookie ? document.cookie.split('; ') : [];
    const hit = parts.find((p) => p.startsWith(`${BORDER_FX_COOKIE}=`));
    if (!hit) return null;
    const obj = JSON.parse(decodeURIComponent(hit.slice(BORDER_FX_COOKIE.length + 1)));
    return obj && typeof obj === 'object' ? obj : null;
  } catch {
    return null;
  }
}

function writeCookie(state) {
  if (typeof document === 'undefined' || isSiteStyleIsolated()) return;
  try {
    const t = state.targets || DEFAULT_TARGETS;
    const st = state.snakeTargets || DEFAULT_SNAKE_TARGETS;
    const compact = {
      m: VALID_MODES.has(state.mode) ? state.mode : 'off',
      t: {
        h: t.header ? 1 : 0,
        c: t.cards ? 1 : 0,
        d: t.drawer ? 1 : 0,
        v: t.divider ? 1 : 0,
        b: t.background ? 1 : 0,
        x: t.boombox !== false ? 1 : 0,
      },
      aw: {
        sh: state.audioShape || 'sine',
        bd: state.audioBand || 'mid',
        st: state.audioStyle || 'rainbow',
        col: state.audioColor || '#ec4899',
        g: Math.round(Number(state.audioGain ?? 1) * 100) / 100,
        f: Math.round(Number(state.audioFreq ?? 1) * 100) / 100,
        w: Math.round(Number(state.audioWidth ?? 2) * 10) / 10,
        cp: state.audioPulseCorners === false ? 0 : 1,
      },
      st: {
        crt: state.staticCrt ? 1 : 0,
        an: state.staticAnimated ? 1 : 0,
        sp: Math.round(Number(state.staticAnimSpeed ?? 30)),
        w: Math.round(Number(state.staticWidth ?? 2)),
        ss: VALID_STATIC_STYLES.has(state.staticStyle) ? state.staticStyle : (state.staticMono === false ? 'color' : 'mono'),
        m: (state.staticStyle ? state.staticStyle === 'mono' : state.staticMono !== false) ? 1 : 0,
        c: state.staticColor || '#34e1ff',
      },
      sk: {
        on: state.snakeEnabled ? 1 : 0,
        hd: state.snakeHead || 'errl',
        gm: VALID_SNAKE_GROWTH_MODES.has(state.snakeGrowthMode) ? state.snakeGrowthMode : 'manual',
        ct: Math.max(0, Math.min(100, Math.round(Number(state.snakeCount ?? 25)))),
        sp: Math.round(Number(state.snakeSpeed ?? 0.22) * 100) / 100,
        rw: Math.round(Number(state.snakeRailWidth ?? 1)),
        pos: SNAKE_POS_COOKIE_MAP[state.snakePosition] || 'r',
        wv: state.snakeRideWave === false ? 0 : 1,
        t: {
          h: st.header ? 1 : 0,
          c: st.cards ? 1 : 0,
          d: st.drawer ? 1 : 0,
          b: st.background ? 1 : 0,
          x: st.boombox ? 1 : 0,
        },
      },
    };
    const host = (window.location?.hostname || '').toLowerCase();
    const domainAttr = host === 'errl.wtf' || host.endsWith('.errl.wtf') ? '; Domain=.errl.wtf' : '';
    const secureAttr = window.location?.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${BORDER_FX_COOKIE}=${encodeURIComponent(JSON.stringify(compact))}; Path=/; Max-Age=31536000; SameSite=Lax${domainAttr}${secureAttr}`;
  } catch {
    // ignore
  }
}

function normalizeState(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const mode = VALID_MODES.has(src.mode) ? src.mode : 'off';
  const targets = { ...DEFAULT_TARGETS };
  if (src.targets && typeof src.targets === 'object') {
    for (const k of Object.keys(DEFAULT_TARGETS)) {
      if (src.targets[k] !== undefined) targets[k] = Boolean(src.targets[k]);
    }
  }
  const snakeTargets = { ...DEFAULT_SNAKE_TARGETS };
  if (src.snakeTargets && typeof src.snakeTargets === 'object') {
    for (const k of Object.keys(DEFAULT_SNAKE_TARGETS)) {
      if (src.snakeTargets[k] !== undefined) snakeTargets[k] = Boolean(src.snakeTargets[k]);
    }
  }
  const rawGm = src.snakeGrowthMode;
  const snakeGrowthMode = VALID_SNAKE_GROWTH_MODES.has(rawGm) ? rawGm : 'manual';
  const rawStaticStyle = src.staticStyle;
  const staticStyle = VALID_STATIC_STYLES.has(rawStaticStyle)
    ? rawStaticStyle
    : (src.staticMono === false ? 'color' : 'mono');
  return {
    mode,
    targets,
    fxWidth: Number.isFinite(Number(src.fxWidth)) ? Math.max(1, Math.min(8, Number(src.fxWidth))) : 2.0,
    fxSpeed: Number.isFinite(Number(src.fxSpeed)) ? Math.max(0.4, Math.min(8, Number(src.fxSpeed))) : 1.0,
    fxPaused: Boolean(src.fxPaused),
    fxReverse: Boolean(src.fxReverse),
    staticCrt: Boolean(src.staticCrt),
    staticAnimated: Boolean(src.staticAnimated),
    staticAnimSpeed: Number.isFinite(Number(src.staticAnimSpeed)) ? Math.max(0, Math.min(100, Math.round(Number(src.staticAnimSpeed)))) : 30,
    staticWidth: Number.isFinite(Number(src.staticWidth)) ? Math.max(1, Math.min(6, Number(src.staticWidth))) : 2.0,
    staticStyle,
    staticMono: staticStyle === 'mono',
    staticColor: typeof src.staticColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(src.staticColor) ? src.staticColor : '#34e1ff',
    audioShape: src.audioShape || 'sine',
    audioBand: src.audioBand || 'mid',
    audioStyle: src.audioStyle || 'rainbow',
    audioColor: typeof src.audioColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(src.audioColor) ? src.audioColor : '#ec4899',
    audioGain: Number.isFinite(Number(src.audioGain)) ? Number(src.audioGain) : 1.0,
    audioFreq: Number.isFinite(Number(src.audioFreq)) ? Number(src.audioFreq) : 1.0,
    audioWidth: Number.isFinite(Number(src.audioWidth)) ? Number(src.audioWidth) : 2.0,
    audioPulseCorners: src.audioPulseCorners !== false,
    audioPaused: Boolean(src.audioPaused),
    snakeEnabled: Boolean(src.snakeEnabled),
    snakeHead: VALID_SNAKE_HEAD_MODES.has(src.snakeHead) ? src.snakeHead : 'auto',
    snakeGrowthMode,
    snakeCount: Number.isFinite(Number(src.snakeCount)) ? Math.max(0, Math.min(100, Math.round(Number(src.snakeCount)))) : 25,
    snakeSpeed: Number.isFinite(Number(src.snakeSpeed)) ? Math.max(0.05, Math.min(3.0, Number(src.snakeSpeed))) : 0.22,
    snakeRailWidth: Number.isFinite(Number(src.snakeRailWidth)) ? Math.max(0, Math.min(6, Math.round(Number(src.snakeRailWidth)))) : 1,
    snakePosition: VALID_SNAKE_POSITIONS.has(src.snakePosition) ? src.snakePosition : 'rail',
    snakeRideWave: src.snakeRideWave !== false,
    snakeTargets,
  };
}

export function readPortalBorderFx() {
  if (typeof window === 'undefined') return normalizeState(DEFAULT_BFX_STATE);
  try {
    const raw = window.localStorage.getItem(PORTAL_BORDER_FX_KEY);
    if (raw) {
      return normalizeState(JSON.parse(raw));
    }
  } catch {
    // fall through to cookie
  }
  const ck = readCookie();
  if (ck) {
    return normalizeState({
      mode: ck.m,
      targets: ck.t
        ? {
            header: ck.t.h !== 0,
            cards: ck.t.c !== 0,
            drawer: ck.t.d !== 0,
            divider: ck.t.v !== 0,
            background: Boolean(ck.t.b),
            boombox: ck.t.x !== 0,
          }
        : undefined,
      audioShape: ck.aw?.sh,
      audioBand: ck.aw?.bd,
      audioStyle: ck.aw?.st,
      audioColor: ck.aw?.col,
      audioGain: ck.aw?.g,
      audioFreq: ck.aw?.f,
      audioWidth: ck.aw?.w,
      audioPulseCorners: ck.aw?.cp !== 0,
      staticCrt: ck.st?.crt === 1,
      staticAnimated: ck.st?.an === 1,
      staticAnimSpeed: ck.st?.sp,
      staticWidth: ck.st?.w,
      staticStyle: VALID_STATIC_STYLES.has(ck.st?.ss) ? ck.st.ss : (ck.st?.m === 0 ? 'color' : 'mono'),
      staticMono: ck.st?.ss ? ck.st.ss === 'mono' : ck.st?.m !== 0,
      staticColor: ck.st?.c,
      snakeEnabled: Boolean(ck.sk?.on),
      snakeHead: VALID_SNAKE_HEAD_MODES.has(ck.sk?.hd) ? ck.sk.hd : 'auto',
      snakeGrowthMode: VALID_SNAKE_GROWTH_MODES.has(ck.sk?.gm) ? ck.sk.gm : 'manual',
      snakeCount: Number.isFinite(Number(ck.sk?.ct)) ? Number(ck.sk.ct) : 25,
      snakeSpeed: ck.sk?.sp,
      snakeRailWidth: ck.sk?.rw,
      snakePosition: SNAKE_POS_FROM_COOKIE[ck.sk?.pos] || 'rail',
      snakeRideWave: ck.sk?.wv !== 0,
      snakeTargets: ck.sk?.t
        ? {
            header: ck.sk.t.h !== 0,
            cards: Boolean(ck.sk.t.c),
            drawer: Boolean(ck.sk.t.d),
            background: Boolean(ck.sk.t.b),
            boombox: Boolean(ck.sk.t.x),
          }
        : undefined,
    });
  }
  return normalizeState(DEFAULT_BFX_STATE);
}

export function writePortalBorderFx(patch) {
  const cur = readPortalBorderFx();
  const next = normalizeState({
    ...cur,
    ...(patch || {}),
    targets: patch?.targets ? { ...cur.targets, ...patch.targets } : cur.targets,
    snakeTargets: patch?.snakeTargets ? { ...cur.snakeTargets, ...patch.snakeTargets } : cur.snakeTargets,
  });
  try {
    window.localStorage.setItem(PORTAL_BORDER_FX_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  writeCookie(next);
  try {
    window.dispatchEvent(new CustomEvent(PORTAL_BORDER_FX_EVENT, { detail: next }));
  } catch {
    // ignore
  }
  return next;
}

function ensureStyles() {
  if (document.getElementById('errl-portal-border-fx-styles')) return;
  const style = document.createElement('style');
  style.id = 'errl-portal-border-fx-styles';
  style.textContent = `
@property --errl-bfx-angle {
  syntax: '<angle>';
  initial-value: 0deg;
  inherits: false;
}
@keyframes errlPortalBfxSpin {
  to { --errl-bfx-angle: 360deg; }
}
@keyframes errlPortalBfxShuttle {
  0% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
  100% { background-position: 0% 50%; }
}
@keyframes errlPortalBfxComet {
  0% { background-position: -60% 50%; }
  50% { background-position: 160% 50%; }
  100% { background-position: -60% 50%; }
}
@keyframes errlPortalBfxStatic {
  0% { background-position: 0 0; }
  16% { background-position: 19px -13px; }
  33% { background-position: -17px 21px; }
  50% { background-position: 27px 9px; }
  66% { background-position: -23px -19px; }
  83% { background-position: 11px 29px; }
  100% { background-position: 0 0; }
}

.errl-audio-wave-svg {
  position: absolute;
  inset: -16px;
  width: calc(100% + 32px);
  height: calc(100% + 32px);
  pointer-events: none;
  overflow: visible;
  z-index: 22;
}

.errl-audio-wave-svg--inset {
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  z-index: 24;
}

.errl-audio-wave-svg--header {
  inset: auto 0 -16px 0;
  width: 100%;
  height: calc(100% + 16px);
  overflow: visible;
  z-index: 24;
}

.errl-portal-bg-border-frame {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 65;
  display: none;
}

.errl-portal-static-crt {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: -1;
  display: none;
  opacity: 0.14;
  background-image:
    repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.28) 0px, rgba(0, 0, 0, 0.28) 1px, transparent 1px, transparent 3px),
    var(--errl-bfx-noise-url, none);
  background-repeat: repeat, repeat;
  background-size: 100% 3px, 48px 48px;
  mix-blend-mode: screen;
}

html[data-border-fx="static"][data-bfx-crt="1"] .errl-portal-static-crt {
  display: block;
}

html[data-border-fx="static"][data-bfx-crt="1"][data-bfx-anim="1"] .errl-portal-static-crt {
  animation: errlPortalBfxStatic var(--errl-bfx-dur, 0.36s) steps(6) infinite;
  animation-play-state: var(--errl-bfx-play, running);
}

html[data-border-fx]:not([data-border-fx="off"])[data-bfx-background="1"] .errl-portal-bg-border-frame,
html[data-snake-bg="1"] .errl-portal-bg-border-frame {
  display: block;
}

html:not([data-border-fx])[data-snake-bg="1"] .errl-portal-bg-border-frame::before,
html[data-border-fx="off"][data-snake-bg="1"] .errl-portal-bg-border-frame::before,
html[data-bfx-background="0"][data-snake-bg="1"] .errl-portal-bg-border-frame::before {
  display: none;
}

.errl-portal-snake-layer {
  position: absolute;
  inset: -16px;
  width: calc(100% + 32px);
  height: calc(100% + 32px);
  pointer-events: none;
  overflow: visible;
  z-index: 30;
}

.errl-portal-snake-layer.errl-snake-target--header {
  inset: 0 0 -16px 0;
  width: 100%;
  height: calc(100% + 16px);
  overflow: visible;
}

.errl-portal-snake-layer.errl-snake-target--drawer {
  inset: 0 -16px 0 0;
  width: calc(100% + 16px);
  height: 100%;
  overflow: visible;
}

.errl-portal-snake-layer.errl-snake-target--background {
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.errl-portal-snake-rail {
  position: absolute;
  border-style: solid;
  border-color: rgba(139, 92, 246, 0.42);
  pointer-events: none;
  box-sizing: border-box;
}

.errl-portal-snake-canvas {
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.errl-portal-snake-head {
  position: absolute;
  left: 0;
  top: 0;
  width: 21px;
  height: 21px;
  margin-left: -10.5px;
  margin-top: -10.5px;
  border-radius: 50%;
  border: 1.7px solid #34e1ff;
  background: #06131c;
  box-shadow: 0 0 8px rgba(52, 225, 255, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  will-change: transform;
  overflow: hidden;
}

.errl-portal-bg-border-frame::before {
  content: '';
  position: absolute;
  inset: 0;
  padding: max(3px, var(--errl-bfx-width, 3px));
  background: linear-gradient(120deg, #34e1ff, #ff34f5, #f5ffb7, #00f5a0, #34e1ff);
  background-size: 300% 300%;
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  pointer-events: none;
}

html[data-border-fx="diffraction"][data-bfx-background="1"] .errl-portal-bg-border-frame::before {
  background: conic-gradient(from var(--errl-bfx-angle), #ff00ff, #00ffff, #ffff00, #00f5a0, #ff00ff);
  animation: errlPortalBfxSpin var(--errl-bfx-dur, 8s) linear infinite var(--errl-bfx-dir, normal);
  animation-play-state: var(--errl-bfx-play, running);
}
html[data-border-fx="jumper"][data-bfx-background="1"] .errl-portal-bg-border-frame::before {
  background: conic-gradient(from var(--errl-bfx-angle), #0ea5e9, #8b5cf6, #ec4899, #34e1ff, #0ea5e9);
  animation: errlPortalBfxSpin var(--errl-bfx-dur, 6s) linear infinite var(--errl-bfx-dir, normal);
  animation-play-state: var(--errl-bfx-play, running);
}
html[data-border-fx="static"][data-bfx-background="1"] .errl-portal-bg-border-frame::before {
  background: var(--errl-bfx-noise-url, none) repeat;
  background-size: 48px 48px;
  animation: none;
}
html[data-border-fx="static"][data-bfx-anim="1"][data-bfx-background="1"] .errl-portal-bg-border-frame::before {
  animation: errlPortalBfxStatic var(--errl-bfx-dur, 0.36s) steps(6) infinite;
  animation-play-state: var(--errl-bfx-play, running);
}
html[data-border-fx="snake-css"][data-bfx-background="1"] .errl-portal-bg-border-frame::before {
  background: conic-gradient(from var(--errl-bfx-angle), rgba(139,92,246,0.2) 0deg 250deg, #ff0080 280deg, #00f5a0 325deg, #34e1ff 348deg, #fff 358deg, rgba(139,92,246,0.2) 360deg);
  animation: errlPortalBfxSpin var(--errl-bfx-dur, 4.2s) linear infinite var(--errl-bfx-dir, normal);
  animation-play-state: var(--errl-bfx-play, running);
}
html[data-border-fx="audio"][data-bfx-background="1"] .errl-portal-bg-border-frame::before {
  opacity: 0 !important;
}

/* Header target */
html[data-border-fx="diffraction"][data-bfx-header="1"] .errl-header::after,
html[data-border-fx="jumper"][data-bfx-header="1"] .errl-header::after {
  background: linear-gradient(90deg, #ff00ff, #00ffff, #ffff00, #00f5a0, #ff00ff);
  background-size: 260% 100%;
  animation: errlPortalBfxShuttle var(--errl-bfx-dur, 5s) ease-in-out infinite var(--errl-bfx-dir, normal);
  animation-play-state: var(--errl-bfx-play, running);
  height: var(--errl-bfx-width, 2px);
}
html[data-border-fx="static"][data-bfx-header="1"] .errl-header::after {
  background: var(--errl-bfx-noise-url, none) repeat;
  background-size: 48px 48px;
  animation: none;
  height: var(--errl-bfx-width, 2.5px);
}
html[data-border-fx="static"][data-bfx-anim="1"][data-bfx-header="1"] .errl-header::after {
  animation: errlPortalBfxStatic var(--errl-bfx-dur, 0.36s) steps(6) infinite;
  animation-play-state: var(--errl-bfx-play, running);
}
html[data-border-fx="snake-css"][data-bfx-header="1"] .errl-header::after {
  background: linear-gradient(90deg, rgba(139,92,246,0.18) 0%, #ff0080 35%, #00f5a0 48%, #34e1ff 55%, #fff 58%, rgba(139,92,246,0.18) 72%);
  background-size: 220% 100%;
  animation: errlPortalBfxComet var(--errl-bfx-dur, 3.6s) ease-in-out infinite var(--errl-bfx-dir, normal);
  animation-play-state: var(--errl-bfx-play, running);
  height: var(--errl-bfx-width, 2.5px);
}
html[data-border-fx="audio"][data-bfx-header="1"] .errl-header::after {
  opacity: 0 !important;
}

/* Cards target */
html[data-border-fx="diffraction"][data-bfx-cards="1"] :is(.errl-static-card, .studio-card, .vault-card, .card, .box, .gallery-card) {
  border-color: rgba(255, 52, 245, 0.58) !important;
  box-shadow: 0 0 14px rgba(52, 225, 255, 0.2), inset 0 0 0 1px rgba(245, 255, 183, 0.28);
}
html[data-border-fx="jumper"][data-bfx-cards="1"] :is(.errl-static-card, .studio-card, .vault-card, .card, .box, .gallery-card) {
  border-color: rgba(139, 92, 246, 0.65) !important;
  box-shadow: 0 0 14px rgba(14, 165, 233, 0.22);
}
html[data-border-fx="static"][data-bfx-cards="1"] :is(.errl-static-card, .studio-card, .vault-card, .card, .box, .gallery-card) {
  border-color: rgba(226, 232, 240, 0.52) !important;
  box-shadow: 0 0 10px rgba(255, 255, 255, 0.14);
}
html[data-border-fx="snake-css"][data-bfx-cards="1"] :is(.errl-static-card, .studio-card, .vault-card, .card, .box, .gallery-card) {
  border-color: rgba(52, 225, 255, 0.62) !important;
  box-shadow: 0 0 14px rgba(255, 0, 128, 0.2);
}
html[data-border-fx="audio"][data-bfx-cards="1"] :is(.errl-static-card, .studio-card, .vault-card, .card, .box, .gallery-card) {
  border-color: rgba(52, 225, 255, calc(0.32 + var(--audio-wave-energy, 0.45) * 0.55)) !important;
  box-shadow: 0 0 calc(6px + var(--audio-wave-energy, 0.45) * 14px) rgba(52, 225, 255, 0.28);
}

/* Browse Drawer sheet perimeter target */
html[data-border-fx="diffraction"][data-bfx-drawer="1"] .errl-browse-drawer__sheet::before {
  padding: var(--errl-bfx-width, 2px) var(--errl-bfx-width, 2px) var(--errl-bfx-width, 2px) 0 !important;
  background: conic-gradient(from var(--errl-bfx-angle), #ff00ff, #00ffff, #ffff00, #00f5a0, #ff00ff) !important;
  background-size: 100% 100% !important;
  animation: errlPortalBfxSpin var(--errl-bfx-dur, 7s) linear infinite var(--errl-bfx-dir, normal) !important;
  animation-play-state: var(--errl-bfx-play, running) !important;
}
html[data-border-fx="jumper"][data-bfx-drawer="1"] .errl-browse-drawer__sheet::before {
  padding: var(--errl-bfx-width, 2px) var(--errl-bfx-width, 2px) var(--errl-bfx-width, 2px) 0 !important;
  background: conic-gradient(from var(--errl-bfx-angle), #0ea5e9, #8b5cf6, #ec4899, #34e1ff, #0ea5e9) !important;
  background-size: 100% 100% !important;
  animation: errlPortalBfxSpin var(--errl-bfx-dur, 5.5s) linear infinite var(--errl-bfx-dir, normal) !important;
  animation-play-state: var(--errl-bfx-play, running) !important;
}
html[data-border-fx="static"][data-bfx-drawer="1"] .errl-browse-drawer__sheet::before {
  padding: var(--errl-bfx-width, 2px) var(--errl-bfx-width, 2px) var(--errl-bfx-width, 2px) 0 !important;
  background: var(--errl-bfx-noise-url, none) repeat !important;
  background-size: 48px 48px !important;
  animation: none !important;
}
html[data-border-fx="static"][data-bfx-anim="1"][data-bfx-drawer="1"] .errl-browse-drawer__sheet::before {
  animation: errlPortalBfxStatic var(--errl-bfx-dur, 0.36s) steps(6) infinite !important;
  animation-play-state: var(--errl-bfx-play, running) !important;
}
html[data-border-fx="snake-css"][data-bfx-drawer="1"] .errl-browse-drawer__sheet::before {
  padding: var(--errl-bfx-width, 2px) var(--errl-bfx-width, 2px) var(--errl-bfx-width, 2px) 0 !important;
  background: conic-gradient(from var(--errl-bfx-angle), rgba(139,92,246,0.22) 0deg 250deg, #ff0080 280deg, #00f5a0 325deg, #34e1ff 348deg, #fff 358deg, rgba(139,92,246,0.22) 360deg) !important;
  background-size: 100% 100% !important;
  animation: errlPortalBfxSpin var(--errl-bfx-dur, 3.8s) linear infinite var(--errl-bfx-dir, normal) !important;
  animation-play-state: var(--errl-bfx-play, running) !important;
}
html[data-border-fx="audio"][data-bfx-drawer="1"] .errl-browse-drawer__sheet::before {
  opacity: 0 !important;
}

/* Style Pop-Out live self-preview */
html[data-border-fx="audio"] .errl-style-popout {
  border-color: transparent !important;
}
html[data-border-fx="audio"] .errl-style-popout::before {
  opacity: 0 !important;
}
html[data-border-fx]:not([data-border-fx="off"]):not([data-border-fx="audio"]) .errl-style-popout {
  border-color: transparent !important;
  overflow: visible !important;
}
html[data-border-fx]:not([data-border-fx="off"]):not([data-border-fx="audio"]) .errl-style-popout::before {
  inset: 0 !important;
  height: auto !important;
  border-radius: inherit !important;
  padding: var(--errl-bfx-width, 2px) !important;
  opacity: 1 !important;
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  z-index: 5;
}
html[data-border-fx="diffraction"] .errl-style-popout::before {
  background: conic-gradient(from var(--errl-bfx-angle), #ff00ff, #00ffff, #ffff00, #00f5a0, #ff00ff) !important;
  animation: errlPortalBfxSpin var(--errl-bfx-dur, 7s) linear infinite var(--errl-bfx-dir, normal) !important;
  animation-play-state: var(--errl-bfx-play, running) !important;
}
html[data-border-fx="jumper"] .errl-style-popout::before {
  background: conic-gradient(from var(--errl-bfx-angle), #0ea5e9, #8b5cf6, #ec4899, #34e1ff, #0ea5e9) !important;
  animation: errlPortalBfxSpin var(--errl-bfx-dur, 5.5s) linear infinite var(--errl-bfx-dir, normal) !important;
  animation-play-state: var(--errl-bfx-play, running) !important;
}
html[data-border-fx="static"] .errl-style-popout::before {
  background: var(--errl-bfx-noise-url, none) repeat !important;
  background-size: 48px 48px !important;
  animation: none !important;
}
html[data-border-fx="static"][data-bfx-anim="1"] .errl-style-popout::before {
  animation: errlPortalBfxStatic var(--errl-bfx-dur, 0.36s) steps(6) infinite !important;
  animation-play-state: var(--errl-bfx-play, running) !important;
}
html[data-border-fx="snake-css"] .errl-style-popout::before {
  background: conic-gradient(from var(--errl-bfx-angle), rgba(139,92,246,0.22) 0deg 250deg, #ff0080 280deg, #00f5a0 325deg, #34e1ff 348deg, #fff 358deg, rgba(139,92,246,0.22) 360deg) !important;
  animation: errlPortalBfxSpin var(--errl-bfx-dur, 3.8s) linear infinite var(--errl-bfx-dir, normal) !important;
  animation-play-state: var(--errl-bfx-play, running) !important;
}

/* Browse Drawer community divider target */
html[data-border-fx="diffraction"][data-bfx-divider="1"] .errl-browse-group--community::before {
  background: linear-gradient(90deg, #ff00ff, #00ffff, #ffff00, #00f5a0, #ff00ff) !important;
  background-size: 260% 100% !important;
  animation: errlPortalBfxShuttle var(--errl-bfx-dur, 4.2s) ease-in-out infinite var(--errl-bfx-dir, normal) !important;
  animation-play-state: var(--errl-bfx-play, running) !important;
  box-shadow: 0 0 8px rgba(52, 225, 255, 0.45);
}
html[data-border-fx="jumper"][data-bfx-divider="1"] .errl-browse-group--community::before {
  background: linear-gradient(90deg, #0ea5e9, #8b5cf6, #ec4899, #34e1ff, #0ea5e9) !important;
  background-size: 280% 100% !important;
  animation: errlPortalBfxShuttle var(--errl-bfx-dur, 5s) steps(6) infinite var(--errl-bfx-dir, normal) !important;
  animation-play-state: var(--errl-bfx-play, running) !important;
}
html[data-border-fx="static"][data-bfx-divider="1"] .errl-browse-group--community::before {
  height: 3px;
  background: var(--errl-bfx-noise-url, none) repeat !important;
  background-size: 48px 48px !important;
  animation: none !important;
}
html[data-border-fx="static"][data-bfx-anim="1"][data-bfx-divider="1"] .errl-browse-group--community::before {
  animation: errlPortalBfxStatic var(--errl-bfx-dur, 0.36s) steps(6) infinite !important;
  animation-play-state: var(--errl-bfx-play, running) !important;
}
html[data-border-fx="snake-css"][data-bfx-divider="1"] .errl-browse-group--community::before {
  height: 2.5px;
  background: linear-gradient(90deg, rgba(139,92,246,0.16) 0%, #ff0080 35%, #00f5a0 48%, #34e1ff 55%, #fff 58%, rgba(139,92,246,0.16) 72%) !important;
  background-size: 220% 100% !important;
  animation: errlPortalBfxComet 3.2s ease-in-out infinite !important;
  box-shadow: 0 0 10px rgba(52, 225, 255, 0.55);
}
html[data-border-fx="audio"][data-bfx-divider="1"] .errl-browse-group--community::before {
  height: calc(2px + var(--audio-wave-energy, 0.45) * 2.5px);
  background: linear-gradient(90deg, #34e1ff, #ff34f5, #f5ffb7, #00f5a0, #34e1ff) !important;
  background-size: 240% 100% !important;
  animation: errlPortalBfxShuttle 4.5s ease-in-out infinite !important;
  box-shadow: 0 0 calc(5px + var(--audio-wave-energy, 0.45) * 12px) rgba(52, 225, 255, 0.6);
  transition: height 80ms ease-out;
}

@media (prefers-reduced-motion: reduce) {
  .errl-portal-bg-border-frame::before,
  .errl-portal-static-crt,
  .errl-style-popout::before,
  .errl-browse-group--community::before,
  .errl-browse-drawer__sheet::before {
    animation: none !important;
  }
}
`;
  document.head.appendChild(style);
}

function getWaveY(type, val, amp) {
  if (type === 'triangle') return (2 / Math.PI) * Math.asin(Math.sin(val)) * amp;
  if (type === 'square') return Math.sign(Math.sin(val)) * amp;
  if (type === 'sawtooth') {
    const t = Math.tan(val / 2);
    if (Math.abs(t) < 1e-4) return 0;
    return (-2 / Math.PI) * Math.atan(1.0 / t) * amp;
  }
  if (type === 'pulse') {
    const s = Math.sin(val);
    return (s > 0.45 ? 1 : -0.35) * amp;
  }
  return Math.sin(val) * amp;
}

function buildPerimeter(w, h, r, step, shapeMode = 'closed') {
  const pts = [];
  const dists = [0];
  let totalDist = 0;
  if (w <= 20 || h <= 20) return { pts, dists, totalDist, closed: shapeMode === 'closed' };
  const er = Math.max(0, Math.min(r, w / 2, h / 2));

  if (shapeMode === 'bottom') {
    for (let x = 2; x <= w - 2; x += step) {
      pts.push({ x, y: h - 1, nx: 0, ny: 1, c: false });
    }
    if (pts[pts.length - 1]?.x < w - 2) {
      pts.push({ x: w - 2, y: h - 1, nx: 0, ny: 1, c: false });
    }
  } else if (shapeMode === 'drawer-3side') {
    // Open U-path: top edge (left->right) -> top-right arc -> right edge -> bottom-right arc -> bottom edge (right->left)
    const inset = 3;
    const iw = Math.max(20, w - inset);
    const ih = Math.max(20, h - inset * 2);
    const dr = Math.max(0, Math.min(er, iw / 2, ih / 2));
    for (let x = 0; x <= iw - dr; x += step) pts.push({ x, y: inset, nx: 0, ny: -1, c: false });
    for (let a = -90; a <= 0; a += 24) {
      const rad = (a * Math.PI) / 180;
      pts.push({ x: iw - dr + dr * Math.cos(rad), y: inset + dr + dr * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
    }
    for (let y = inset + dr; y <= inset + ih - dr; y += step) pts.push({ x: iw, y, nx: 1, ny: 0, c: false });
    for (let a = 0; a <= 90; a += 24) {
      const rad = (a * Math.PI) / 180;
      pts.push({ x: iw - dr + dr * Math.cos(rad), y: inset + ih - dr + dr * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
    }
    for (let x = iw - dr; x >= 0; x -= step) pts.push({ x, y: inset + ih, nx: 0, ny: 1, c: false });
  } else {
    for (let x = er; x <= w - er; x += step) pts.push({ x, y: 0, nx: 0, ny: -1, c: false });
    for (let a = -90; a <= 0; a += 24) {
      const rad = (a * Math.PI) / 180;
      pts.push({ x: w - er + er * Math.cos(rad), y: er + er * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
    }
    for (let y = er; y <= h - er; y += step) pts.push({ x: w, y, nx: 1, ny: 0, c: false });
    for (let a = 0; a <= 90; a += 24) {
      const rad = (a * Math.PI) / 180;
      pts.push({ x: w - er + er * Math.cos(rad), y: h - er + er * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
    }
    for (let x = w - er; x >= er; x -= step) pts.push({ x, y: h, nx: 0, ny: 1, c: false });
    for (let a = 90; a <= 180; a += 24) {
      const rad = (a * Math.PI) / 180;
      pts.push({ x: er + er * Math.cos(rad), y: h - er + er * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
    }
    for (let y = h - er; y >= er; y -= step) pts.push({ x: 0, y, nx: -1, ny: 0, c: false });
    for (let a = 180; a < 270; a += 24) {
      const rad = (a * Math.PI) / 180;
      pts.push({ x: er + er * Math.cos(rad), y: er + er * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
    }
  }
  for (let i = 1; i < pts.length; i += 1) {
    totalDist += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    dists.push(totalDist);
  }
  return { pts, dists, totalDist, closed: shapeMode === 'closed' };
}

let audioLoopDestroy = null;
let bgFrameEl = null;
let staticCrtEl = null;
const portalMic = { active: false, ctx: null, analyser: null, stream: null, data: null };

function stopPortalMic() {
  try {
    if (portalMic.stream) portalMic.stream.getTracks().forEach((tr) => tr.stop());
    if (portalMic.ctx) portalMic.ctx.close().catch(() => {});
  } catch {
    // ignore
  }
  portalMic.active = false;
  portalMic.ctx = null;
  portalMic.analyser = null;
  portalMic.stream = null;
  portalMic.data = null;
}

export function isPortalAudioMicActive() {
  return Boolean(portalMic.active);
}

export async function togglePortalAudioMic() {
  if (portalMic.active) {
    stopPortalMic();
    window.dispatchEvent(new CustomEvent(PORTAL_MIC_STATUS_EVENT, { detail: { active: false, error: null } }));
    return { active: false, error: null };
  }
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    const res = { active: false, error: 'Mic API unavailable — using ambient wave.' };
    window.dispatchEvent(new CustomEvent(PORTAL_MIC_STATUS_EVENT, { detail: res }));
    return res;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioContextCtor();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    const source = ctx.createMediaStreamSource(stream);
    source.connect(analyser);
    portalMic.active = true;
    portalMic.ctx = ctx;
    portalMic.analyser = analyser;
    portalMic.stream = stream;
    portalMic.data = new Uint8Array(analyser.frequencyBinCount);
    const res = { active: true, error: null };
    window.dispatchEvent(new CustomEvent(PORTAL_MIC_STATUS_EVENT, { detail: res }));
    return res;
  } catch {
    stopPortalMic();
    const res = { active: false, error: 'Mic declined — using ambient wave.' };
    window.dispatchEvent(new CustomEvent(PORTAL_MIC_STATUS_EVENT, { detail: res }));
    return res;
  }
}

function ensureBgFrame() {
  if (!bgFrameEl || !bgFrameEl.isConnected) {
    bgFrameEl = document.createElement('div');
    bgFrameEl.className = 'errl-portal-bg-border-frame';
    bgFrameEl.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bgFrameEl);
  }
  return bgFrameEl;
}

function ensureStaticCrt() {
  if (!staticCrtEl || !staticCrtEl.isConnected) {
    staticCrtEl = document.createElement('div');
    staticCrtEl.className = 'errl-portal-static-crt';
    staticCrtEl.setAttribute('aria-hidden', 'true');
    document.body.appendChild(staticCrtEl);
  }
  return staticCrtEl;
}

function makeDynamicNoiseTile(mono = true, tintHex = '#34e1ff') {
  if (typeof document === 'undefined') return '';
  if (mono) return makeNoiseTileDataUrl();
  const size = 48;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const hex = (tintHex || '#34e1ff').replace('#', '');
  const tr = parseInt(hex.slice(0, 2), 16) || 52;
  const tg = parseInt(hex.slice(2, 4), 16) || 225;
  const tb = parseInt(hex.slice(4, 6), 16) || 255;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (Math.random() > 0.48) {
      d[i] = 8; d[i + 1] = 16; d[i + 2] = 22; d[i + 3] = 70;
    } else {
      const k = 0.55 + Math.random() * 0.45;
      d[i] = Math.min(255, Math.floor(tr * k + Math.random() * 45));
      d[i + 1] = Math.min(255, Math.floor(tg * k + Math.random() * 45));
      d[i + 2] = Math.min(255, Math.floor(tb * k + Math.random() * 45));
      d[i + 3] = 225;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

function startAudioWaveOverlay(getState) {
  if (audioLoopDestroy) audioLoopDestroy();
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const entries = new Map();
  let uid = 1;
  let rafId = null;
  let lastDraw = 0;
  let time = 0;
  let stopped = false;

  const measure = (entry) => {
    const w = entry.el.clientWidth;
    const h = entry.el.clientHeight;
    const r = parseFloat(window.getComputedStyle(entry.el).borderTopLeftRadius) || 0;
    if (entry.shapeMode === 'bottom') {
      if (w > 20 && h > 20) {
        entry.svg.setAttribute('viewBox', `0 0 ${w} ${h + CANVAS_PAD}`);
      }
      entry.geom = buildPerimeter(w, h, 0, 12, 'bottom');
    } else if (entry.shapeMode === 'drawer-3side') {
      if (w > 20 && h > 20) entry.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      entry.geom = buildPerimeter(w, h, r, 12, 'drawer-3side');
    } else if (entry.inset > 0) {
      const iw = Math.max(20, w - entry.inset * 2);
      const ih = Math.max(20, h - entry.inset * 2);
      if (w > 20 && h > 20) entry.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      entry.geom = buildPerimeter(iw, ih, Math.max(0, r - entry.inset * 0.5), 12, 'closed');
    } else {
      if (w > 20 && h > 20) {
        entry.svg.setAttribute('viewBox', `${-CANVAS_PAD} ${-CANVAS_PAD} ${w + CANVAS_PAD * 2} ${h + CANVAS_PAD * 2}`);
      }
      entry.geom = buildPerimeter(w, h, r, 12, 'closed');
    }
  };

  const syncTargets = () => {
    const st = getState();
    const want = [];
    if (st.targets.header) {
      const h = document.querySelector('.errl-header');
      if (h) want.push(h);
    }
    if (st.targets.drawer) {
      const d = document.querySelector('dialog#errl-browse-drawer[open] .errl-browse-drawer__sheet');
      if (d) want.push(d);
    }
    if (st.targets.background) {
      want.push(ensureBgFrame());
    }
    const popout = document.querySelector('.errl-style-popout:not(.is-collapsed)');
    if (popout) want.push(popout);
    const wantSet = new Set(want);
    for (const [el, entry] of entries.entries()) {
      if (!wantSet.has(el) || !el.isConnected) {
        if (entry.ro) entry.ro.disconnect();
        entry.svg.remove();
        entries.delete(el);
      } else if (!entry.svg.isConnected || !el.contains(entry.svg)) {
        el.appendChild(entry.svg);
        measure(entry);
      }
    }
    for (const el of wantSet) {
      if (entries.has(el)) continue;
      const shapeMode = el.classList?.contains('errl-header')
        ? 'bottom'
        : el.classList?.contains('errl-browse-drawer__sheet')
          ? 'drawer-3side'
          : 'closed';
      const inset = shapeMode === 'closed' && el.classList?.contains('errl-portal-bg-border-frame') ? 6 : 0;
      const gradId = `errl-p-aw-${uid++}`;
      const svg = document.createElementNS(SVG_NS, 'svg');
      const svgClass = shapeMode === 'bottom'
        ? 'errl-audio-wave-svg errl-audio-wave-svg--header'
        : shapeMode === 'drawer-3side' || inset > 0
          ? 'errl-audio-wave-svg errl-audio-wave-svg--inset'
          : 'errl-audio-wave-svg';
      svg.setAttribute('class', svgClass);
      svg.setAttribute('aria-hidden', 'true');
      const defs = document.createElementNS(SVG_NS, 'defs');
      const grad = document.createElementNS(SVG_NS, 'linearGradient');
      grad.setAttribute('id', gradId);
      AUDIO_GRADIENT_STOPS.rainbow.forEach(([o, c]) => {
        const stop = document.createElementNS(SVG_NS, 'stop');
        stop.setAttribute('offset', o);
        stop.setAttribute('stop-color', c);
        grad.appendChild(stop);
      });
      defs.appendChild(grad);
      svg.appendChild(defs);
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', `url(#${gradId})`);
      path.setAttribute('stroke-linejoin', 'round');
      path.setAttribute('stroke-linecap', 'round');
      svg.appendChild(path);
      el.appendChild(svg);
      const entry = { el, svg, path, grad, gradId, gradStyle: 'rainbow', shapeMode, inset, geom: { pts: [], dists: [], totalDist: 0, closed: true }, ro: null };
      measure(entry);
      if (typeof ResizeObserver !== 'undefined') {
        entry.ro = new ResizeObserver(() => measure(entry));
        entry.ro.observe(el);
      }
      entries.set(el, entry);
    }
  };

  const resolveStroke = (entry, style, customColor) => {
    if (style === 'cyan') return '#34e1ff';
    if (style === 'magenta') return '#ff34f5';
    if (style === 'color') return customColor || '#ec4899';
    if (AUDIO_GRADIENT_STOPS[style] && entry.gradStyle !== style) {
      entry.gradStyle = style;
      while (entry.grad.firstChild) entry.grad.removeChild(entry.grad.firstChild);
      AUDIO_GRADIENT_STOPS[style].forEach(([o, c]) => {
        const stop = document.createElementNS(SVG_NS, 'stop');
        stop.setAttribute('offset', o);
        stop.setAttribute('stop-color', c);
        entry.grad.appendChild(stop);
      });
    }
    return `url(#${entry.gradId})`;
  };

  const tick = (now) => {
    rafId = null;
    if (stopped || document.hidden) return;
    const st = getState();
    if (now - lastDraw >= 33) {
      lastDraw = now;
      if (!st.audioPaused) {
        time += st.audioBand === 'bass' ? 0.08 : st.audioBand === 'treble' ? 0.28 : 0.16;
      }
      let energy = st.audioPaused
        ? 0.35
        : 0.48 + Math.sin(time * 0.7) * 0.28 + Math.sin(time * 1.9) * 0.14;
      if (!st.audioPaused && portalMic.active && portalMic.analyser && portalMic.data) {
        portalMic.analyser.getByteFrequencyData(portalMic.data);
        let sum = 0;
        for (let i = 0; i < portalMic.data.length; i += 1) sum += portalMic.data[i];
        energy = Math.min(1, (sum / portalMic.data.length / 255) * 2.2);
      }
      energy = Math.max(0.1, Math.min(1, energy));
      document.documentElement.style.setProperty('--audio-wave-energy', energy.toFixed(2));
      syncTargets();
      const amp = Math.min(10, 2.8 * (0.55 + energy * 0.9) * (st.audioGain || 1));
      const baseFreq = (st.audioBand === 'bass' ? 0.032 : st.audioBand === 'treble' ? 0.12 : 0.068) * (st.audioFreq || 1);
      const styleKey = st.audioStyle || 'rainbow';
      window.__errlAudioWaveLive = {
        active: !st.audioPaused,
        time,
        amp,
        freq: baseFreq,
        shape: st.audioShape || 'sine',
        pulseCorners: st.audioPulseCorners !== false,
      };
      for (const entry of entries.values()) {
        const { pts, dists, totalDist, closed } = entry.geom;
        if (pts.length < 2) continue;
        entry.path.setAttribute('stroke', resolveStroke(entry, styleKey, st.audioColor));
        entry.path.setAttribute('stroke-width', String(st.audioWidth || 2));
        if (AUDIO_GRADIENT_STOPS[styleKey]) {
          entry.grad.setAttribute('gradientTransform', `rotate(${((time * 30) % 360).toFixed(1)} 0.5 0.5)`);
        }
        const cycles = Math.max(1, Math.round((totalDist * baseFreq) / (2 * Math.PI)));
        const adj = (cycles * 2 * Math.PI) / Math.max(1, totalDist);
        const off = entry.inset || 0;
        let d = '';
        for (let i = 0; i < pts.length; i += 1) {
          const localAmp = !st.audioPulseCorners && pts[i].c ? 0 : amp;
          const w = getWaveY(st.audioShape || 'sine', dists[i] * adj + time, localAmp);
          d += `${i === 0 ? 'M' : 'L'} ${(off + pts[i].x + pts[i].nx * w).toFixed(1)},${(off + pts[i].y + pts[i].ny * w).toFixed(1)} `;
        }
        entry.path.setAttribute('d', closed === false ? d.trim() : `${d}Z`);
      }
    }
    if (!reduced && !st.audioPaused) rafId = requestAnimationFrame(tick);
  };

  syncTargets();
  if (!reduced) {
    rafId = requestAnimationFrame(tick);
  } else {
    tick(performance.now());
  }

  let obs = null;
  if (typeof MutationObserver !== 'undefined') {
    obs = new MutationObserver(syncTargets);
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
  }

  audioLoopDestroy = () => {
    stopped = true;
    stopPortalMic();
    window.__errlAudioWaveLive = { active: false, time: 0, amp: 0, freq: 0.068, shape: 'sine', pulseCorners: true };
    if (rafId) cancelAnimationFrame(rafId);
    if (obs) obs.disconnect();
    for (const entry of entries.values()) {
      if (entry.ro) entry.ro.disconnect();
      entry.svg.remove();
    }
    entries.clear();
    audioLoopDestroy = null;
  };
}

let snakeLoopDestroy = null;
const SNAKE_HUES = Array.from({ length: 360 }, (_, h) => `hsl(${h}, 96%, 60%)`);

function getPortalAvatarUrl() {
  try {
    const snap = getCachedSessionSnapshot?.();
    if (snap?.user?.avatarUrl) return snap.user.avatarUrl;
    const img = document.querySelector('#errl-account-btn img, .errl-browse-mini__avatar');
    if (img && img.getAttribute('src')) return img.getAttribute('src');
  } catch {
    // ignore
  }
  return null;
}

function makeCanonicalErrlHead() {
  const wrap = document.createElement('div');
  wrap.className = 'errl-portal-snake-head errl-portal-snake-head--errl';
  const img = document.createElement('img');
  img.src = ERRL_FACE_SVG_URL;
  img.alt = '';
  img.decoding = 'async';
  img.draggable = false;
  img.style.cssText = 'width:100%;height:100%;object-fit:cover;transform:scale(1.28);display:block;';
  wrap.appendChild(img);
  return wrap;
}

function makeAvatarSnakeHead(avatarUrl) {
  if (!avatarUrl) return makeCanonicalErrlHead();
  const wrap = document.createElement('div');
  wrap.className = 'errl-portal-snake-head errl-portal-snake-head--avatar';
  const img = document.createElement('img');
  img.src = avatarUrl;
  img.alt = '';
  img.decoding = 'async';
  img.draggable = false;
  img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
  wrap.appendChild(img);
  return wrap;
}

function resolvePortalHeadState(rawMode) {
  const m = VALID_SNAKE_HEAD_MODES.has(rawMode) ? rawMode : 'auto';
  const avatarUrl = getPortalAvatarUrl();
  const effectiveMode = m === 'auto' ? (avatarUrl ? 'avatar' : 'errl') : m;
  return { rawMode: m, effectiveMode, avatarUrl, key: `${m}|${effectiveMode}|${avatarUrl || ''}` };
}

function buildEntryHeads(entry, rawMode) {
  const resolved = resolvePortalHeadState(rawMode);
  entry.headKey = resolved.key;
  entry.headsContainer.innerHTML = '';
  entry.heads = [];
  if (resolved.effectiveMode === 'errl') {
    const el = makeCanonicalErrlHead();
    entry.headsContainer.appendChild(el);
    entry.heads.push({ el, offsetFrac: 0 });
  } else if (resolved.effectiveMode === 'avatar') {
    const el = makeAvatarSnakeHead(resolved.avatarUrl);
    entry.headsContainer.appendChild(el);
    entry.heads.push({ el, offsetFrac: 0 });
  } else if (resolved.effectiveMode === 'both') {
    const errlEl = makeCanonicalErrlHead();
    const avEl = makeAvatarSnakeHead(resolved.avatarUrl);
    entry.headsContainer.appendChild(errlEl);
    entry.headsContainer.appendChild(avEl);
    entry.heads.push({ el: errlEl, offsetFrac: 0 });
    entry.heads.push({ el: avEl, offsetFrac: 0.5 });
  }
}

function getRoundedMetrics(w, h, rawR, shapeMode = 'closed') {
  const r = Math.min(Math.max(0, rawR || 0), w / 2, h / 2);
  if (shapeMode === 'bottom') {
    const len = Math.max(20, w - 4);
    return { w, h, r: 0, sh: len, sv: 0, arc: 0, total: len, shapeMode: 'bottom', closed: false };
  }
  if (shapeMode === 'drawer-3side') {
    const sh = Math.max(0, w - r);
    const sv = Math.max(0, h - 2 * r);
    const arc = (Math.PI / 2) * r;
    return { w, h, r, sh, sv, arc, total: sh * 2 + sv + arc * 2, shapeMode: 'drawer-3side', closed: false };
  }
  const sh = Math.max(0, w - 2 * r);
  const sv = Math.max(0, h - 2 * r);
  const arc = (Math.PI / 2) * r;
  return { w, h, r, sh, sv, arc, total: 2 * (sh + sv) + 4 * arc, shapeMode: 'closed', closed: true };
}

function pingPongDist(d, total) {
  if (total <= 0) return 0;
  const span = total * 2;
  const mod = ((d % span) + span) % span;
  return mod <= total ? mod : span - mod;
}

function sampleRect(m, d, out) {
  out.nx = 0; out.ny = -1; out.c = false;
  if (m.total <= 0) { out.x = 0; out.y = 0; return; }
  const { w, h, r, sh, sv, arc, shapeMode } = m;
  if (shapeMode === 'bottom') {
    const s = Math.max(0, Math.min(m.total, d));
    out.x = 2 + s; out.y = h - 1; out.nx = 0; out.ny = 1; return;
  }
  if (shapeMode === 'drawer-3side') {
    let s = Math.max(0, Math.min(m.total, d));
    if (s <= sh) { out.x = s; out.y = 0; out.nx = 0; out.ny = -1; return; } s -= sh;
    if (s <= arc) { const a = -Math.PI / 2 + s / Math.max(1, r); out.x = w - r + Math.cos(a) * r; out.y = r + Math.sin(a) * r; out.nx = Math.cos(a); out.ny = Math.sin(a); out.c = true; return; } s -= arc;
    if (s <= sv) { out.x = w; out.y = r + s; out.nx = 1; out.ny = 0; return; } s -= sv;
    if (s <= arc) { const a = s / Math.max(1, r); out.x = w - r + Math.cos(a) * r; out.y = h - r + Math.sin(a) * r; out.nx = Math.cos(a); out.ny = Math.sin(a); out.c = true; return; } s -= arc;
    out.x = w - r - s; out.y = h; out.nx = 0; out.ny = 1; return;
  }
  let s = ((d % m.total) + m.total) % m.total;
  if (s <= sh) { out.x = r + s; out.y = 0; out.nx = 0; out.ny = -1; return; } s -= sh;
  if (s <= arc) { const a = -Math.PI / 2 + s / r; out.x = w - r + Math.cos(a) * r; out.y = r + Math.sin(a) * r; out.nx = Math.cos(a); out.ny = Math.sin(a); out.c = true; return; } s -= arc;
  if (s <= sv) { out.x = w; out.y = r + s; out.nx = 1; out.ny = 0; return; } s -= sv;
  if (s <= arc) { const a = s / r; out.x = w - r + Math.cos(a) * r; out.y = h - r + Math.sin(a) * r; out.nx = Math.cos(a); out.ny = Math.sin(a); out.c = true; return; } s -= arc;
  if (s <= sh) { out.x = w - r - s; out.y = h; out.nx = 0; out.ny = 1; return; } s -= sh;
  if (s <= arc) { const a = Math.PI / 2 + s / r; out.x = r + Math.cos(a) * r; out.y = h - r + Math.sin(a) * r; out.nx = Math.cos(a); out.ny = Math.sin(a); out.c = true; return; } s -= arc;
  if (s <= sv) { out.x = 0; out.y = h - r - s; out.nx = -1; out.ny = 0; return; } s -= sv;
  const a = Math.PI + s / r; out.x = r + Math.cos(a) * r; out.y = r + Math.sin(a) * r; out.nx = Math.cos(a); out.ny = Math.sin(a); out.c = true;
}

function startBubbleSnakeOverlay(getState) {
  if (snakeLoopDestroy) snakeLoopDestroy();
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const isCompact = Boolean(window.matchMedia?.('(max-width: 640px), (pointer: coarse)').matches);
  const minFrameMs = isCompact ? 32 : 16;
  const maxDots = isCompact ? 18 : 26;
  const entries = new Map();
  let stopped = false;
  let rafId = null;
  let lastAdvanceAt = performance.now();
  let lastDrawAt = 0;
  let hyperStart = null;
  let totalDist = 42;
  const pt = { x: 0, y: 0 };

  const resolveSpecs = () => {
    const st = getState();
    const t = st.snakeTargets || DEFAULT_SNAKE_TARGETS;
    const specs = [];
    if (t.header) {
      const h = document.querySelector('.errl-header');
      if (h) specs.push({ el: h, kind: 'header', shapeMode: 'bottom', inset: 0, pad: 0, padBottom: 16 });
    }
    if (t.drawer) {
      const d = document.querySelector('dialog#errl-browse-drawer[open] .errl-browse-drawer__sheet');
      if (d) specs.push({ el: d, kind: 'drawer', shapeMode: 'drawer-3side', inset: 3, pad: 0, padRight: 16, padBottom: 0 });
    }
    if (t.cards) {
      const card = Array.from(document.querySelectorAll('.errl-static-card, .studio-card, .vault-card, .card, .gallery-card')).find(
        (el) => el.clientWidth > 120 && el.clientHeight > 40 && !el.closest('dialog') && !el.parentElement?.closest('.card')
      );
      if (card) specs.push({ el: card, kind: 'cards', shapeMode: 'closed', inset: 0, pad: CANVAS_PAD, padBottom: CANVAS_PAD });
    }
    if (t.background) {
      specs.push({ el: ensureBgFrame(), kind: 'background', shapeMode: 'closed', inset: 6, pad: 0, padBottom: 0 });
    }
    return specs;
  };

  const syncTargets = () => {
    const st = getState();
    const desiredHeadKey = resolvePortalHeadState(st.snakeHead || 'auto').key;
    const specs = resolveSpecs();
    const wantSet = new Set(specs.map((s) => s.el));
    for (const [el, entry] of entries.entries()) {
      if (!wantSet.has(el) || !el.isConnected) {
        if (entry.ro) entry.ro.disconnect();
        entry.layer.remove();
        entries.delete(el);
      }
    }
    for (const spec of specs) {
      if (entries.has(spec.el)) {
        const ex = entries.get(spec.el);
        if (ex.headKey !== desiredHeadKey) buildEntryHeads(ex, st.snakeHead || 'auto');
        ex.railEl.style.display = ex.shapeMode !== 'closed' || ex.kind === 'background' || st.snakeRailWidth <= 0 ? 'none' : 'block';
        ex.railEl.style.borderWidth = `${st.snakeRailWidth || 1}px`;
        continue;
      }
      const layer = document.createElement('div');
      layer.className = `errl-portal-snake-layer errl-snake-target--${spec.kind}`;
      layer.setAttribute('aria-hidden', 'true');
      const railEl = document.createElement('div');
      railEl.className = 'errl-portal-snake-rail';
      layer.appendChild(railEl);
      const canvas = document.createElement('canvas');
      canvas.className = 'errl-portal-snake-canvas';
      layer.appendChild(canvas);
      const headsContainer = document.createElement('div');
      headsContainer.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
      layer.appendChild(headsContainer);
      const ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) continue;
      const entry = {
        el: spec.el,
        kind: spec.kind,
        shapeMode: spec.shapeMode || 'closed',
        inset: spec.inset,
        pad: spec.pad,
        padRight: spec.padRight ?? spec.pad,
        padBottom: spec.padBottom ?? spec.pad,
        layer,
        railEl,
        canvas,
        ctx,
        headsContainer,
        heads: [],
        headKey: '',
        metrics: getRoundedMetrics(0, 0, 12, spec.shapeMode || 'closed'),
        w: 0,
        h: 0,
        ro: null,
      };
      buildEntryHeads(entry, st.snakeHead || 'auto');
      const measure = () => {
        const fw = spec.el.clientWidth;
        const fh = spec.el.clientHeight;
        if (fw < 40 || fh < 20) return;
        const iw = entry.shapeMode === 'drawer-3side' ? Math.max(24, fw - spec.inset) : Math.max(24, fw - spec.inset * 2);
        const ih = entry.shapeMode === 'bottom' ? fh : Math.max(16, fh - spec.inset * 2);
        const rad = spec.kind === 'background'
          ? 6
          : entry.shapeMode === 'bottom'
            ? 0
            : Math.max(0, (parseFloat(window.getComputedStyle(spec.el).borderTopLeftRadius) || 14) - (spec.pad === 0 ? spec.inset * 0.5 : 0));
        entry.w = fw + spec.pad + entry.padRight;
        entry.h = fh + spec.pad + entry.padBottom;
        canvas.width = entry.w;
        canvas.height = entry.h;
        canvas.style.width = `${entry.w}px`;
        canvas.style.height = `${entry.h}px`;
        entry.metrics = getRoundedMetrics(iw, ih, rad, entry.shapeMode);
        railEl.style.inset = `${spec.pad + spec.inset}px`;
        railEl.style.borderRadius = `${entry.metrics.r}px`;
        railEl.style.borderWidth = `${getState().snakeRailWidth || 1}px`;
        railEl.style.display = entry.shapeMode !== 'closed' || spec.kind === 'background' || getState().snakeRailWidth <= 0 ? 'none' : 'block';
      };
      spec.el.appendChild(layer);
      measure();
      if (typeof ResizeObserver !== 'undefined') {
        entry.ro = new ResizeObserver(measure);
        entry.ro.observe(spec.el);
      }
      entries.set(spec.el, entry);
    }
  };

  const renderAll = (advance, nowPerf = performance.now()) => {
    const st = getState();
    const dt = Math.min(64, Math.max(0, nowPerf - lastAdvanceAt));
    lastAdvanceAt = nowPerf;
    const growthMode = VALID_SNAKE_GROWTH_MODES.has(st.snakeGrowthMode) ? st.snakeGrowthMode : 'manual';
    let fillFrac = Math.max(0.015, Math.min(1, Number(st.snakeCount ?? 25) / 100));
    let effSpeed = Math.max(0.05, Number(st.snakeSpeed || 0.22));
    const nowMs = Date.now();
    if (growthMode === 'perSecond') {
      const sec = new Date(nowMs).getSeconds();
      fillFrac = 0.04 + 0.96 * ((sec + 1) / 60);
    } else if (growthMode === 'perMinute') {
      const min = new Date(nowMs).getMinutes();
      fillFrac = 0.04 + 0.96 * ((min + 1) / 60);
    } else if (growthMode === 'timeOfDay') {
      const d = new Date(nowMs);
      fillFrac = 0.045 + 0.955 * ((d.getHours() * 60 + d.getMinutes()) / 1440);
    } else if (growthMode === 'hyper60s') {
      if (!hyperStart) hyperStart = nowMs;
      const p = ((nowMs - hyperStart) % 60000) / 60000;
      if (p <= 0.5) {
        fillFrac = 0.04 + 0.96 * (p * 2);
        effSpeed = 0.3;
      } else {
        fillFrac = 1;
        effSpeed = 0.3 + (p - 0.5) * 2 * 4.7;
      }
    } else if (Number(st.snakeCount ?? 25) <= 0) {
      fillFrac = 0;
    }

    if (advance) totalDist += effSpeed * (dt / 16.67) * 1.9;

    const awLive = window.__errlAudioWaveLive;
    const rideEnabled = st.snakeRideWave !== false && st.mode === 'audio' && awLive?.active;

    for (const entry of entries.values()) {
      const m = entry.metrics;
      if (m.total <= 0) continue;
      const { ctx, w, h, inset, pad, heads, kind } = entry;
      const trailCount = heads.length === 2 ? 2 : 1;
      const ox = m.shapeMode === 'drawer-3side' ? pad : pad + inset;
      const oy = pad + inset;
      const maxArcFrac = trailCount === 2 ? 0.45 : 0.94;
      const targetLenPx = fillFrac * m.total * maxArcFrac;
      const spacing = targetLenPx <= 0.5 ? 3.2 : Math.max(3.2, targetLenPx / maxDots);
      const count = targetLenPx <= 0.5 ? 0 : Math.min(maxDots, Math.max(1, Math.round(targetLenPx / spacing)));
      const emitRel = totalDist - (heads.length > 0 ? 4.5 : 0);
      const headSlot = Math.floor(emitRel / spacing);
      const targetAwOn = rideEnabled && (
        (kind === 'header' && st.targets.header) ||
        (kind === 'drawer' && st.targets.drawer) ||
        (kind === 'background' && st.targets.background)
      );
      const cycles = targetAwOn ? Math.max(1, Math.round((m.total * awLive.freq) / (2 * Math.PI))) : 1;
      const adjAwFreq = targetAwOn ? (cycles * 2 * Math.PI) / Math.max(1, m.total) : 0;

      const snakePos = VALID_SNAKE_POSITIONS.has(st.snakePosition) ? st.snakePosition : 'rail';
      const basePosOff = snakePos === 'inside' ? -8 : snakePos === 'outside' ? 8 : 0;
      const resolvePt = (rawDist) => {
        const sDist = m.closed ? (((rawDist % m.total) + m.total) % m.total) : pingPongDist(rawDist, m.total);
        sampleRect(m, sDist, pt);
        const effPosOff = kind === 'background' && snakePos === 'outside' ? 0 : basePosOff;
        let x = ox + pt.x + pt.nx * effPosOff;
        let y = oy + pt.y + pt.ny * effPosOff;
        if (targetAwOn) {
          const localAmp = !awLive.pulseCorners && pt.c ? 0 : awLive.amp;
          const waveOff = getWaveY(awLive.shape || 'sine', sDist * adjAwFreq + awLive.time, localAmp);
          x += pt.nx * waveOff;
          y += pt.ny * waveOff;
        }
        return [x, y];
      };

      ctx.clearRect(0, 0, w, h);

      // Draw optional rail directly on canvas for open paths so it matches bottom/3-side geometry
      if (!m.closed && Number(st.snakeRailWidth ?? 1) > 0 && !targetAwOn) {
        ctx.save();
        ctx.strokeStyle = 'rgba(139, 92, 246, 0.42)';
        ctx.lineWidth = Number(st.snakeRailWidth || 1);
        ctx.beginPath();
        const railSteps = Math.max(16, Math.round(m.total / 16));
        for (let si = 0; si <= railSteps; si += 1) {
          const d = (si / railSteps) * m.total;
          sampleRect(m, d, pt);
          if (si === 0) ctx.moveTo(ox + pt.x, oy + pt.y);
          else ctx.lineTo(ox + pt.x, oy + pt.y);
        }
        ctx.stroke();
        ctx.restore();
      }

      for (let hIdx = 0; hIdx < trailCount; hIdx += 1) {
        const startOff = heads[hIdx] ? heads[hIdx].offsetFrac * m.total : 0;
        for (let i = count - 1; i >= 0; i -= 1) {
          const slot = headSlot - i;
          if (slot < 0) continue;
          const age = count > 1 ? i / count : 0;
          const r = Math.max(1.8, 7.2 * (1 - age * 0.72));
          const alpha = Math.max(0.1, 0.92 - age * 0.72);
          const [px, py] = resolvePt(startOff + slot * spacing);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = SNAKE_HUES[((Math.floor(slot * 5 + hIdx * 180) % 360) + 360) % 360];
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      for (let hIdx = 0; hIdx < heads.length; hIdx += 1) {
        const [px, py] = resolvePt(heads[hIdx].offsetFrac * m.total + totalDist);
        heads[hIdx].el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
      }
    }
  };

  const tick = (nowPerf) => {
    rafId = null;
    if (stopped || document.hidden) return;
    if (nowPerf - lastDrawAt >= minFrameMs) {
      lastDrawAt = nowPerf;
      if (!document.querySelector('dialog[open]:not(#errl-browse-drawer):not(.mobile-nav-drawer)')) {
        renderAll(true, nowPerf);
      }
    }
    if (!stopped && !reduced && !document.hidden) {
      rafId = requestAnimationFrame(tick);
    }
  };

  syncTargets();
  renderAll(false, performance.now());
  if (!reduced) rafId = requestAnimationFrame(tick);

  let obs = null;
  if (typeof MutationObserver !== 'undefined') {
    obs = new MutationObserver(() => {
      syncTargets();
      renderAll(false, performance.now());
    });
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
  }

  snakeLoopDestroy = () => {
    stopped = true;
    if (rafId) cancelAnimationFrame(rafId);
    if (obs) obs.disconnect();
    for (const entry of entries.values()) {
      if (entry.ro) entry.ro.disconnect();
      entry.layer.remove();
    }
    entries.clear();
    snakeLoopDestroy = null;
  };
}

let initialized = false;
export function initPortalBorderFxHost() {
  if (typeof window === 'undefined' || typeof document === 'undefined' || initialized) return;
  initialized = true;
  ensureStyles();

  const apply = () => {
    const st = readPortalBorderFx();
    const root = document.documentElement;
    if (st.mode === 'off') {
      root.removeAttribute('data-border-fx');
      ['header', 'cards', 'drawer', 'divider', 'background', 'crt', 'anim'].forEach((k) => root.removeAttribute(`data-bfx-${k}`));
      root.style.removeProperty('--audio-wave-energy');
      root.style.removeProperty('--errl-bfx-width');
      root.style.removeProperty('--errl-bfx-dur');
      root.style.removeProperty('--errl-bfx-dir');
      root.style.removeProperty('--errl-bfx-play');
      if (audioLoopDestroy) audioLoopDestroy();
    } else {
      root.setAttribute('data-border-fx', st.mode);
      root.setAttribute('data-bfx-header', st.targets.header ? '1' : '0');
      root.setAttribute('data-bfx-cards', st.targets.cards ? '1' : '0');
      root.setAttribute('data-bfx-drawer', st.targets.drawer ? '1' : '0');
      root.setAttribute('data-bfx-divider', st.targets.divider ? '1' : '0');
      root.setAttribute('data-bfx-background', st.targets.background ? '1' : '0');
      if (st.targets.background) ensureBgFrame();
      root.style.setProperty('--errl-bfx-dir', st.fxReverse ? 'reverse' : 'normal');
      if (st.mode === 'static') {
        const url = makeNoiseTileDataUrl(st.staticStyle || 'mono', st.staticColor || '#34e1ff');
        if (url) root.style.setProperty('--errl-bfx-noise-url', `url("${url}")`);
        const dur = Math.max(0.14, 0.56 - (Number(st.staticAnimSpeed ?? 30) / 100) * 0.40);
        root.setAttribute('data-bfx-crt', st.staticCrt ? '1' : '0');
        root.setAttribute('data-bfx-anim', st.staticAnimated ? '1' : '0');
        root.style.setProperty('--errl-bfx-width', `${st.staticWidth || 2}px`);
        root.style.setProperty('--errl-bfx-dur', `${dur.toFixed(2)}s`);
        root.style.setProperty('--errl-bfx-play', st.staticAnimated ? 'running' : 'paused');
        ensureStaticCrt();
      } else {
        root.removeAttribute('data-bfx-crt');
        root.removeAttribute('data-bfx-anim');
        const speedBase = st.mode === 'snake-css' ? 12 : st.mode === 'jumper' ? 14 : 16;
        const dur = Math.max(1.2, speedBase / Math.max(0.4, Number(st.fxSpeed || 1)));
        root.style.setProperty('--errl-bfx-width', `${st.fxWidth || 2}px`);
        root.style.setProperty('--errl-bfx-dur', `${dur.toFixed(2)}s`);
        root.style.setProperty('--errl-bfx-play', st.fxPaused ? 'paused' : 'running');
      }
      if (st.mode === 'audio') {
        root.style.setProperty('--audio-wave-energy', '0.45');
        startAudioWaveOverlay(() => readPortalBorderFx());
      } else if (audioLoopDestroy) {
        audioLoopDestroy();
      }
    }

    if (st.snakeEnabled) {
      const hasBgSnake = Boolean(st.snakeTargets?.background);
      root.setAttribute('data-snake-bg', hasBgSnake ? '1' : '0');
      if (hasBgSnake) ensureBgFrame();
      startBubbleSnakeOverlay(() => readPortalBorderFx());
    } else {
      root.removeAttribute('data-snake-bg');
      if (snakeLoopDestroy) snakeLoopDestroy();
    }
  };

  apply();
  window.addEventListener(PORTAL_BORDER_FX_EVENT, apply);
  window.addEventListener('storage', (e) => {
    if (!e.key || e.key === PORTAL_BORDER_FX_KEY) apply();
  });
  window.addEventListener('focus', apply, { passive: true });
}
