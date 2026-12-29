/**
 * Bubble Lab Canvas 2D rising bubbles engine for #riseBubbles / #riseBubblesFront on Portal Home (`/`).
 * Only runs its rAF loop while started. Supports 8 shapes, 8 blendable interior fills
 * (with real cached Errl SVG sprites), 4 optical finishes, 4 blend modes, 5 interactions,
 * optional backdrop layer, splash bursts, ripple waves, and single-bubble Pick/Edit.
 */
import { BACKDROPS, DEFAULT_BUBBLE_LAB_CONFIG, PALETTES } from './bubble-lab-config.js';

let nextBubbleId = 1;
let cachedErrlPaths = null;

function getErrlPaths() {
  if (typeof Path2D === 'undefined') return null;
  if (cachedErrlPaths) return cachedErrlPaths;
  cachedErrlPaths = {
    body: new Path2D('M111 22 C74 22, 42 52, 40 97 C38 124, 43 139, 51 151 C56 158, 56 168, 54 185 C53 196, 56 202, 62 201 C68 200, 69 189, 71 177 C73 166, 78 164, 80 176 C83 192, 82 222, 82 238 C82 248, 88 252, 95 251 C103 250, 105 240, 106 226 C107 211, 111 200, 121 200 C131 200, 134 212, 135 228 C136 244, 141 255, 150 254 C159 253, 162 242, 161 225 C160 206, 159 191, 162 178 C164 169, 170 169, 173 180 C176 190, 178 197, 183 196 C188 195, 188 184, 187 170 C186 157, 189 148, 195 137 C205 117, 206 87, 194 63 C181 36, 148 22, 111 22 Z'),
    face: new Path2D('M111 48 C83 47, 62 67, 61 98 C60 128, 78 153, 106 156 C136 159, 162 135, 163 102 C164 70, 141 49, 111 48 Z'),
    eyeL: new Path2D('M91 77 C83 78, 79 90, 81 101 C83 111, 90 113, 95 107 C100 100, 101 87, 97 80 C95 77, 93 77, 91 77 Z'),
    eyeR: new Path2D('M126 78 C119 79, 115 92, 118 103 C120 111, 128 112, 134 105 C140 97, 140 86, 135 80 C132 77, 129 77, 126 78 Z'),
    mouth: new Path2D('M107 125 C98 125, 92 130, 93 135 C94 140, 102 142, 111 141 C120 140, 125 135, 123 130 C121 126, 115 125, 107 125 Z'),
  };
  return cachedErrlPaths;
}

const colorInfoCache = new Map();

function getColorInfo(hex) {
  const key = String(hex || '#ffffff');
  let info = colorInfoCache.get(key);
  if (info) return info;
  const clean = key.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 255;
  const g = parseInt(clean.slice(2, 4), 16) || 255;
  const b = parseInt(clean.slice(4, 6), 16) || 255;
  const rn = r / 255; const gn = g / 255; const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0; let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / d + 2) / 6;
    else h = ((rn - gn) / d + 4) / 6;
  }
  info = [r, g, b, h * 360, s * 100, l * 100];
  colorInfoCache.set(key, info);
  return info;
}

function colorWithShift(hex, hueOffsetDeg, alpha) {
  const info = getColorInfo(hex);
  if (Math.abs(hueOffsetDeg) < 0.5) {
    return `rgba(${info[0]}, ${info[1]}, ${info[2]}, ${alpha.toFixed(3)})`;
  }
  const shifted = (info[3] + hueOffsetDeg + 3600) % 360;
  return `hsla(${shifted.toFixed(1)}, ${info[4].toFixed(1)}%, ${info[5].toFixed(1)}%, ${alpha.toFixed(3)})`;
}

function createBubble(width, height, scatter = true, isRain = false, errlObs = null, avoidStrength = 0) {
  const depth = 0.36 + Math.random() * 0.64;
  const baseRadius = 18 + Math.random() * 14;
  const varianceFactor = 0.32 + Math.pow(Math.random(), 1.55) * 2.15;
  let x = Math.random() * Math.max(width, 200);
  const y = scatter
    ? Math.random() * Math.max(height, 200)
    : isRain
      ? -baseRadius * 3 - Math.random() * 140
      : height + baseRadius * 3 + Math.random() * 140;
  if (scatter && errlObs && avoidStrength >= 0.5) {
    const padRx = errlObs.rx + baseRadius * 0.65 + 14 * avoidStrength;
    const padRy = errlObs.ry + baseRadius * 0.65 + 12 * avoidStrength;
    const dx = x - errlObs.cx;
    const dy = y - errlObs.cy;
    const ellSq = (dx * dx) / (padRx * padRx) + (dy * dy) / (padRy * padRy);
    if (ellSq < 1.05) {
      const side = dx === 0 ? (nextBubbleId % 2 === 0 ? 1 : -1) : (dx > 0 ? 1 : -1);
      const yTerm = Math.max(0, 1.05 - (dy * dy) / (padRy * padRy));
      const pushX = errlObs.cx + side * (Math.sqrt(yTerm) * padRx + 8);
      x = Math.max(24, Math.min(Math.max(width, 200) - 24, pushX));
    }
  }
  return {
    id: nextBubbleId++,
    x,
    y,
    vx: (Math.random() - 0.5) * 0.45,
    vy: (0.4 + Math.random() * 0.85) * depth,
    baseRadius,
    varianceFactor,
    phase: Math.random() * Math.PI * 2,
    spin: Math.random() * Math.PI * 2,
    spinSpeed: (Math.random() - 0.5) * 0.016,
    colorIndex: Math.floor(Math.random() * 4),
    depth,
    wobbleFreq: 0.65 + Math.random() * 1.15,
    trail: [],
    overrideSize: 1,
    overrideHue: 0,
    overrideOpacity: 1,
    overrideSpeed: 1,
    overrideFill: 'inherit',
    overrideForm: 'inherit',
    pinned: false,
    fillSlot: Math.floor(Math.random() * 1000),
    paletteSlot: Math.floor(Math.random() * 1000),
    formSlot: Math.floor(Math.random() * 1000),
    finishSlot: Math.floor(Math.random() * 1000),
    baseSizeNorm: Math.random(),
    jumboRoll: Math.random(),
    avatarRoll: Math.random(),
  };
}

