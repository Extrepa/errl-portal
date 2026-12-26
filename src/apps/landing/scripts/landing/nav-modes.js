/**
 * 5 Nav Bubble layout modes, analytic SVG bridge/filament/vortex overlays,
 * and optical finish/palette styling for the real <a class="bubble menuOrb"> elements.
 * Zero feGaussianBlur filters — keeps Safari & mobile at 60fps.
 */
import { BUBBLE_FINISHES, PALETTES } from './bubble-lab-config.js';

export const NAV_ORB_KEYS = ['forum', 'about', 'gallery', 'studio'];

export const NAV_ORB_LABELS = {
  forum: 'Forum',
  about: 'About',
  gallery: 'Gallery',
  studio: 'Studio',
};

export const NAV_MODES = [
  {
    id: 'orbital',
    number: '01',
    name: 'Orbital Drift',
    shortName: 'Orbital',
    tagline: 'Calm 3D ellipse orbit around Errl (shipped default).',
    feel: 'Calm · Weightless',
    bestPairedWith: { form: 'rings', palette: 'soap-pearl', finish: 'frosted-pearl', fillStyle: 'hollow' },
  },
  {
    id: 'lava',
    number: '02',
    name: 'Lava Lamp Buoyancy',
    shortName: 'Lava Lamp',
    tagline: 'Viscous thermal oil blobs drifting up & down in soft lanes.',
    feel: 'Warm · Organic',
    bestPairedWith: { form: 'blobs', palette: 'amber-lava', finish: 'frosted-pearl', fillStyle: 'swirl' },
  },
  {
    id: 'mercury',
    number: '03',
    name: 'Mercury Tides',
    shortName: 'Mercury',
    tagline: 'Surface-tension droplets bridged with smooth liquid necks.',
    feel: 'Tactile · Viscous',
    bestPairedWith: { form: 'spheres', palette: 'mono-glass', finish: 'chrome-mercury', fillStyle: 'caustic' },
  },
  {
    id: 'constellation',
    number: '04',
    name: 'Buoyant Constellation',
    shortName: 'Constellation',
    tagline: 'Orbs tethered to Errl by shimmering fluid filaments.',
    feel: 'Connected · Poetic',
    bestPairedWith: { form: 'hex', palette: 'biolume', finish: 'thin-film', fillStyle: 'rings-inside' },
  },
  {
    id: 'vortex',
    number: '05',
    name: 'Whirlpool Vortex',
    shortName: 'Vortex',
    tagline: 'Dual spiral currents with wakes — hold empty water to reverse.',
    feel: 'Kinetic · Fluid',
    bestPairedWith: { form: 'jelly', palette: 'petrol-slick', finish: 'outline-ink', fillStyle: 'stripe' },
  },
];

const VALID_MODES = new Set(NAV_MODES.map((m) => m.id));
const VALID_FINISHES = new Set(BUBBLE_FINISHES.map((f) => f.id));

function makeDefaultOverride() {
  return { label: '', size: 1, speed: 1, wobble: 1, hueShift: 0, palette: 'inherit', finish: 'inherit', visible: true };
}

export const DEFAULT_NAV_ORB_OVERRIDES = Object.freeze({
  forum: makeDefaultOverride(),
  about: makeDefaultOverride(),
  gallery: makeDefaultOverride(),
  studio: makeDefaultOverride(),
});

export const DEFAULT_NAV_LAB_CONFIG = Object.freeze({
  mode: 'orbital',
  styleEnabled: false,
  palette: 'soap-pearl',
  activePalettes: ['soap-pearl'],
  mixPalettes: false,
  finish: 'frosted-pearl',
  activeFinishes: ['frosted-pearl'],
  mixFinishes: false,
  sheen: 1.1,
  wobble: 1.0,
  spacing: 1.0,
  labelContrast: 'auto',
  alwaysShowLabels: false,
  overrides: DEFAULT_NAV_ORB_OVERRIDES,
});

const VALID_LABEL_CONTRASTS = new Set(['auto', 'light', 'dark']);