function serializeBubble(b) {
  return {
    id: b.id,
    size: b.overrideSize,
    hueShift: b.overrideHue,
    opacity: b.overrideOpacity,
    speed: b.overrideSpeed,
    fillStyle: b.overrideFill,
    form: b.overrideForm,
    pinned: b.pinned,
  };
}

function getEffectiveRadius(b, cfg, t = 0, motionReduced = false) {
  const minR = Math.max(4, (cfg.minSize || 14) * 0.5);
  const maxR = Math.max(minR + 2, (cfg.maxSize || 36) * 0.5);
  const sizedR = minR + (b.baseSizeNorm ?? 0.5) * (maxR - minR);
  const mix = Math.min(1.5, Math.max(0, cfg.sizeVariance));
  const scaledVar = 1 + (b.varianceFactor - 1) * mix;
  const isJumbo = (cfg.jumboPct || 0) > 0.005 && (b.jumboRoll ?? 1) < cfg.jumboPct;
  const jumboMult = isJumbo ? Math.max(1, cfg.jumboScale || 1.85) : 1;
  const pulseHz = cfg.sizePulseHz || 0;
  const pulseMult = (pulseHz > 0.01 && !motionReduced)
    ? 1 + Math.sin(t * pulseHz * Math.PI * 2 + b.phase) * 0.14
    : 1;
  return Math.max(4, sizedR * scaledVar * jumboMult * pulseMult * (0.62 + b.depth * 0.48) * cfg.scale * b.overrideSize);
}

function getBubblePalette(b, cfg) {
  const pool = cfg.mixPalettes && Array.isArray(cfg.activePalettes) && cfg.activePalettes.length > 0
    ? cfg.activePalettes
    : [cfg.palette];
  const pid = pool[(b.paletteSlot || 0) % pool.length];
  return PALETTES[pid] || PALETTES[cfg.palette] || PALETTES['soap-pearl'];
}

function getBubbleForm(b, cfg) {
  if (b.overrideForm !== 'inherit') return b.overrideForm;
  const pool = cfg.mixForms && Array.isArray(cfg.activeForms) && cfg.activeForms.length > 0
    ? cfg.activeForms
    : [cfg.form];
  return pool[(b.formSlot || 0) % pool.length] || cfg.form;
}

function getBubbleFinish(b, cfg) {
  const pool = cfg.mixFinishes && Array.isArray(cfg.activeFinishes) && cfg.activeFinishes.length > 0
    ? cfg.activeFinishes
    : [cfg.finish];
  return pool[(b.finishSlot || 0) % pool.length] || cfg.finish;
}

function traceOrganicBlob(ctx, r, t, phase, wobble, stretchY) {
  const steps = 26;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const wave =
      Math.sin(angle * 3 + t * 1.6 + phase) * 0.08 * wobble +
      Math.cos(angle * 2 - t * 1.1 + phase * 1.4) * 0.07 * wobble;
    const rad = r * (1 + wave);
    const px = Math.cos(angle) * rad * (1 / Math.sqrt(stretchY));
    const py = Math.sin(angle) * rad * stretchY;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function traceDroplet(ctx, r, pointDown) {
  const dir = pointDown ? 1 : -1;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.38 * dir * -1);
  ctx.bezierCurveTo(r * 0.92, -r * 0.35 * dir * -1, r * 0.98, r * 0.72 * dir * -1, 0, r * 0.98 * dir * -1);
  ctx.bezierCurveTo(-r * 0.98, r * 0.72 * dir * -1, -r * 0.92, -r * 0.35 * dir * -1, 0, -r * 1.38 * dir * -1);
  ctx.closePath();
}