function numIn(raw, fallback, min, max) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function normalizeNavLabConfig(raw) {
  const d = DEFAULT_NAV_LAB_CONFIG;
  const src = raw && typeof raw === 'object' ? raw : {};
  const rawOverrides = src.overrides && typeof src.overrides === 'object' ? src.overrides : {};
  const overrides = {};
  let visibleCount = 0;

  NAV_ORB_KEYS.forEach((key) => {
    const o = rawOverrides[key] && typeof rawOverrides[key] === 'object' ? rawOverrides[key] : {};
    const fin = o.finish === 'inherit' || VALID_FINISHES.has(o.finish) ? o.finish : 'inherit';
    const pal = o.palette === 'inherit' || Boolean(PALETTES[o.palette]) ? o.palette : 'inherit';
    const label = typeof o.label === 'string' ? o.label.slice(0, 14) : '';
    const visible = o.visible !== false;
    if (visible) visibleCount += 1;
    overrides[key] = {
      label,
      size: numIn(o.size, 1, 0.65, 1.55),
      speed: numIn(o.speed, 1, 0.25, 2.2),
      wobble: numIn(o.wobble, 1, 0, 2.0),
      hueShift: numIn(o.hueShift, 0, -180, 180),
      palette: pal,
      finish: fin,
      visible,
    };
  });

  // Safety guard: never allow all 4 nav orbs to be hidden simultaneously
  if (visibleCount === 0) {
    overrides.forum.visible = true;
  }

  const activePalettes = Array.isArray(src.activePalettes)
    ? src.activePalettes.filter((p) => Boolean(PALETTES[p]))
    : [];
  const palette = PALETTES[src.palette] ? src.palette : (activePalettes[0] || d.palette);
  const finalPalettes = activePalettes.length > 0 ? activePalettes : [palette];

  const activeFinishes = Array.isArray(src.activeFinishes)
    ? src.activeFinishes.filter((f) => VALID_FINISHES.has(f))
    : [];
  const finish = VALID_FINISHES.has(src.finish) ? src.finish : (activeFinishes[0] || d.finish);
  const finalFinishes = activeFinishes.length > 0 ? activeFinishes : [finish];

  return {
    mode: VALID_MODES.has(src.mode) ? src.mode : d.mode,
    styleEnabled: Boolean(src.styleEnabled),
    palette,
    activePalettes: finalPalettes,
    mixPalettes: Boolean(src.mixPalettes),
    finish,
    activeFinishes: finalFinishes,
    mixFinishes: Boolean(src.mixFinishes),
    sheen: numIn(src.sheen, d.sheen, 0.25, 1.6),
    wobble: numIn(src.wobble, d.wobble, 0, 2.0),
    spacing: numIn(src.spacing, d.spacing, 0.5, 2.2),
    labelContrast: VALID_LABEL_CONTRASTS.has(src.labelContrast) ? src.labelContrast : d.labelContrast,
    alwaysShowLabels: Boolean(src.alwaysShowLabels),
    overrides,
  };
}

/**
 * Analytic metaball bridge SVG path connecting two circles smoothly without blur filters.
 */
export function buildMetaballBridgePath(x1, y1, r1, x2, y2, r2, maxDistance) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const d = Math.hypot(dx, dy);
  if (d > maxDistance || d <= Math.abs(r1 - r2) || d === 0) return null;

  const angle = Math.atan2(dy, dx);
  const ratio = 1 - Math.min(1, d / maxDistance);
  const spread = 0.56 * (0.5 + ratio * 0.65);

  const p1x = x1 + Math.cos(angle + spread) * r1;
  const p1y = y1 + Math.sin(angle + spread) * r1;
  const p2x = x1 + Math.cos(angle - spread) * r1;
  const p2y = y1 + Math.sin(angle - spread) * r1;
  const p3x = x2 + Math.cos(angle + Math.PI + spread) * r2;
  const p3y = y2 + Math.sin(angle + Math.PI + spread) * r2;
  const p4x = x2 + Math.cos(angle + Math.PI - spread) * r2;
  const p4y = y2 + Math.sin(angle + Math.PI - spread) * r2;
  const mx = (x1 + x2) * 0.5;
  const my = (y1 + y2) * 0.5;

  return `M ${p1x.toFixed(1)} ${p1y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${p4x.toFixed(1)} ${p4y.toFixed(1)} L ${p3x.toFixed(1)} ${p3y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${p2x.toFixed(1)} ${p2y.toFixed(1)} Z`;
}