function traceHex(ctx, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function traceCapsule(ctx, r) {
  const w = r * 0.76;
  const h = r * 1.52;
  ctx.beginPath();
  ctx.roundRect(-w, -h, w * 2, h * 2, w);
}

function traceDripBell(ctx, r, t, phase, wobble) {
  const sway = Math.sin(t * 2.2 + phase) * r * 0.14 * wobble;
  ctx.beginPath();
  ctx.moveTo(-r, r * 0.18);
  ctx.bezierCurveTo(-r * 1.05, -r * 0.92, r * 1.05, -r * 0.92, r, r * 0.18);
  ctx.quadraticCurveTo(r * 0.55, r * (0.45 + Math.sin(t * 2 + phase) * 0.15 * wobble), r * 0.25, r * 0.14);
  ctx.quadraticCurveTo(sway, r * 0.55, -r * 0.25, r * 0.14);
  ctx.quadraticCurveTo(-r * 0.55, r * (0.45 - Math.cos(t * 2 + phase) * 0.15 * wobble), -r, r * 0.18);
  ctx.closePath();
}

function drawInteriorFill(ctx, r, fillStyle, colorA, colorB, colorC, hueShift, t, phase, sheen, sprite, avatarAlpha) {
  if (fillStyle === 'hollow') return;
  ctx.save();
  ctx.clip();

  if (fillStyle === 'gradient') {
    const g = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.05, 0, 0, r * 1.2);
    g.addColorStop(0, colorWithShift(colorA, hueShift, 0.52 * sheen));
    g.addColorStop(0.55, colorWithShift(colorB, hueShift + 18, 0.34 * sheen));
    g.addColorStop(1, colorWithShift(colorC, hueShift + 36, 0.18));
    ctx.fillStyle = g;
    ctx.fillRect(-r * 1.6, -r * 1.6, r * 3.2, r * 3.2);
  } else if (fillStyle === 'swirl') {
    ctx.rotate(t * 0.65 + phase);
    for (let k = 0; k < 3; k++) {
      ctx.save();
      ctx.rotate((k / 3) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(-r * 1.2, 0);
      ctx.bezierCurveTo(-r * 0.4, -r * 0.85, r * 0.4, r * 0.85, r * 1.2, 0);
      ctx.strokeStyle = colorWithShift(
        k === 0 ? colorA : k === 1 ? colorB : colorC,
        hueShift + k * 28,
        0.58 * Math.min(1.4, sheen)
      );
      ctx.lineWidth = Math.max(2, r * 0.34);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }
  } else if (fillStyle === 'stipple') {
    const specks = 11;
    for (let s = 0; s < specks; s++) {
      const ang = s * 2.39996 + phase;
      const dist = ((s + 0.7) / specks) * r * 0.86;
      const sx = Math.cos(ang + t * 0.25) * dist;
      const sy = Math.sin(ang - t * 0.2) * dist;
      const twinkle = 0.5 + 0.5 * Math.sin(t * 2.6 + s * 1.9 + phase);
      ctx.fillStyle = colorWithShift(
        s % 3 === 0 ? '#ffffff' : s % 2 === 0 ? colorA : colorB,
        hueShift,
        (0.35 + twinkle * 0.65) * Math.min(1.2, sheen)
      );
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1.2, r * (0.045 + (s % 3) * 0.025)), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fillStyle === 'stripe') {
    ctx.rotate(-0.62);
    const drift = ((t * 14 + phase * 10) % (r * 0.9)) - r * 0.45;
    for (let b = -3; b <= 3; b++) {
      ctx.fillStyle = colorWithShift(
        b % 2 === 0 ? colorA : colorB,
        hueShift + b * 14,
        0.44 * Math.min(1.3, sheen)
      );
      ctx.fillRect(-r * 1.6, b * r * 0.42 + drift, r * 3.2, r * 0.2);
    }
  } else if (fillStyle === 'rings-inside') {
    for (let k = 1; k <= 3; k++) {
      const pulse = (k * 0.3 + t * 0.28 + phase * 0.1) % 1;
      ctx.strokeStyle = colorWithShift(
        k % 2 === 0 ? colorB : colorA,
        hueShift + k * 24,
        (1 - pulse * 0.55) * 0.62 * Math.min(1.3, sheen)
      );
      ctx.lineWidth = Math.max(1.2, r * 0.09);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2, r * (0.15 + pulse * 0.85)), 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (fillStyle === 'caustic') {
    ctx.lineWidth = Math.max(1.5, r * 0.12);
    for (let c = 0; c < 3; c++) {
      const ang = t * 0.55 + phase + c * 2.1;
      ctx.strokeStyle = colorWithShift(
        c === 0 ? '#ffffff' : c === 1 ? colorA : colorB,
        hueShift + c * 22,
        0.44 * Math.min(1.3, sheen)
      );
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * r * 0.28, Math.sin(ang) * r * 0.28, r * 0.52, ang, ang + 2.3);
      ctx.stroke();
    }
  } else if (fillStyle === 'errl-avatar' && avatarAlpha > 0.01) {
    ctx.globalAlpha *= avatarAlpha;
    ctx.rotate(Math.sin(t * 1.4 + phase) * 0.08);
    // Subtle dark disc backing so the Errl face stays crisp over swirls or stardust
    ctx.fillStyle = 'rgba(4, 6, 14, 0.52)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.80, 0, Math.PI * 2);
    ctx.fill();
    if (sprite) {
      const drawSize = r * 1.62;
      ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
    } else {
      const errl = getErrlPaths();
      if (errl) {
        // Face-only fallback (face + eyes + mouth, never full body/limbs)
        const s = (r * 1.56) / 120;
        ctx.scale(s, s);
        ctx.translate(-112, -102);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.strokeStyle = colorWithShift(colorA, hueShift, 0.92);
        ctx.lineWidth = Math.max(2.4, 1.8 / s);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.fill(errl.face);
        ctx.stroke(errl.face);
        ctx.fillStyle = '#0a0a0f';
        ctx.fill(errl.eyeL);
        ctx.fill(errl.eyeR);
        ctx.fill(errl.mouth);
      }
    }
  }

  ctx.restore();
}

function getAvatarBlend(b, cfg) {
  if (cfg.avatarFrequency >= 0.995) return 1;
  if (cfg.avatarFrequency <= 0.005) return 0;
  const band = 0.1;
  const edge = (cfg.avatarFrequency - b.avatarRoll + band * 0.5) / band;
  const clamped = Math.max(0, Math.min(1, edge));
  return clamped * clamped * (3 - 2 * clamped);
}

function getBubbleFillStack(b, cfg) {
  if (b.overrideFill !== 'inherit') {
    return b.overrideFill === 'hollow' ? [] : [b.overrideFill];
  }
  const stack = [];
  const pool = (Array.isArray(cfg.activeFills) && cfg.activeFills.length > 0 ? cfg.activeFills : [cfg.fillStyle]).filter(
    (f) => f !== 'hollow'
  );
  if (cfg.blendFills && pool.length > 0) {
    const primary = pool[b.fillSlot % pool.length];
    stack.push(primary);
    if (pool.length > 1) {
      const secondary = pool[(b.fillSlot + 1) % pool.length];
      if (secondary !== primary) stack.push(secondary);
    }
  } else if (pool.length > 0) {
    stack.push(pool[b.fillSlot % pool.length]);
  }
  const avatarAlpha = getAvatarBlend(b, cfg);
  if (avatarAlpha > 0.01 && !stack.includes('errl-avatar')) {
    stack.push('errl-avatar');
  }
  return stack;
}

function applyFinish(ctx, r, colorA, colorB, hueShift, palette, finish, sheen, rimThickness, isHollowRing, skipBaseFill) {
  const lwBase = Math.max(0.8, r * 0.055 * rimThickness);
  if (isHollowRing) {
    const grad = ctx.createLinearGradient(-r, -r, r, r);
    grad.addColorStop(0, colorWithShift(colorA, hueShift, Math.min(1, 0.92 * sheen)));
    grad.addColorStop(0.5, colorWithShift(colorB, hueShift + 22, Math.min(1, 0.6 * sheen)));
    grad.addColorStop(1, palette.rimHighlight);
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(1, r * 0.085 * rimThickness);
    ctx.stroke();
    return;
  }
  if (finish === 'thin-film') {
    if (!skipBaseFill) {
      const fill = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.15);
      fill.addColorStop(0, 'rgba(255,255,255,0.08)');
      fill.addColorStop(0.65, colorWithShift(colorA, hueShift, 0.08 * sheen));
      fill.addColorStop(1, colorWithShift(colorB, hueShift + 18, 0.45 * sheen));
      ctx.fillStyle = fill;
      ctx.fill();
    }
    const stroke = ctx.createLinearGradient(-r, -r, r, r);
    stroke.addColorStop(0, colorWithShift(colorA, hueShift, 0.9));
    stroke.addColorStop(0.5, palette.rimHighlight);
    stroke.addColorStop(1, colorWithShift(colorB, hueShift + 25, 0.9));
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lwBase;
    ctx.stroke();
    return;
  }
  if (finish === 'frosted-pearl') {
    if (!skipBaseFill) {
      const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.08, r * 0.08, r * 0.15, r * 1.15);
      grad.addColorStop(0, palette.rimHighlight);
      grad.addColorStop(0.45, colorWithShift(colorA, hueShift, 0.72));
      grad.addColorStop(0.85, colorWithShift(colorB, hueShift + 16, 0.56));
      grad.addColorStop(1, colorWithShift(colorA, hueShift, 0.2));
      ctx.fillStyle = grad;
      ctx.fill();
    }
    ctx.strokeStyle = colorWithShift(colorB, hueShift, 0.45 * sheen);
    ctx.lineWidth = Math.max(0.8, 1.2 * rimThickness);
    ctx.stroke();
    return;
  }
  if (finish === 'chrome-mercury') {
    if (!skipBaseFill) {
      const grad = ctx.createLinearGradient(-r * 0.4, -r, r * 0.4, r);
      grad.addColorStop(0, '#f8fafc');
      grad.addColorStop(0.28, colorWithShift(colorA, hueShift, 0.8));
      grad.addColorStop(0.5, '#0f121e');
      grad.addColorStop(0.72, colorWithShift(colorB, hueShift + 16, 0.72));
      grad.addColorStop(1, '#e2e8f0');
      ctx.fillStyle = grad;
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = lwBase;
    ctx.stroke();
    return;
  }
  if (!skipBaseFill) {
    const wash = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    wash.addColorStop(0, 'rgba(5, 5, 10, 0.45)');
    wash.addColorStop(1, colorWithShift(colorA, hueShift, 0.2 * sheen));
    ctx.fillStyle = wash;
    ctx.fill();
  }
  const inkGrad = ctx.createLinearGradient(-r, -r, r, r);
  inkGrad.addColorStop(0, colorWithShift(colorA, hueShift, 0.96));
  inkGrad.addColorStop(0.5, palette.rimHighlight);
  inkGrad.addColorStop(1, colorWithShift(colorB, hueShift + 24, 0.96));
  ctx.strokeStyle = inkGrad;
  ctx.lineWidth = Math.max(1.2, 2.0 * rimThickness);
  ctx.stroke();
}