/**
 * Computes target coordinates & organic border-radius morph for non-orbital modes.
 */
export function computeNavModeTarget({
  mode,
  idx,
  total,
  cx,
  cy,
  rxBase,
  ryBase,
  tSec,
  speedMult,
  wobbleMult,
  spacingMult = 1,
  ov,
  vortexReversed,
  scrollNav = null,
}) {
  const orbSpd = ov?.speed ?? 1;
  const orbWob = wobbleMult * (ov?.wobble ?? 1);
  const sp = Math.max(0.5, Math.min(2.2, Number(spacingMult) || 1));
  const clock = tSec * speedMult * orbSpd;
  const baseAngle = (idx / Math.max(1, total)) * Math.PI * 2 - Math.PI / 4;
  const scrollRad = scrollNav ? (scrollNav.angleOffsetDeg || 0) * (Math.PI / 180) : 0;
  const scrollROff = scrollNav ? (scrollNav.radiusOffset || 0) : 0;

  if (mode === 'lava') {
    const laneSpread = 0.7 + sp * 0.3;
    const laneOffsets = [
      -rxBase * 0.94 * laneSpread,
      -rxBase * 0.44 * laneSpread,
      rxBase * 0.46 * laneSpread,
      rxBase * 0.96 * laneSpread,
    ];
    const laneX = laneOffsets[idx] ?? ((idx / Math.max(1, total - 1) - 0.5) * rxBase * 1.9 * laneSpread);
    const phase = clock * (0.42 + idx * 0.06) + idx * 1.65 + scrollRad;
    const wave = Math.sin(phase);
    const r1 = Math.round(46 + Math.sin(clock * 1.8 + idx) * 14 * orbWob);
    const r2 = Math.round(54 + Math.cos(clock * 1.4 + idx * 2) * 14 * orbWob);
    const r3 = Math.round(44 + Math.sin(clock * 2.1 + idx * 1.3) * 16 * orbWob);
    const r4 = Math.round(56 + Math.cos(clock * 1.6 + idx) * 14 * orbWob);
    return {
      targetX: cx + laneX + Math.sin(phase * 1.3 + idx) * 26 * orbWob,
      targetY: cy - wave * (ryBase * (0.82 + sp * 0.12)),
      morph: `${r1}% ${100 - r1}% ${r3}% ${100 - r3}% / ${r2}% ${r4}% ${100 - r4}% ${100 - r2}%`,
      forceFront: true,
    };
  }

  if (mode === 'mercury') {
    const tightR = Math.min(rxBase * 0.78, 220) * (0.66 + sp * 0.36) + scrollROff * 0.8;
    const pulse = 1 + Math.sin(clock * 1.35 + idx * 1.1) * 0.22;
    const ang = baseAngle + clock * 0.34 + Math.sin(clock * 0.8 + idx) * 0.24 + scrollRad * 0.65;
    const m1 = Math.round(48 + Math.sin(clock * 2.2 + idx) * 8 * orbWob);
    const m2 = Math.round(52 + Math.cos(clock * 1.9 + idx) * 8 * orbWob);
    return {
      targetX: cx + Math.cos(ang) * tightR * pulse,
      targetY: cy + Math.sin(ang) * (ryBase * 0.78 * (0.68 + sp * 0.34) + scrollROff * 0.6) * (0.95 + Math.cos(clock * 1.2 + idx) * 0.16),
      morph: `${m1}% ${100 - m1}% ${m2}% ${100 - m2}% / ${m2}% ${m1}% ${100 - m1}% ${100 - m2}%`,
      forceFront: true,
    };
  }

  if (mode === 'constellation') {
    const angleFan = (sp - 1) * 0.08;
    const anchorAngles = [-2.35 - angleFan, -0.78 + angleFan, 2.38 + angleFan, 0.8 - angleFan];
    const armScale = 0.76 + sp * 0.26;
    const armLengths = [rxBase * 0.96 * armScale, rxBase * 0.92 * armScale, rxBase * 0.98 * armScale, rxBase * 0.92 * armScale];
    const sway = Math.sin(clock * 0.95 + idx * 1.4) * 0.14 * orbWob + Math.sin(scrollRad) * 0.35;
    const a = (anchorAngles[idx] ?? baseAngle) + sway;
    const len = (armLengths[idx] ?? rxBase * 0.94 * armScale) + Math.cos(clock * 1.25 + idx) * 16 * orbWob + scrollROff;
    return {
      targetX: cx + Math.cos(a) * len,
      targetY: cy + Math.sin(a) * (len * 0.74),
      morph: '',
      forceFront: true,
    };
  }

  // vortex
  const dir = vortexReversed ? -1 : 1;
  const spiralAngle = baseAngle + clock * 0.78 * dir + scrollRad;
  const inner = 0.64 + (sp - 1) * 0.08;
  const band = 0.34 * (0.7 + sp * 0.35);
  const ringScale = inner + (idx % 2) * band + Math.sin(clock * 0.9 + idx) * 0.1;
  return {
    targetX: cx + Math.cos(spiralAngle) * (rxBase * ringScale + scrollROff * 0.7),
    targetY: cy + Math.sin(spiralAngle) * (ryBase * ringScale * 0.88 + scrollROff * 0.5),
    morph: '',
    forceFront: false,
  };
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgElCreate(tag, attrs = {}) {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
}

function ensureOverlayPool(svgEl) {
  if (svgEl._nmPool) return svgEl._nmPool;
  svgEl.innerHTML = '';

  const defs = svgElCreate('defs');

  // Mercury pool: up to 6 pairwise bridges for 4 orbs
  const mercuryG = svgElCreate('g');
  const mercuryGrads = [];
  const mercuryPaths = [];
  for (let i = 0; i < 6; i++) {
    const gid = `nm-mb-${i}`;
    const grad = svgElCreate('linearGradient', { id: gid, gradientUnits: 'userSpaceOnUse' });
    const s0 = svgElCreate('stop', { offset: '0%', 'stop-opacity': '0.72' });
    const s1 = svgElCreate('stop', { offset: '50%', 'stop-opacity': '0.45' });
    const s2 = svgElCreate('stop', { offset: '100%', 'stop-opacity': '0.72' });
    grad.append(s0, s1, s2);
    defs.appendChild(grad);
    mercuryGrads.push({ grad, s0, s1, s2, gid });
    const p = svgElCreate('path', {
      fill: `url(#${gid})`,
      stroke: 'rgba(255,255,255,0.28)',
      'stroke-width': '1',
      display: 'none',
    });
    mercuryG.appendChild(p);
    mercuryPaths.push(p);
  }

  // Constellation pool: 1 gradient + up to 6 tethers + 6 midpoint beads
  const constG = svgElCreate('g');
  const tetherGrad = svgElCreate('linearGradient', {
    id: 'nm-tether',
    x1: '0%',
    y1: '0%',
    x2: '100%',
    y2: '100%',
  });
  const ts0 = svgElCreate('stop', { offset: '0%', 'stop-opacity': '0.72' });
  const ts1 = svgElCreate('stop', { offset: '50%', 'stop-opacity': '0.34' });
  const ts2 = svgElCreate('stop', { offset: '100%', 'stop-opacity': '0.76' });
  tetherGrad.append(ts0, ts1, ts2);
  defs.appendChild(tetherGrad);
  const constPaths = [];
  const constDots = [];
  for (let i = 0; i < 6; i++) {
    const p = svgElCreate('path', { stroke: 'url(#nm-tether)', fill: 'none', display: 'none' });
    const c = svgElCreate('circle', { r: '3', 'fill-opacity': '0.78', display: 'none' });
    constG.append(p, c);
    constPaths.push(p);
    constDots.push(c);
  }

  // Vortex pool: 2 dashed ellipses + up to 40 wake dots
  const vortexG = svgElCreate('g');
  const vRingOuter = svgElCreate('ellipse', {
    fill: 'none',
    'stroke-opacity': '0.14',
    'stroke-width': '1',
    'stroke-dasharray': '10 14',
  });
  const vRingInner = svgElCreate('ellipse', {
    fill: 'none',
    'stroke-opacity': '0.18',
    'stroke-width': '1',
  });
  vortexG.append(vRingOuter, vRingInner);
  const vortexWakes = [];
  for (let i = 0; i < 40; i++) {
    const dot = svgElCreate('circle', { display: 'none' });
    vortexG.appendChild(dot);
    vortexWakes.push(dot);
  }

  svgEl.append(defs, mercuryG, constG, vortexG);
  const pool = {
    paletteId: '',
    activeMode: '',
    mercuryG,
    mercuryGrads,
    mercuryPaths,
    constG,
    ts0,
    ts1,
    ts2,
    constPaths,
    constDots,
    vortexG,
    vRingOuter,
    vRingInner,
    vortexWakes,
  };
  svgEl._nmPool = pool;
  return pool;
}

/**
 * Renders the lightweight SVG overlay for Mercury Tides, Constellation, and Vortex modes.
 * Uses pooled SVG DOM nodes so 60fps updates never reparse innerHTML.
 */
export function renderNavModeOverlay({
  svgEl,
  mode,
  cx,
  cy,
  rxBase,
  ryBase,
  states,
  bubbleRadiusPx,
  paletteId,
  sheen,
  hoveredEl,
}) {
  if (!svgEl) return;
  const zenOn = document.body?.classList.contains('errl-zen-mode');
  if (zenOn || mode === 'orbital' || mode === 'lava' || !states.length) {
    if (svgEl.style.display !== 'none') svgEl.style.display = 'none';
    return;
  }

  if (svgEl.style.display === 'none') svgEl.style.display = '';
  const pool = ensureOverlayPool(svgEl);
  const palette = PALETTES[paletteId] || PALETTES['soap-pearl'];
  const c = palette.colors;

  if (pool.activeMode !== mode) {
    pool.activeMode = mode;
    pool.mercuryG.style.display = mode === 'mercury' ? '' : 'none';
    pool.constG.style.display = mode === 'constellation' ? '' : 'none';
    pool.vortexG.style.display = mode === 'vortex' ? '' : 'none';
  }

  const paletteChanged = pool.paletteId !== paletteId;
  if (paletteChanged) {
    pool.paletteId = paletteId;
    pool.ts0.setAttribute('stop-color', c[0]);
    pool.ts1.setAttribute('stop-color', c[1]);
    pool.ts2.setAttribute('stop-color', c[2]);
    pool.vRingOuter.setAttribute('stroke', c[0]);
    pool.vRingInner.setAttribute('stroke', c[1]);
  }

  if (mode === 'mercury') {
    const reach = bubbleRadiusPx * 4.3;
    let slot = 0;
    for (let i = 0; i < states.length && slot < pool.mercuryPaths.length; i++) {
      for (let j = i + 1; j < states.length && slot < pool.mercuryPaths.length; j++) {
        const a = states[i].st;
        const b = states[j].st;
        const rA = bubbleRadiusPx * (states[i].sizeMult || 1) * 0.92;
        const rB = bubbleRadiusPx * (states[j].sizeMult || 1) * 0.92;
        const d = buildMetaballBridgePath(a.x, a.y, rA, b.x, b.y, rB, reach);
        if (!d) continue;
        const gObj = pool.mercuryGrads[slot];
        const p = pool.mercuryPaths[slot];
        gObj.grad.setAttribute('x1', a.x.toFixed(1));
        gObj.grad.setAttribute('y1', a.y.toFixed(1));
        gObj.grad.setAttribute('x2', b.x.toFixed(1));
        gObj.grad.setAttribute('y2', b.y.toFixed(1));
        const colA = c[i % 4];
        const colB = c[j % 4];
        if (gObj._c0 !== colA || gObj._c2 !== colB || paletteChanged) {
          gObj._c0 = colA;
          gObj._c2 = colB;
          gObj.s0.setAttribute('stop-color', colA);
          gObj.s1.setAttribute('stop-color', palette.rimHighlight);
          gObj.s2.setAttribute('stop-color', colB);
        }
        p.setAttribute('d', d);
        p.setAttribute('display', '');
        slot += 1;
      }
    }
    for (let k = slot; k < pool.mercuryPaths.length; k++) {
      pool.mercuryPaths[k].setAttribute('display', 'none');
    }
    return;
  }

  if (mode === 'constellation') {
    const count = Math.min(states.length, pool.constPaths.length);
    for (let idx = 0; idx < count; idx++) {
      const s = states[idx];
      const mx = (cx + s.st.x) * 0.5 + Math.sin(idx * 2.1 + s.st.y * 0.01) * 26;
      const my = (cy + s.st.y) * 0.5 + Math.cos(idx * 1.7 + s.st.x * 0.01) * 22;
      const hot = s.el === hoveredEl;
      const p = pool.constPaths[idx];
      const dot = pool.constDots[idx];
      p.setAttribute('d', `M ${cx.toFixed(1)} ${cy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${s.st.x.toFixed(1)} ${s.st.y.toFixed(1)}`);
      p.setAttribute('stroke-width', hot ? '2.4' : '1.4');
      p.setAttribute('stroke-opacity', hot ? '0.95' : '0.62');
      p.setAttribute('display', '');
      dot.setAttribute('cx', mx.toFixed(1));
      dot.setAttribute('cy', my.toFixed(1));
      if (paletteChanged || !dot._filled) {
        dot.setAttribute('fill', c[idx % 4]);
        dot._filled = true;
      }
      dot.setAttribute('display', '');
    }
    for (let k = count; k < pool.constPaths.length; k++) {
      pool.constPaths[k].setAttribute('display', 'none');
      pool.constDots[k].setAttribute('display', 'none');
    }
    return;
  }

  // vortex
  pool.vRingOuter.setAttribute('cx', cx.toFixed(1));
  pool.vRingOuter.setAttribute('cy', cy.toFixed(1));
  pool.vRingOuter.setAttribute('rx', (rxBase * 0.98).toFixed(1));
  pool.vRingOuter.setAttribute('ry', (ryBase * 0.86).toFixed(1));
  pool.vRingInner.setAttribute('cx', cx.toFixed(1));
  pool.vRingInner.setAttribute('cy', cy.toFixed(1));
  pool.vRingInner.setAttribute('rx', (rxBase * 0.7).toFixed(1));
  pool.vRingInner.setAttribute('ry', (ryBase * 0.62).toFixed(1));

  let wSlot = 0;
  for (let idx = 0; idx < states.length && wSlot < pool.vortexWakes.length; idx++) {
    const trail = states[idx].st.trail || [];
    const fillCol = c[idx % 4];
    for (let ti = 0; ti < trail.length && wSlot < pool.vortexWakes.length; ti++) {
      const pt = trail[ti];
      const op = Math.max(0, (1 - ti / Math.max(1, trail.length)) * 0.2 * sheen);
      const r = Math.max(2, (trail.length - ti) * 2.4);
      const dot = pool.vortexWakes[wSlot];
      dot.setAttribute('cx', pt.x.toFixed(1));
      dot.setAttribute('cy', pt.y.toFixed(1));
      dot.setAttribute('r', r.toFixed(1));
      dot.setAttribute('fill', fillCol);
      dot.setAttribute('fill-opacity', op.toFixed(3));
      dot.setAttribute('display', '');
      wSlot += 1;
    }
  }
  for (let k = wSlot; k < pool.vortexWakes.length; k++) {
    pool.vortexWakes[k].setAttribute('display', 'none');
  }
}

function hexToRelativeLuminance(hex) {
  const clean = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return 0.5;
  const toLinear = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(parseInt(clean.slice(0, 2), 16));
  const g = toLinear(parseInt(clean.slice(2, 4), 16));
  const b = toLinear(parseInt(clean.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Picks high-contrast label ink & matching halo shadow for a given orb palette and finish.
 */
export function computeNavOrbLabelStyle(palette, finish, labelContrast = 'auto', sheen = 1.1) {
  if (labelContrast === 'light') {
    return {
      color: '#f8fafc',
      shadow: '0 1px 6px rgba(0, 0, 0, 0.95), 0 0 12px rgba(0, 0, 0, 0.75)',
    };
  }
  if (labelContrast === 'dark') {
    return {
      color: '#0f172a',
      shadow: '0 1px 6px rgba(255, 255, 255, 0.85), 0 0 12px rgba(255, 255, 255, 0.6)',
    };
  }

  const c0 = palette?.colors?.[0] || '#ffffff';
  const c1 = palette?.colors?.[1] || c0;
  const darkInk = palette?.textColor && hexToRelativeLuminance(palette.textColor) < 0.28
    ? palette.textColor
    : '#0f172a';
  const lightStyle = {
    color: '#f8fafc',
    shadow: '0 1px 7px rgba(0, 0, 0, 0.92), 0 0 12px rgba(0, 0, 0, 0.7)',
  };
  const darkStyle = {
    color: darkInk,
    shadow: '0 1px 6px rgba(255, 255, 255, 0.82), 0 0 12px rgba(255, 255, 255, 0.52)',
  };

  if (finish === 'frosted-pearl') {
    const centerLum = 0.36 * 1.0 + 0.34 * hexToRelativeLuminance(c0) + 0.30 * hexToRelativeLuminance(c1);
    return centerLum > 0.42 ? darkStyle : lightStyle;
  }
  if (finish === 'chrome-mercury') {
    return {
      color: '#f8fafc',
      shadow: '0 1px 8px rgba(0, 0, 0, 0.96), 0 0 10px rgba(0, 0, 0, 0.75)',
    };
  }
  if (finish === 'thin-film') {
    const avgLum = (hexToRelativeLuminance(c0) + hexToRelativeLuminance(c1)) * 0.5;
    if (sheen > 1.25 && avgLum > 0.72) return darkStyle;
    return {
      color: '#f8fafc',
      shadow: '0 1px 8px rgba(0, 0, 0, 0.94), 0 0 12px rgba(0, 0, 0, 0.72)',
    };
  }
  // outline-ink
  return {
    color: '#f8fafc',
    shadow: '0 1px 8px rgba(0, 0, 0, 0.95)',
  };
}

/**
 * Applies per-orb size multiplier, visibility, hue shift, and optional optical finish/palette.
 * Preserves user-uploaded skins (.has-custom-media) intact.
 */
export function applyNavOrbStyle(el, idx, navLabCfg, isHovered) {
  if (!el) return;
  const key = el.getAttribute('data-nav-bubble-key') || '';
  const ov = (navLabCfg && navLabCfg.overrides && navLabCfg.overrides[key]) || makeDefaultOverride();

  el.style.setProperty('--orbSizeMult', String(ov.size));
  el.classList.toggle('bubble--lab-hidden', ov.visible === false);

  const lbl = el.querySelector('.label');
  const defaultLbl = NAV_ORB_LABELS[key] || '';
  const nextText = (ov.label && ov.label.trim()) ? ov.label.trim() : defaultLbl;
  if (lbl && nextText && lbl.textContent !== nextText) {
    lbl.textContent = nextText;
  }

  const hueFilter = Math.abs(ov.hueShift) > 1 ? `hue-rotate(${Math.round(ov.hueShift)}deg)` : '';
  const hasCustomMedia = el.classList.contains('has-custom-media');
  const finishOverride = ov.finish && ov.finish !== 'inherit' ? ov.finish : null;
  const paletteOverride = ov.palette && ov.palette !== 'inherit' && PALETTES[ov.palette] ? ov.palette : null;
  const shouldStyle = !hasCustomMedia && (navLabCfg.styleEnabled || Boolean(finishOverride) || Boolean(paletteOverride));

  if (!shouldStyle) {
    el.classList.remove('bubble--lab-styled');
    el.style.removeProperty('background');
    el.style.removeProperty('border');
    el.style.removeProperty('backdrop-filter');
    el.style.removeProperty('-webkit-backdrop-filter');
    if (lbl) {
      lbl.style.removeProperty('color');
      lbl.style.removeProperty('text-shadow');
    }
    if (hueFilter) el.style.filter = hueFilter;
    else el.style.removeProperty('filter');
    return;
  }

  const palPool = navLabCfg.mixPalettes && Array.isArray(navLabCfg.activePalettes) && navLabCfg.activePalettes.length
    ? navLabCfg.activePalettes
    : [navLabCfg.palette];
  const resolvedPalId = paletteOverride || palPool[idx % palPool.length] || navLabCfg.palette;
  const palette = PALETTES[resolvedPalId] || PALETTES['soap-pearl'];
  const [c0, c1, c2, c3] = palette.colors;
  const pick = (off) => palette.colors[(idx + off) % 4];
  const sheen = Math.min(1.5, Math.max(0.3, navLabCfg.sheen || 1.1));
  const finPool = navLabCfg.mixFinishes && Array.isArray(navLabCfg.activeFinishes) && navLabCfg.activeFinishes.length
    ? navLabCfg.activeFinishes
    : [navLabCfg.finish];
  const finish = finishOverride || finPool[idx % finPool.length] || navLabCfg.finish || 'frosted-pearl';

  el.classList.add('bubble--lab-styled');
  el.style.removeProperty('backdrop-filter');
  el.style.removeProperty('-webkit-backdrop-filter');

  if (finish === 'thin-film') {
    el.style.background = `radial-gradient(circle at 28% 26%, rgba(255,255,255,${(0.38 * sheen).toFixed(2)}) 0%, rgba(255,255,255,0.08) 44%, ${pick(0)}5e 78%, ${pick(1)}a3 100%)`;
    el.style.border = `1.5px solid ${pick(0)}cc`;
    el.style.boxShadow = `inset 0 0 ${Math.round(24 * sheen)}px ${pick(1)}55, inset -8px -10px 22px ${pick(2)}44, 0 0 ${isHovered ? 42 : 28}px ${palette.glow}`;
  } else if (finish === 'chrome-mercury') {
    el.style.background = `linear-gradient(155deg, #f8fafc 0%, ${pick(0)}cc 24%, #10131e 49%, ${pick(1)}bb 72%, #e2e8f0 100%)`;
    el.style.border = '1px solid rgba(255,255,255,0.62)';
    el.style.boxShadow = `inset 0 6px 16px rgba(255,255,255,0.5), inset 0 -10px 20px rgba(0,0,0,0.45), 0 0 ${isHovered ? 44 : 26}px ${palette.glow}`;
  } else if (finish === 'outline-ink') {
    el.style.background = `radial-gradient(circle at 32% 30%, ${pick(0)}33 0%, rgba(5,5,10,0.88) 65%, ${pick(1)}44 100%)`;
    el.style.border = `2px solid ${pick(0)}`;
    el.style.boxShadow = `inset 0 0 ${Math.round(18 * sheen)}px ${pick(2)}33, 0 0 ${isHovered ? 38 : 22}px ${palette.glow}`;
  } else {
    el.style.background = `radial-gradient(circle at 26% 24%, rgba(255,255,255,0.96) 0%, ${c0} 26%, ${c1} 54%, ${c2} 78%, ${c3} 100%)`;
    el.style.border = '1px solid rgba(255,255,255,0.42)';
    el.style.boxShadow = `inset -14px -18px 34px rgba(15, 16, 36, 0.22), inset 10px 10px 24px rgba(255, 255, 255, 0.65), 0 0 ${isHovered ? 52 : Math.round(34 * sheen)}px ${palette.glow}`;
  }

  const labelStyle = computeNavOrbLabelStyle(palette, finish, navLabCfg.labelContrast || 'auto', sheen);

  if (hueFilter) el.style.filter = hueFilter;
  else el.style.removeProperty('filter');

  if (lbl) {
    lbl.style.color = labelStyle.color;
    lbl.style.textShadow = labelStyle.shadow;
  }
}