export function createBubbleLabCanvas({
  canvas,
  frontCanvas = null,
  avatarPool,
  onSelectBubble,
  onBubblePop,
  passivePointer = false,
  ignoreTarget = null,
  manageBackdropElement = true,
  maxCount = 86,
  maxDpr = null,
  pauseWhenDialogOpen = false,
}) {
  const ctx = canvas ? canvas.getContext('2d') : null;
  const frontCtx = frontCanvas ? frontCanvas.getContext('2d') : null;
  let cfg = { ...DEFAULT_BUBBLE_LAB_CONFIG };
  let running = false;
  let editMode = false;
  let selectedId = null;
  let rafId = 0;
  let pauseTimerId = 0;
  let lastTime = 0;
  let colorPhaseAcc = 0;
  let width = 800;
  let height = 600;
  let activeDpr = 1;
  let scrollDriftOffset = 0;
  let lastScrollDrift = 0;
  let bubbles = [];
  const particles = [];
  const ripples = [];
  let stars = [];
  const pointer = { x: 0, y: 0, vx: 0, vy: 0, active: false };
  let backdropEl = null;
  let errlBounds = null;
  let lastErrlMeasureTs = 0;

  function measureErrlObstacle(now, force = false) {
    if (!force && errlBounds && (now - lastErrlMeasureTs) < 250) {
      return errlBounds;
    }
    lastErrlMeasureTs = now;
    const el = document.getElementById('errlCenter') || document.getElementById('errl');
    if (!el) {
      errlBounds = null;
      return null;
    }
    const r = el.getBoundingClientRect();
    if (!r || r.width <= 0 || r.height <= 0) {
      errlBounds = null;
      return null;
    }
    errlBounds = {
      cx: r.left + r.width * 0.5,
      cy: r.top + r.height * 0.5,
      rx: r.width * 0.44,
      ry: r.height * 0.46,
    };
    return errlBounds;
  }

  function syncBackdropLayer() {
    if (!manageBackdropElement) return;
    const meta = BACKDROPS.find((b) => b.id === cfg.backdrop);
    const shouldShow = running && meta && meta.id !== 'portal-default';
    if (!shouldShow) {
      if (backdropEl) backdropEl.hidden = true;
      return;
    }
    if (!backdropEl) {
      backdropEl = document.createElement('div');
      backdropEl.className = 'bubble-lab-backdrop';
      backdropEl.setAttribute('aria-hidden', 'true');
      document.body.insertBefore(backdropEl, document.body.firstChild);
    }
    backdropEl.style.background = meta.cssBackground;
    backdropEl.hidden = false;
  }

  function isMotionReduced() {
    if (document.body?.classList.contains('reduced-motion')) return true;
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; }
  }

  let userDprCap = null;

  function computeCanvasDpr() {
    const rawDpr = window.devicePixelRatio || 1;
    let dpr = (userDprCap != null && Number.isFinite(userDprCap))
      ? Math.max(0.5, Math.min(rawDpr, userDprCap))
      : ((width * height > 1100000 || cfg.blur > 0.05) ? 1 : Math.min(rawDpr, 1.25));
    if (maxDpr != null && Number.isFinite(maxDpr)) {
      dpr = Math.min(dpr, maxDpr);
    }
    return Math.max(0.5, dpr);
  }

  function resize() {
    if (!canvas || !ctx) return;
    width = Math.max(300, Math.floor(window.innerWidth));
    height = Math.max(300, Math.floor(window.innerHeight));
    const dpr = computeCanvasDpr();
    activeDpr = dpr;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (frontCanvas && frontCtx) {
      frontCanvas.width = Math.floor(width * dpr);
      frontCanvas.height = Math.floor(height * dpr);
      frontCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      frontCtx.clearRect(0, 0, width, height);
      frontCanvas.hidden = true;
    }
    measureErrlObstacle(performance.now(), true);
    const starCount = Math.min(110, Math.floor((width * height) / 10000));
    stars = Array.from({ length: starCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 0.6 + Math.random() * 1.3,
      alpha: 0.14 + Math.random() * 0.4,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  function onVisibilityChange() {
    if (!running) return;
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else if (!rafId) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  function onPointerMove(e) {
    const nx = e.clientX;
    const ny = e.clientY;
    pointer.vx = (nx - pointer.x) * 0.55;
    pointer.vy = (ny - pointer.y) * 0.55;
    pointer.x = nx;
    pointer.y = ny;
    pointer.active = true;
  }

  function onPointerLeave() {
    pointer.active = false;
  }

  function onPointerDown(e) {
    if (!running || !canvas) return;
    if (typeof ignoreTarget === 'function' && ignoreTarget(e.target)) return;
    const mx = e.clientX;
    const my = e.clientY;
    const tNow = performance.now() * 0.001;
    const motionRed = isMotionReduced();

    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      const drawR = getEffectiveRadius(b, cfg, tNow, motionRed);
      const dx = mx - b.x;
      const dy = my - b.y;
      if (dx * dx + dy * dy <= (drawR + 12) * (drawR + 12)) {
        if (editMode) {
          selectedId = b.id;
          if (typeof onSelectBubble === 'function') onSelectBubble(serializeBubble(b));
          return;
        }
        const bPalette = getBubblePalette(b, cfg);
        const burstColor = bPalette.colors[b.colorIndex];
        for (let k = 0; k < 9; k++) {
          const ang = (k / 9) * Math.PI * 2 + Math.random() * 0.3;
          const spd = 1.6 + Math.random() * 2.8;
          particles.push({
            x: b.x + Math.cos(ang) * drawR * 0.4,
            y: b.y + Math.sin(ang) * drawR * 0.4,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            r: 2 + Math.random() * 3.5,
            life: 1,
            maxLife: 0.45 + Math.random() * 0.35,
            color: burstColor,
          });
        }
        bubbles[i] = createBubble(width, height, false, cfg.interaction === 'rain', measureErrlObstacle(performance.now()));
        if (typeof onBubblePop === 'function') onBubblePop({ clientX: mx, clientY: my });
        return;
      }
    }

    if (editMode) {
      selectedId = null;
      if (typeof onSelectBubble === 'function') onSelectBubble(null);
      return;
    }

    if (cfg.ripples !== false && (cfg.rippleIntensity ?? 1) > 0.01) {
      const rPower = cfg.rippleIntensity ?? 1;
      triggerRipple(mx, my);
      const reach = 140 + rPower * 50;
      for (const b of bubbles) {
        if (b.pinned) continue;
        const dx = b.x - mx;
        const dy = b.y - my;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < reach) {
          const push = ((reach - dist) / reach) * 3.4 * rPower;
          b.vx += (dx / dist) * push;
          b.vy += (dy / dist) * push;
        }
      }
    }
  }

  function triggerRipple(x, y) {
    const pool = cfg.mixPalettes && Array.isArray(cfg.activePalettes) && cfg.activePalettes.length > 0
      ? cfg.activePalettes
      : [cfg.palette];
    const pid = pool[Math.floor(Math.random() * pool.length)];
    const palette = PALETTES[pid] || PALETTES[cfg.palette] || PALETTES['soap-pearl'];
    const rPower = Math.max(0.2, cfg.rippleIntensity ?? 1);
    ripples.push({
      x,
      y,
      r: 8,
      maxR: 150 * (0.7 + 0.55 * rPower),
      alpha: Math.min(0.95, 0.55 + 0.25 * rPower),
      color: palette.colors[Math.floor(Math.random() * palette.colors.length)],
    });
  }

  function tick(now) {
    rafId = 0;
    if (!running || !ctx || document.hidden) return;
    if (pauseWhenDialogOpen && document.querySelector('dialog[open]:not(#errl-browse-drawer):not(.mobile-nav-drawer)')) {
      if (!pauseTimerId) {
        pauseTimerId = window.setTimeout(() => {
          pauseTimerId = 0;
          if (running && !document.hidden && !rafId) {
            lastTime = performance.now();
            rafId = requestAnimationFrame(tick);
          }
        }, 250);
      }
      return;
    }

    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    const t = now * 0.001;
    const palette = PALETTES[cfg.palette] || PALETTES['soap-pearl'];
    const backdropMeta = BACKDROPS.find((b) => b.id === cfg.backdrop);
    const motionMult = isMotionReduced() ? 0.2 : 1;
    colorPhaseAcc += dt * cfg.colorShift * 0.9 * motionMult;
    const scrollNudgeY = scrollDriftOffset * motionMult;
    scrollDriftOffset *= 0.85;

    const errlObs = measureErrlObstacle(now);
    const targetCount = Math.min(maxCount, Math.round(cfg.count));
    while (bubbles.length < targetCount) {
      bubbles.push(createBubble(width, height, true, cfg.interaction === 'rain', errlObs));
    }
    if (bubbles.length > targetCount) {
      bubbles = bubbles
        .filter((b, idx) => idx < targetCount || b.pinned || b.id === selectedId)
        .slice(0, Math.max(targetCount, 1));
    }

    ctx.clearRect(0, 0, width, height);
    if (frontCtx) {
      frontCtx.clearRect(0, 0, width, height);
      if (frontCanvas && !frontCanvas.hidden) frontCanvas.hidden = true;
    }

    if (backdropMeta?.stars) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      for (const star of stars) {
        const twinkle = 0.65 + Math.sin(t * 1.4 + star.phase) * 0.35;
        ctx.fillStyle = `rgba(240, 242, 255, ${(star.alpha * twinkle).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      const rip = ripples[i];
      rip.r += (rip.maxR - rip.r) * 0.08 + 1.1;
      rip.alpha *= 0.94;
      if (rip.alpha < 0.02 || rip.r >= rip.maxR) {
        ripples.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.strokeStyle = colorWithShift(rip.color, 0, rip.alpha * 0.55);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(rip.x, rip.y, rip.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const maxTrail = Math.round(cfg.trail * 12);
    const blendMode = cfg.blendMode || 'screen';
    const filterCss = cfg.blur > 0.05 ? `blur(${cfg.blur.toFixed(2)}px)` : 'none';
    ctx.save();
    ctx.globalCompositeOperation = blendMode;
    if (filterCss !== 'none') ctx.filter = filterCss;

    const motionReduced = isMotionReduced();
    for (let i = 0; i < bubbles.length; i++) {
      const b = bubbles[i];
      const drawR = getEffectiveRadius(b, cfg, t, motionReduced);
      const bPalette = getBubblePalette(b, cfg);
      const form = getBubbleForm(b, cfg);
      const finish = getBubbleFinish(b, cfg);
      const fillStack = getBubbleFillStack(b, cfg);
      const hasCustomFill = fillStack.length > 0;
      const avatarAlpha =
        b.overrideFill === 'errl-avatar' ||
        (cfg.activeFills.includes('errl-avatar') && (!cfg.blendFills || cfg.activeFills.length === 1))
          ? 1
          : getAvatarBlend(b, cfg);
      const effSpeed = cfg.riseSpeed * b.overrideSpeed;

      if (!b.pinned) {
        if (cfg.interaction === 'zero-g') {
          b.y += Math.sin(t * 0.6 + b.phase) * 0.28 * effSpeed * motionMult;
          b.x += Math.cos(t * 0.45 + b.phase) * 0.34 * effSpeed * motionMult;
        } else if (cfg.interaction === 'rain') {
          b.y += (0.9 + b.depth * 0.95) * effSpeed * motionMult * 55 * dt;
        } else {
          b.y -= (0.85 + b.depth * 0.95) * effSpeed * motionMult * 46 * dt;
        }
        if (Math.abs(scrollNudgeY) > 0.01) {
          b.y += scrollNudgeY * (0.5 + b.depth * 0.7);
        }
        b.x += Math.sin(t * b.wobbleFreq * (cfg.wobbleFreq ?? 1.0) + b.phase) * 0.38 * cfg.wobble * b.depth * motionMult;

        if (pointer.active) {
          const dx = b.x - pointer.x;
          const dy = b.y - pointer.y;
          const dist = Math.hypot(dx, dy) || 1;
          const reach = 155;
          if (dist < reach) {
            const strength = (reach - dist) / reach;
            if (cfg.interaction === 'repel') {
              b.vx += (dx / dist) * strength * 0.72;
              b.vy += (dy / dist) * strength * 0.72;
            } else if (cfg.interaction === 'fling') {
              b.vx += pointer.vx * strength * 0.14;
              b.vy += pointer.vy * strength * 0.14;
            } else if (cfg.attract !== false && (cfg.attractIntensity ?? 0.6) > 0.01) {
              const aPow = (cfg.attractIntensity ?? 0.6) / 0.6;
              b.vx -= (dx / dist) * strength * 0.09 * aPow;
              b.vy -= (dy / dist) * strength * 0.06 * aPow;
            }
          }
        }
        b.x += b.vx * motionMult;
        b.y += b.vy * motionMult;
        b.vx *= 0.94;
        b.vy *= 0.94;

        // Gently steer background bubbles around Errl when enabled (no hard snap or piling)
        const avoidStrength = cfg.avoidErrl ? Math.max(0, Math.min(1.5, Number(cfg.avoidErrlStrength ?? 0.35))) : 0;
        if (errlObs && avoidStrength > 0.01) {
          const padRx = errlObs.rx + drawR * 0.45 + 6 + 14 * avoidStrength;
          const padRy = errlObs.ry + drawR * 0.45 + 4 + 12 * avoidStrength;
          const reach = 1.3 + 0.25 * avoidStrength;
          const dx = b.x - errlObs.cx;
          const dy = b.y - errlObs.cy;
          const nx = dx / padRx;
          const ny = dy / padRy;
          const ellDist = Math.hypot(nx, ny);
          if (ellDist < reach) {
            const sideSign = Math.abs(dx) < 6 ? (b.id % 2 === 0 ? 1 : -1) : (dx >= 0 ? 1 : -1);
            const rawProx = (reach - ellDist) / reach;
            const prox = rawProx * rawProx;
            b.vx += sideSign * (0.06 + 0.22 * prox) * prox * avoidStrength * motionMult;
            if (ellDist > 0.001) {
              b.vx += (nx / ellDist) * 0.08 * prox * avoidStrength * motionMult;
            }
            if (ellDist < 1.0) {
              const push = Math.min(0.28, (1 - ellDist) * 0.18 * avoidStrength);
              b.x += (ellDist > 0.001 ? nx / ellDist : sideSign) * padRx * push;
              b.vx += sideSign * 0.22 * avoidStrength * motionMult;
            }
          }
        }
      }

      b.spin += b.spinSpeed * (1 + cfg.wobble * 0.4) * motionMult;

      if (maxTrail > 0 && !b.pinned) {
        b.trail.unshift({ x: b.x, y: b.y });
        if (b.trail.length > maxTrail) b.trail.length = maxTrail;
      } else if (b.trail.length > 0) {
        b.trail.length = 0;
      }

      const pad = drawR * 2.2 + 30;
      if (!b.pinned && b.id !== selectedId) {
        if (cfg.interaction === 'rain' && b.y > height + pad) {
          bubbles[i] = createBubble(width, height, false, true, errlObs, cfg.avoidErrl ? cfg.avoidErrlStrength : 0);
          continue;
        }
        if (cfg.interaction !== 'rain' && cfg.interaction !== 'zero-g' && b.y < -pad) {
          bubbles[i] = createBubble(width, height, false, false, errlObs, cfg.avoidErrl ? cfg.avoidErrlStrength : 0);
          continue;
        }
        if (b.x < -pad) { b.x = width + pad * 0.6; b.trail = []; }
        if (b.x > width + pad) { b.x = -pad * 0.6; b.trail = []; }
        if (cfg.interaction === 'zero-g') {
          if (b.y < -pad) { b.y = height + pad * 0.6; b.trail = []; }
          if (b.y > height + pad) { b.y = -pad * 0.6; b.trail = []; }
        }
      }

      const colorA = bPalette.colors[b.colorIndex];
      const colorB = bPalette.colors[(b.colorIndex + 1) % 4];
      const colorC = bPalette.colors[(b.colorIndex + 2) % 4];
      const hueShift =
        b.overrideHue +
        (cfg.colorShift > 0.001 ? Math.sin(colorPhaseAcc + b.phase) * 90 * Math.min(1.6, cfg.colorShift) : 0);
      const speedStretch = 1 + Math.min(0.28, Math.abs(b.vy) * 0.08 + cfg.wobble * 0.05);
      const baseAlpha = Math.max(0.08, Math.min(1, cfg.opacity * b.overrideOpacity * (0.34 + b.depth * 0.66)));

      // Always render rising bubbles strictly on #riseBubbles (behind Errl in .scene-layer)
      const bCtx = ctx;

      if (b.trail.length > 1) {
        for (let ti = 1; ti < b.trail.length; ti++) {
          const pt = b.trail[ti];
          const ratio = 1 - ti / b.trail.length;
          bCtx.fillStyle = colorWithShift(colorA, hueShift + ti * 6, baseAlpha * ratio * 0.24 * cfg.trail);
          bCtx.beginPath();
          bCtx.arc(pt.x, pt.y, drawR * (0.28 + ratio * 0.42), 0, Math.PI * 2);
          bCtx.fill();
        }
      }

      bCtx.save();
      bCtx.translate(b.x, b.y);
      bCtx.globalAlpha = baseAlpha;

      const sprite = avatarPool ? avatarPool.getSpriteForBubble(b.fillSlot, cfg) : null;
      const renderStack = (radius) => {
        for (const f of fillStack) {
          drawInteriorFill(bCtx, radius, f, colorA, colorB, colorC, hueShift, t, b.phase, cfg.sheen, sprite, f === 'errl-avatar' ? avatarAlpha : 1);
        }
      };

      if (form === 'rings') {
        const traceForm = () => { bCtx.beginPath(); bCtx.arc(0, 0, drawR, 0, Math.PI * 2); };
        bCtx.rotate(b.spin);
        bCtx.scale(1 + Math.sin(t * 1.6 + b.phase) * 0.08 * cfg.wobble, 1 + Math.cos(t * 1.3 + b.phase) * 0.08 * cfg.wobble);
        traceForm();
        if (hasCustomFill) { renderStack(drawR); traceForm(); }
        applyFinish(bCtx, drawR, colorA, colorB, hueShift, bPalette, finish, cfg.sheen, cfg.rimThickness, true, false);
      } else if (form === 'double-ring') {
        const traceForm = () => { bCtx.beginPath(); bCtx.arc(0, 0, drawR, 0, Math.PI * 2); };
        bCtx.rotate(b.spin);
        traceForm();
        if (hasCustomFill) { renderStack(drawR); traceForm(); }
        applyFinish(bCtx, drawR, colorA, colorB, hueShift, bPalette, finish, cfg.sheen, cfg.rimThickness, true, false);
        bCtx.scale(0.62 + Math.sin(t * 1.8 + b.phase) * 0.06, 0.62 + Math.cos(t * 1.5 + b.phase) * 0.06);
        traceForm();
        applyFinish(bCtx, drawR * 0.72, colorB, colorA, hueShift + 35, bPalette, finish, cfg.sheen * 0.85, cfg.rimThickness * 0.85, true, false);
      } else if (form === 'spheres') {
        const traceForm = () => { bCtx.beginPath(); bCtx.arc(0, 0, drawR, 0, Math.PI * 2); };
        traceForm();
        if (hasCustomFill) { renderStack(drawR); traceForm(); }
        applyFinish(bCtx, drawR, colorA, colorB, hueShift, bPalette, finish, cfg.sheen, cfg.rimThickness, false, hasCustomFill);
        bCtx.fillStyle = bPalette.rimHighlight;
        bCtx.globalAlpha *= 0.65;
        bCtx.beginPath();
        bCtx.ellipse(-drawR * 0.34, -drawR * 0.34, drawR * 0.24, drawR * 0.13, -0.7, 0, Math.PI * 2);
        bCtx.fill();
      } else if (form === 'blobs') {
        const traceForm = () => traceOrganicBlob(bCtx, drawR, t, b.phase, cfg.wobble, speedStretch);
        traceForm();
        if (hasCustomFill) { renderStack(drawR * 1.15); traceForm(); }
        applyFinish(bCtx, drawR, colorA, colorB, hueShift, bPalette, finish, cfg.sheen, cfg.rimThickness, false, hasCustomFill);
        bCtx.fillStyle = 'rgba(255,255,255,0.45)';
        bCtx.beginPath();
        bCtx.ellipse(-drawR * 0.28, -drawR * 0.32, drawR * 0.2, drawR * 0.1, -0.5, 0, Math.PI * 2);
        bCtx.fill();
      } else if (form === 'droplet') {
        const traceForm = () => traceDroplet(bCtx, drawR * 0.88, cfg.interaction === 'rain');
        bCtx.rotate(Math.sin(t * 1.5 + b.phase) * 0.18 * cfg.wobble);
        traceForm();
        if (hasCustomFill) { renderStack(drawR * 1.18); traceForm(); }
        applyFinish(bCtx, drawR, colorA, colorB, hueShift, bPalette, finish, cfg.sheen, cfg.rimThickness, false, hasCustomFill);
        bCtx.fillStyle = 'rgba(255,255,255,0.52)';
        bCtx.beginPath();
        bCtx.ellipse(-drawR * 0.22, -drawR * 0.12, drawR * 0.12, drawR * 0.22, 0.25, 0, Math.PI * 2);
        bCtx.fill();
      } else if (form === 'hex') {
        const traceForm = () => traceHex(bCtx, drawR);
        bCtx.rotate(b.spin * 1.4);
        traceForm();
        if (hasCustomFill) { renderStack(drawR); traceForm(); }
        applyFinish(bCtx, drawR, colorA, colorB, hueShift, bPalette, finish, cfg.sheen, cfg.rimThickness, false, hasCustomFill);
        bCtx.strokeStyle = colorWithShift('#ffffff', 0, 0.32 * cfg.sheen);
        bCtx.lineWidth = Math.max(0.8, cfg.rimThickness * 0.85);
        traceHex(bCtx, drawR * 0.56);
        bCtx.stroke();
      } else if (form === 'capsules') {
        const traceForm = () => traceCapsule(bCtx, drawR * 0.68);
        bCtx.rotate(Math.sin(t * 1.4 + b.phase) * 0.25 * cfg.wobble);
        traceForm();
        if (hasCustomFill) { renderStack(drawR * 1.15); traceForm(); }
        applyFinish(bCtx, drawR * 0.8, colorA, colorB, hueShift, bPalette, finish, cfg.sheen, cfg.rimThickness, false, hasCustomFill);
        bCtx.beginPath();
        bCtx.arc(Math.sin(t * 3 + b.phase) * 4, drawR * 1.38, drawR * 0.18, 0, Math.PI * 2);
        bCtx.fillStyle = colorWithShift(colorB, hueShift, 0.62);
        bCtx.fill();
      } else if (form === 'jelly') {
        const traceForm = () => traceDripBell(bCtx, drawR, t, b.phase, cfg.wobble);
        const pulse = 1 + Math.sin(t * 2.4 + b.phase) * 0.08 * cfg.wobble;
        bCtx.scale(pulse, 1 / pulse);
        traceForm();
        if (hasCustomFill) { renderStack(drawR * 1.05); traceForm(); }
        applyFinish(bCtx, drawR, colorA, colorB, hueShift, bPalette, finish, cfg.sheen, cfg.rimThickness, false, hasCustomFill);
        bCtx.strokeStyle = colorWithShift(colorA, hueShift, 0.48);
        bCtx.lineWidth = Math.max(1, 1.2 * cfg.rimThickness);
        for (let j = -1; j <= 1; j++) {
          const tx = j * drawR * 0.42;
          const wave = Math.sin(t * 3.1 + b.phase + j) * drawR * 0.18 * cfg.wobble;
          bCtx.beginPath();
          bCtx.moveTo(tx, drawR * 0.2);
          bCtx.quadraticCurveTo(tx + wave, drawR * 0.72, tx - wave * 0.5, drawR * 1.25);
          bCtx.stroke();
        }
      }

      bCtx.restore();

      if (selectedId === b.id) {
        bCtx.save();
        bCtx.filter = 'none';
        bCtx.globalCompositeOperation = 'source-over';
        bCtx.strokeStyle = '#ffffff';
        bCtx.lineWidth = 1.6;
        bCtx.setLineDash([5, 5]);
        bCtx.beginPath();
        bCtx.arc(b.x, b.y, drawR + 8, 0, Math.PI * 2);
        bCtx.stroke();
        bCtx.restore();
      }
    }

    ctx.filter = 'none';
    ctx.restore();

    const ptCtx = ctx;
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= dt / pt.maxLife;
      if (pt.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ptCtx.save();
      ptCtx.globalAlpha = Math.max(0, pt.life);
      ptCtx.fillStyle = pt.color;
      ptCtx.beginPath();
      ptCtx.arc(pt.x, pt.y, pt.r * pt.life, 0, Math.PI * 2);
      ptCtx.fill();
      ptCtx.restore();
    }

    pointer.vx *= 0.86;
    pointer.vy *= 0.86;
    rafId = requestAnimationFrame(tick);
  }

  function start() {
    if (!canvas || !ctx || running) return;
    running = true;
    canvas.hidden = false;
    if (frontCanvas) frontCanvas.hidden = true;
    resize();
    if (bubbles.length === 0) {
      const obs = measureErrlObstacle(performance.now(), true);
      const avStr = cfg.avoidErrl ? cfg.avoidErrlStrength : 0;
      const initialCount = Math.min(maxCount, Math.round(cfg.count));
      bubbles = Array.from({ length: initialCount }, () => createBubble(width, height, true, cfg.interaction === 'rain', obs, avStr));
    }
    syncBackdropLayer();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    if (passivePointer) {
      window.addEventListener('pointerdown', onPointerDown, { passive: true });
    } else {
      canvas.addEventListener('pointerdown', onPointerDown);
    }
    if (!document.hidden) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  function stop() {
    if (!running) return;
    running = false;
    if (pauseTimerId) {
      window.clearTimeout(pauseTimerId);
      pauseTimerId = 0;
    }
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (canvas) {
      canvas.hidden = true;
      canvas.classList.remove('is-pick-mode');
    }
    if (frontCanvas) {
      frontCanvas.hidden = true;
      if (frontCtx) frontCtx.clearRect(0, 0, width, height);
    }
    syncBackdropLayer();
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerleave', onPointerLeave);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (passivePointer) {
      window.removeEventListener('pointerdown', onPointerDown);
    } else if (canvas) {
      canvas.removeEventListener('pointerdown', onPointerDown);
    }
  }

  return {
    start,
    stop,
    isRunning: () => running,
    setConfig(next) {
      const prevBlurred = cfg.blur > 0.05;
      cfg = { ...cfg, ...next };
      const nowBlurred = cfg.blur > 0.05;
      if (running && prevBlurred !== nowBlurred) {
        const expectedDpr = computeCanvasDpr();
        if (expectedDpr !== activeDpr) resize();
      }
      if (avatarPool && (cfg.avatarFrequency > 0.01 || cfg.activeFills.includes('errl-avatar'))) {
        avatarPool.ensureLoaded(cfg);
      }
      syncBackdropLayer();
    },
    setDprCap(cap) {
      const n = Number(cap);
      userDprCap = cap != null && Number.isFinite(n) && n > 0 ? Math.max(0.5, Math.min(4, n)) : null;
      if (width > 0 && height > 0) resize();
    },
    setScrollDrift(progress) {
      const p = Number(progress);
      if (!Number.isFinite(p)) return;
      let delta = p - lastScrollDrift;
      if (delta > 0.5) delta -= 1;
      if (delta < -0.5) delta += 1;
      lastScrollDrift = p;
      scrollDriftOffset = Math.max(-24, Math.min(24, scrollDriftOffset + delta * 180));
    },
    setEditMode(flag) {
      editMode = Boolean(flag);
      if (canvas) canvas.classList.toggle('is-pick-mode', editMode);
    },
    triggerRipple,
    updateBubble(id, patch) {
      const target = bubbles.find((b) => b.id === id);
      if (!target) return;
      if (patch.size !== undefined) target.overrideSize = patch.size;
      if (patch.hueShift !== undefined) target.overrideHue = patch.hueShift;
      if (patch.opacity !== undefined) target.overrideOpacity = patch.opacity;
      if (patch.speed !== undefined) target.overrideSpeed = patch.speed;
      if (patch.fillStyle !== undefined) target.overrideFill = patch.fillStyle;
      if (patch.form !== undefined) target.overrideForm = patch.form;
      if (patch.pinned !== undefined) target.pinned = patch.pinned;
    },
    cloneBubble(id) {
      const src = bubbles.find((b) => b.id === id);
      if (!src) return null;
      const copy = {
        ...src,
        id: nextBubbleId++,
        x: Math.min(width - 40, src.x + 56),
        y: Math.max(40, src.y - 36),
        trail: [],
      };
      bubbles.push(copy);
      selectedId = copy.id;
      const ser = serializeBubble(copy);
      if (typeof onSelectBubble === 'function') onSelectBubble(ser);
      return ser;
    },
    deleteBubble(id) {
      bubbles = bubbles.filter((b) => b.id !== id);
      if (selectedId === id) {
        selectedId = null;
        if (typeof onSelectBubble === 'function') onSelectBubble(null);
      }
    },
    selectRandomBubble() {
      if (bubbles.length === 0) return null;
      const pick = bubbles[Math.floor(Math.random() * bubbles.length)];
      selectedId = pick.id;
      return serializeBubble(pick);
    },
    clearSelection() {
      selectedId = null;
    },
  };
}
