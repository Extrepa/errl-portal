/**
 * Errl Phone Border FX (Opt-in Experiment)
 * Brings all 5 border experiments (Diffraction, Gradient Jumper, Static Noise,
 * Bubble/Neon Snake with Errl & Avatar SVG heads, and Audio-Reactive Wave)
 * onto #errlPanel with minimal, low-GPU defaults and exact outer-border alignment.
 *
 * Off by default. Local-only (localStorage). Zero impact when off, minimized,
 * hidden, or when reduced-motion / perf-safe is active.
 */

const STORAGE_KEY = 'errl_phone_border_fx_v2';
const SVG_NS = 'http://www.w3.org/2000/svg';

const DIFFRACTION_PALETTES = [
  { id: 0, name: 'Prism', stops: ['#ff00ff', '#00ffff', '#ffff00', '#ff00ff'] },
  { id: 1, name: 'Solar', stops: ['#ff4500', '#ff8c00', '#ffd700', '#ff4500'] },
  { id: 2, name: 'Ice', stops: ['#00ffff', '#1e90ff', '#ffffff', '#00ffff'] },
  { id: 3, name: 'Matrix', stops: ['#00ff00', '#041204', '#00ff00', '#041204'] },
  { id: 4, name: 'Rainbow', stops: ['#ff00ff', '#ff0044', '#ffff00', '#00ff66', '#00ffff', '#4466ff', '#ff00ff'] },
  { id: 5, name: 'Ocean', stops: ['#10b981', '#3b82f6', '#10b981'] },
  { id: 6, name: 'Forest', stops: ['#166534', '#22c55e', '#14532d', '#166534'] },
  { id: 7, name: 'Rose', stops: ['#db2777', '#f472b6', '#be185d', '#db2777'] },
];

const JUMPER_PALETTES = {
  rainbow: '#ff0000 0deg, #00ff00 60deg, #0000ff 120deg, #00ff00 180deg, #ff0000 240deg, #ff0000 360deg',
  cool: '#0ea5e9 0deg, #8b5cf6 90deg, #ec4899 180deg, #8b5cf6 270deg, #0ea5e9 360deg',
  warm: '#ef4444 0deg, #f59e0b 90deg, #ef4444 180deg, #f59e0b 270deg, #ef4444 360deg',
  cyber: '#02070a 0deg, #22d3ee 45deg, #02070a 90deg, #e879f9 135deg, #02070a 180deg, #22d3ee 225deg, #02070a 270deg, #e879f9 315deg, #02070a 360deg',
};

// Minimal, low-intensity defaults so nothing starts overwhelming or GPU-heavy
const DEFAULT_STATE = {
  mode: 'off', // 'off' | 'diffraction' | 'jumper' | 'static' | 'snake' | 'audio'
  // Diffraction
  diffPalette: 0,
  diffWidth: 2,
  diffSpeed: 0.8,
  diffJump: 0,
  diffMirror: false,
  diffDiffract: false,
  diffReverse: false,
  diffBreathe: false,
  // Gradient Jumper
  jumpPalette: 'cool',
  jumpWidth: 2,
  jumpSpeed: 0.6,
  jumpMirror: false,
  jumpDiffract: false,
  jumpEnabled: false,
  jumpIntervalSec: 6.0,
  // Static Noise (lightweight canvas grain tile — Safari-safe, zero feTurbulence)
  staticTarget: 'border', // 'border' | 'border-crt' | 'vibe-bar'
  staticFreq: 0.5,        // controls grain density/contrast
  staticWidth: 2,
  staticBrightness: 1.0,
  staticColor: '#34e1ff',
  staticMono: true,
  staticAnimated: false,
  staticAnimSpeed: 30,
  // Bubble / Neon Snake
  snakeHead: 'errl', // 'errl' | 'avatar' | 'both' | 'bubbles'
  snakeCount: 10,
  snakeSpeed: 0.6,
  snakeRailWidth: 1,
  snakeAutoGrow: false,
  snakeHyperCycle: false,
  // Audio Wave
  audioShape: 'sine', // 'sine' | 'triangle' | 'square' | 'sawtooth' | 'noise'
  audioBand: 'mid',   // 'bass' | 'mid' | 'treble'
  audioStyle: 'neon', // 'color' | 'neon' | 'heat' | 'rainbow'
  audioColor: '#ec4899',
  audioGain: 0.5,
  audioFreq: 0.8,
  audioWidth: 1.5,
  audioPulseCorners: false,
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_STATE };
    return { ...DEFAULT_STATE, ...parsed };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

function saveState(state, { forcePersist = false } = {}) {
  // Border FX edits stay in memory until the user explicitly saves Phone settings.
  if (!forcePersist) {
    try {
      window.dispatchEvent(new CustomEvent('errl:draft-dirty-changed', { detail: { dirty: true } }));
    } catch {}
    return;
  }
  try {
    if (!state || state.mode === 'off') {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore quota / privacy mode errors
  }
}

/** Generate a tiny, ultra-lightweight tiled grain data URL (Safari-safe, zero feTurbulence). */
function makeNoiseTileDataUrl(roughness = 0.5, mono = true, tintHex = '#34e1ff') {
  const size = 48;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const density = Math.max(0.15, Math.min(0.95, Number(roughness) || 0.5));

  // Parse hex tint for non-mono mode
  const hex = (tintHex || '#34e1ff').replace('#', '');
  const tr = parseInt(hex.slice(0, 2), 16) || 52;
  const tg = parseInt(hex.slice(2, 4), 16) || 225;
  const tb = parseInt(hex.slice(4, 6), 16) || 255;

  for (let i = 0; i < data.length; i += 4) {
    const r = Math.random();
    if (r > density) {
      data[i] = 10;
      data[i + 1] = 18;
      data[i + 2] = 24;
      data[i + 3] = 95;
    } else if (mono) {
      const v = Math.floor(135 + Math.random() * 120);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 235;
    } else {
      const k = 0.55 + Math.random() * 0.45;
      data[i] = Math.min(255, Math.floor(tr * k + Math.random() * 45));
      data[i + 1] = Math.min(255, Math.floor(tg * k + Math.random() * 45));
      data[i + 2] = Math.min(255, Math.floor(tb * k + Math.random() * 45));
      data[i + 3] = 235;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

function getWaveY(type, val, amp) {
  if (type === 'sine') return Math.sin(val) * amp;
  if (type === 'triangle') return (2 / Math.PI) * Math.asin(Math.sin(val)) * amp;
  if (type === 'square') return Math.sign(Math.sin(val)) * amp;
  if (type === 'sawtooth') {
    const t = Math.tan(val / 2);
    if (Math.abs(t) < 1e-4) return 0;
    return (-2 / Math.PI) * Math.atan(1.0 / t) * amp;
  }
  if (type === 'noise') return (Math.random() - 0.5) * 2 * amp;
  return Math.sin(val) * amp;
}

function buildRoundedRectPath(w, h, inset, r) {
  const pX = inset;
  const pY = inset;
  const pW = Math.max(4, w - inset * 2);
  const pH = Math.max(4, h - inset * 2);
  const effR = Math.max(0, Math.min(r - inset, pW / 2, pH / 2));
  if (effR <= 0.5) {
    return `M ${pX},${pY} H ${pX + pW} V ${pY + pH} H ${pX} Z`;
  }
  return (
    `M ${pX + effR},${pY} ` +
    `H ${pX + pW - effR} ` +
    `A ${effR},${effR} 0 0 1 ${pX + pW},${pY + effR} ` +
    `V ${pY + pH - effR} ` +
    `A ${effR},${effR} 0 0 1 ${pX + pW - effR},${pY + pH} ` +
    `H ${pX + effR} ` +
    `A ${effR},${effR} 0 0 1 ${pX},${pY + pH - effR} ` +
    `V ${pY + effR} ` +
    `A ${effR},${effR} 0 0 1 ${pX + effR},${pY} Z`
  );
}

function getLiveAvatarSrc() {
  const img = document.querySelector('#phone-profile-strip img.phone-profile__avatar');
  if (img && img.getAttribute('src')) return img.getAttribute('src');
  return null;
}

function createErrlHeadBadge(defsEl, radiusPx = 9.5) {
  const g = document.createElementNS(SVG_NS, 'g');
  g.setAttribute('class', 'pbfx-snake-head');

  const face = document.createElementNS(SVG_NS, 'circle');
  face.setAttribute('r', String(radiusPx));
  face.setAttribute('fill', '#041017');
  face.setAttribute('stroke', '#34e1ff');
  face.setAttribute('stroke-width', '1.7');
  face.setAttribute('filter', 'url(#pbfx-snake-glow)');
  g.appendChild(face);

  const s = radiusPx / 10;
  const eyeL = document.createElementNS(SVG_NS, 'ellipse');
  eyeL.setAttribute('cx', String((-3.1 * s).toFixed(1)));
  eyeL.setAttribute('cy', String((-1.6 * s).toFixed(1)));
  eyeL.setAttribute('rx', String((1.55 * s).toFixed(1)));
  eyeL.setAttribute('ry', String((2.6 * s).toFixed(1)));
  eyeL.setAttribute('fill', '#34e1ff');
  g.appendChild(eyeL);

  const eyeR = document.createElementNS(SVG_NS, 'ellipse');
  eyeR.setAttribute('cx', String((3.1 * s).toFixed(1)));
  eyeR.setAttribute('cy', String((-1.6 * s).toFixed(1)));
  eyeR.setAttribute('rx', String((1.55 * s).toFixed(1)));
  eyeR.setAttribute('ry', String((2.6 * s).toFixed(1)));
  eyeR.setAttribute('fill', '#34e1ff');
  g.appendChild(eyeR);

  const mouth = document.createElementNS(SVG_NS, 'path');
  mouth.setAttribute(
    'd',
    `M ${(-3.6 * s).toFixed(1)} ${(3.1 * s).toFixed(1)} Q 0 ${(6.0 * s).toFixed(1)} ${(3.6 * s).toFixed(1)} ${(3.1 * s).toFixed(1)}`
  );
  mouth.setAttribute('fill', 'none');
  mouth.setAttribute('stroke', '#ff34f5');
  mouth.setAttribute('stroke-width', String((1.6 * s).toFixed(2)));
  mouth.setAttribute('stroke-linecap', 'round');
  g.appendChild(mouth);

  return g;
}

function createAvatarHeadBadge(defsEl, clipId, radiusPx = 9.5) {
  const avatarSrc = getLiveAvatarSrc();
  if (!avatarSrc) return createErrlHeadBadge(defsEl, radiusPx);

  const g = document.createElementNS(SVG_NS, 'g');
  g.setAttribute('class', 'pbfx-snake-head');

  if (defsEl && !defsEl.querySelector(`#${clipId}`)) {
    const cp = document.createElementNS(SVG_NS, 'clipPath');
    cp.setAttribute('id', clipId);
    const c = document.createElementNS(SVG_NS, 'circle');
    c.setAttribute('cx', '0');
    c.setAttribute('cy', '0');
    c.setAttribute('r', String(radiusPx - 1.2));
    cp.appendChild(c);
    defsEl.appendChild(cp);
  }

  const ring = document.createElementNS(SVG_NS, 'circle');
  ring.setAttribute('r', String(radiusPx));
  ring.setAttribute('fill', '#041017');
  ring.setAttribute('stroke', '#ff34f5');
  ring.setAttribute('stroke-width', '1.8');
  ring.setAttribute('filter', 'url(#pbfx-snake-glow)');
  g.appendChild(ring);

  const img = document.createElementNS(SVG_NS, 'image');
  img.setAttribute('href', avatarSrc);
  const d = (radiusPx - 1.2) * 2;
  img.setAttribute('x', String(-(radiusPx - 1.2)));
  img.setAttribute('y', String(-(radiusPx - 1.2)));
  img.setAttribute('width', String(d));
  img.setAttribute('height', String(d));
  img.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  img.setAttribute('clip-path', `url(#${clipId})`);
  g.appendChild(img);

  return g;
}

class PhoneBorderFxController {
  constructor(panelEl, modeSelectEl, controlsHostEl, resetBtnEl, statusEl) {
    this.panel = panelEl;
    this.modeSelect = modeSelectEl;
    this.controlsHost = controlsHostEl;
    this.resetBtn = resetBtnEl;
    this.statusEl = statusEl;

    this.state = loadState();
    this.overlay = null;
    this.rafId = null;
    this.intervalId = null;
    this.resizeObserver = null;
    this.mutationObserver = null;

    this.angle = 0;
    this.cx = 50;
    this.cy = 50;
    this.time = 0;
    this.breatheTime = 0;
    this.snakePhase = 0;
    this.hyperStart = null;
    this.snakePathEl = null;
    this.snakeCircles = [];
    this.snakeHeads = [];
    this.snakePathLength = 0;
    this.audioPathEl = null;
    this.ringEl = null;

    this.micActive = false;
    this.audioCtx = null;
    this.analyser = null;
    this.micStream = null;
    this.micData = null;

    this.bindUi();
    this.bindEnvObservers();
    this.applyMode();
  }

  isPaused() {
    if (document.hidden) return true;
    if (!this.panel || this.panel.classList.contains('minimized')) return true;
    if (document.body.classList.contains('reduced-motion') || document.body.classList.contains('perf-safe')) {
      return true;
    }
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return true;
    }
    return false;
  }

  bindUi() {
    if (this.modeSelect) {
      this.modeSelect.value = this.state.mode;
      this.modeSelect.addEventListener('change', () => {
        this.state.mode = this.modeSelect.value;
        saveState(this.state);
        if (this.state.mode !== 'audio') this.stopMic();
        this.applyMode();
      });
    }
    if (this.resetBtn) {
      this.resetBtn.addEventListener('click', () => {
        this.stopMic();
        this.state = { ...DEFAULT_STATE };
        saveState(this.state, { forcePersist: true });
        if (this.modeSelect) this.modeSelect.value = 'off';
        this.applyMode();
      });
    }
    window.addEventListener('errl:settings-saved', () => {
      saveState(this.state, { forcePersist: true });
    });
  }

  bindEnvObservers() {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.state.mode !== 'off') {
        this.ensureLoopRunning();
      }
    });

    window.addEventListener('resize', () => {
      if (this.state.mode !== 'off') this.syncSvgGeometry();
    }, { passive: true });

    if (typeof MutationObserver !== 'undefined') {
      this.mutationObserver = new MutationObserver(() => {
        if (this.state.mode !== 'off') {
          this.syncOverlayPosition();
          if (!this.isPaused()) {
            this.syncSvgGeometry();
            this.ensureLoopRunning();
          }
        }
      });
      this.mutationObserver.observe(this.panel, { attributes: true, attributeFilter: ['class', 'style'] });
      this.mutationObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });

      const profileStrip = document.getElementById('phone-profile-strip');
      if (profileStrip) {
        this.profileObserver = new MutationObserver(() => {
          if (this.state.mode === 'snake' && (this.state.snakeHead === 'avatar' || this.state.snakeHead === 'both')) {
            this.rebuildSnakeHeads();
          }
        });
        this.profileObserver.observe(profileStrip, { childList: true, subtree: true });
      }
    }
  }

  stopLoops() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
  }

  async toggleMic() {
    if (this.micActive) {
      this.stopMic();
      this.renderSubControls();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.setStatus('Microphone API unavailable in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioContextCtor();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);
      this.micStream = stream;
      this.audioCtx = ctx;
      this.analyser = analyser;
      this.micData = new Uint8Array(analyser.frequencyBinCount);
      this.micActive = true;
      this.setStatus('Live mic active on Phone wave border.');
      this.renderSubControls();
    } catch {
      this.setStatus('Mic permission declined — using simulated wave.');
      this.stopMic();
      this.renderSubControls();
    }
  }

  stopMic() {
    this.micActive = false;
    if (this.micStream) {
      try { this.micStream.getTracks().forEach((t) => t.stop()); } catch {}
      this.micStream = null;
    }
    if (this.audioCtx) {
      try { this.audioCtx.close(); } catch {}
      this.audioCtx = null;
    }
    this.analyser = null;
    this.micData = null;
  }

  setStatus(msg) {
    if (this.statusEl) this.statusEl.textContent = msg || '';
  }

  clearVibeBarStatic() {
    const vb = document.getElementById('phone-vibe-bar');
    if (vb) {
      vb.classList.remove('pbfx-vibe-static');
      vb.style.removeProperty('--pbfx-noise-url');
    }
  }

  removeOverlay() {
    this.clearVibeBarStatic();
    if (this.overlay && this.overlay.parentNode) {
      this.overlay.parentNode.removeChild(this.overlay);
    }
    this.overlay = null;
    this.ringEl = null;
    this.svgEl = null;
    this.defsEl = null;
    this.snakePathEl = null;
    this.snakeGroupEl = null;
    this.snakeHeadsGroupEl = null;
    this.snakeCircles = [];
    this.snakeHeads = [];
    this.audioPathEl = null;
  }

  applyMode() {
    this.stopLoops();
    this.removeOverlay();
    this.hyperStart = null;

    const mode = this.state.mode;
    if (mode === 'off') {
      this.panel.removeAttribute('data-phone-border-fx');
      this.setStatus('Default Phone border active.');
      this.renderSubControls();
      return;
    }

    this.panel.setAttribute('data-phone-border-fx', mode);
    const overlay = document.createElement('div');
    overlay.id = 'phoneBorderFxOverlay';
    overlay.className = `phone-border-fx-overlay phone-border-fx-overlay--${mode}`;
    overlay.setAttribute('aria-hidden', 'true');
    // Mount on document.body (position: fixed) so #errlPanel's overflow/backdrop-filter can NEVER clip outward bleed!
    document.body.appendChild(overlay);
    this.overlay = overlay;
    this.syncOverlayPosition();

    if (mode === 'diffraction') {
      this.buildDiffraction();
      this.setStatus('Diffraction border active on Phone.');
    } else if (mode === 'jumper') {
      this.buildJumper();
      this.setStatus('Gradient Jumper border active on Phone.');
    } else if (mode === 'static') {
      this.buildStatic();
      this.setStatus('Lightweight Static Noise active on Phone.');
    } else if (mode === 'snake') {
      this.buildSnake();
      this.setStatus('Bubble Snake riding Phone border.');
    } else if (mode === 'audio') {
      this.buildAudio();
      this.setStatus(this.micActive ? 'Live mic active on Phone wave border.' : 'Audio Wave riding Phone border.');
    }

    this.renderSubControls();
    this.ensureLoopRunning();
  }

  buildDiffraction() {
    const ring = document.createElement('div');
    ring.className = 'pbfx-ring';
    ring.style.padding = `${this.state.diffWidth}px`;
    if (this.state.diffDiffract) {
      ring.style.filter = 'contrast(1.35) saturate(1.4)';
    }
    this.overlay.appendChild(ring);
    this.ringEl = ring;
    this.updateDiffractionFrame();
  }

  updateDiffractionFrame() {
    if (!this.ringEl) return;
    const pal = DIFFRACTION_PALETTES[this.state.diffPalette] || DIFFRACTION_PALETTES[0];
    let stops = pal.stops;
    if (this.state.diffMirror) {
      stops = [...stops, ...[...stops].reverse().slice(1)];
    }
    this.ringEl.style.background = `conic-gradient(from ${this.angle.toFixed(1)}deg, ${stops.join(', ')})`;
    if (this.state.diffBreathe) {
      const pulse = 0.72 + (Math.sin(this.breatheTime * 0.5) * 0.5 + 0.5) * 0.28;
      this.ringEl.style.opacity = pulse.toFixed(2);
    } else {
      this.ringEl.style.opacity = '1';
    }
  }

  buildJumper() {
    const ring = document.createElement('div');
    ring.className = 'pbfx-ring';
    ring.style.padding = `${this.state.jumpWidth}px`;
    this.overlay.appendChild(ring);
    this.ringEl = ring;
    this.cx = 50;
    this.cy = 50;
    this.updateJumperFrame();

    if (this.state.jumpEnabled) {
      const ms = Math.max(800, Math.round(Number(this.state.jumpIntervalSec || 6) * 1000));
      this.intervalId = setInterval(() => {
        if (this.isPaused()) return;
        this.cx = 22 + Math.random() * 56;
        this.cy = 22 + Math.random() * 56;
      }, ms);
    }
  }

  updateJumperFrame() {
    if (!this.ringEl) return;
    const type = this.state.jumpDiffract ? 'repeating-conic-gradient' : 'conic-gradient';
    const base = JUMPER_PALETTES[this.state.jumpPalette] || JUMPER_PALETTES.cool;
    const colors = this.state.jumpMirror ? `${base}, ${base}` : base;
    this.ringEl.style.background = `${type}(from ${this.angle.toFixed(1)}deg at ${this.cx.toFixed(1)}% ${this.cy.toFixed(1)}%, ${colors})`;
  }

  /** Lightweight tiled-grain static (zero feTurbulence — crisp in Safari & low GPU). */
  buildStatic() {
    const dataUrl = makeNoiseTileDataUrl(
      this.state.staticFreq,
      this.state.staticMono,
      this.state.staticColor
    );
    const target = this.state.staticTarget || 'border';
    const dur = Math.max(0.35, 2.2 - (Number(this.state.staticAnimSpeed || 30) / 100) * 1.8);

    if (target === 'vibe-bar') {
      const vb = document.getElementById('phone-vibe-bar');
      if (vb && dataUrl) {
        vb.style.setProperty('--pbfx-noise-url', `url("${dataUrl}")`);
        vb.classList.add('pbfx-vibe-static');
      }
      // Keep a calm minimal 1px border on the phone when targeting vibe-bar
      this.panel.removeAttribute('data-phone-border-fx');
      return;
    }

    const ring = document.createElement('div');
    ring.className = `pbfx-static-ring${this.state.staticAnimated ? ' is-animated' : ''}`;
    ring.style.padding = `${this.state.staticWidth}px`;
    if (dataUrl) {
      ring.style.backgroundImage = `url("${dataUrl}")`;
      ring.style.backgroundRepeat = 'repeat';
      ring.style.backgroundSize = '48px 48px';
    }
    ring.style.filter = `brightness(${this.state.staticBrightness})`;
    ring.style.animationDuration = `${dur.toFixed(2)}s`;
    this.overlay.appendChild(ring);
    this.ringEl = ring;

    if (target === 'border-crt') {
      const crt = document.createElement('div');
      crt.className = 'pbfx-static-crt';
      if (dataUrl) crt.style.backgroundImage = `url("${dataUrl}")`;
      this.overlay.appendChild(crt);
    }
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.syncOverlayPosition());
      this.resizeObserver.observe(this.panel);
    }
    this.syncOverlayPosition();
  }

  buildSnake() {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.classList.add('pbfx-svg');
    const defs = document.createElementNS(SVG_NS, 'defs');
    defs.innerHTML = `<filter id="pbfx-snake-glow"><feGaussianBlur stdDeviation="1.8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
    svg.appendChild(defs);

    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#8b5cf6');
    path.setAttribute('stroke-width', String(this.state.snakeRailWidth));
    path.setAttribute('opacity', '0.5');
    path.setAttribute('filter', 'url(#pbfx-snake-glow)');
    svg.appendChild(path);

    const group = document.createElementNS(SVG_NS, 'g');
    svg.appendChild(group);

    const headsGroup = document.createElementNS(SVG_NS, 'g');
    svg.appendChild(headsGroup);

    this.overlay.appendChild(svg);
    this.svgEl = svg;
    this.defsEl = defs;
    this.snakePathEl = path;
    this.snakeGroupEl = group;
    this.snakeHeadsGroupEl = headsGroup;

    this.rebuildSnakeCircles();
    this.rebuildSnakeHeads();
    this.syncSvgGeometry();

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.syncSvgGeometry());
      this.resizeObserver.observe(this.panel);
    }
  }

  rebuildSnakeCircles() {
    if (!this.snakeGroupEl) return;
    this.snakeGroupEl.innerHTML = '';
    this.snakeCircles = [];
    const count = Math.max(1, Math.min(100, Math.round(this.state.snakeCount)));
    for (let i = count - 1; i >= 0; i -= 1) {
      const c = document.createElementNS(SVG_NS, 'circle');
      const r = 4.0 - (i / Math.max(count, 1)) * 2.2;
      c.setAttribute('r', r.toFixed(2));
      c.setAttribute('fill', `hsl(${(i * 18) % 360}, 100%, 62%)`);
      c.setAttribute('opacity', '0.88');
      this.snakeGroupEl.appendChild(c);
      this.snakeCircles.push({ el: c, index: i });
    }
  }

  rebuildSnakeHeads() {
    if (!this.snakeHeadsGroupEl) return;
    this.snakeHeadsGroupEl.innerHTML = '';
    this.snakeHeads = [];
    const headMode = this.state.snakeHead || 'errl';
    if (headMode === 'bubbles') return;

    if (headMode === 'errl') {
      const el = createErrlHeadBadge(this.defsEl, 9);
      this.snakeHeadsGroupEl.appendChild(el);
      this.snakeHeads.push({ el, offsetFrac: 0 });
    } else if (headMode === 'avatar') {
      const el = createAvatarHeadBadge(this.defsEl, 'pbfx-avatar-clip', 9);
      this.snakeHeadsGroupEl.appendChild(el);
      this.snakeHeads.push({ el, offsetFrac: 0 });
    } else if (headMode === 'both') {
      const errlEl = createErrlHeadBadge(this.defsEl, 9);
      const avatarEl = createAvatarHeadBadge(this.defsEl, 'pbfx-avatar-clip-both', 9);
      this.snakeHeadsGroupEl.appendChild(errlEl);
      this.snakeHeadsGroupEl.appendChild(avatarEl);
      this.snakeHeads.push({ el: errlEl, offsetFrac: 0 });
      this.snakeHeads.push({ el: avatarEl, offsetFrac: 0.5 });
    }
  }

  buildAudio() {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.classList.add('pbfx-svg');
    svg.innerHTML = `
      <defs>
        <linearGradient id="pbfx-grad-neon" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ec4899" />
          <stop offset="50%" stop-color="#8b5cf6" />
          <stop offset="100%" stop-color="#06b6d4" />
        </linearGradient>
        <linearGradient id="pbfx-grad-heat" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ff2a2a" />
          <stop offset="50%" stop-color="#facc15" />
          <stop offset="100%" stop-color="#00f5a0" />
        </linearGradient>
        <linearGradient id="pbfx-grad-rainbow" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#ff0055" />
          <stop offset="25%" stop-color="#f5ffb7" />
          <stop offset="50%" stop-color="#00f5a0" />
          <stop offset="75%" stop-color="#34e1ff" />
          <stop offset="100%" stop-color="#ff34f5" />
        </linearGradient>
      </defs>
    `;
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke-width', String(this.state.audioWidth));
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    this.applyAudioStroke(path);
    svg.appendChild(path);

    this.overlay.appendChild(svg);
    this.svgEl = svg;
    this.audioPathEl = path;
    this.syncSvgGeometry();

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.syncSvgGeometry());
      this.resizeObserver.observe(this.panel);
    }
  }

  applyAudioStroke(pathEl) {
    if (!pathEl) return;
    let stroke = this.state.audioColor || '#ec4899';
    if (this.state.audioStyle === 'neon') stroke = 'url(#pbfx-grad-neon)';
    else if (this.state.audioStyle === 'heat') stroke = 'url(#pbfx-grad-heat)';
    else if (this.state.audioStyle === 'rainbow') stroke = 'url(#pbfx-grad-rainbow)';
    pathEl.setAttribute('stroke', stroke);
  }

  syncOverlayPosition() {
    if (!this.overlay || !this.panel) return;
    if (this.panel.classList.contains('minimized') || document.body.classList.contains('errl-phone-hidden')) {
      this.overlay.style.display = 'none';
      return;
    }
    const rect = this.panel.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) {
      this.overlay.style.display = 'none';
      return;
    }
    this.overlay.style.display = 'block';
    this.overlay.style.left = `${rect.left}px`;
    this.overlay.style.top = `${rect.top}px`;
    this.overlay.style.width = `${rect.width}px`;
    this.overlay.style.height = `${rect.height}px`;
    const cs = window.getComputedStyle(this.panel);
    this.overlay.style.borderRadius = cs.borderRadius || '14px';
    const panelZ = parseInt(cs.zIndex, 10);
    this.overlay.style.zIndex = String(Number.isFinite(panelZ) ? panelZ + 2 : 35);
  }

  syncSvgGeometry() {
    this.syncOverlayPosition();
    if (!this.svgEl || !this.panel) return;
    const rect = this.panel.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    if (w < 20 || h < 20) return;
    const pad = 16;
    this.svgEl.setAttribute('viewBox', `${-pad} ${-pad} ${w + pad * 2} ${h + pad * 2}`);
    const cs = window.getComputedStyle(this.panel);
    const radius = parseFloat(cs.borderTopLeftRadius) || 14;
    this.boxW = w;
    this.boxH = h;
    this.boxR = radius;

    if (this.snakePathEl) {
      // Trace RIGHT ON the exact outer border (0px inset) — 16px viewBox pad lets head & bubbles extend cleanly outside!
      this.snakePathEl.setAttribute('d', buildRoundedRectPath(w, h, 0, radius));
      try {
        this.snakePathLength = this.snakePathEl.getTotalLength();
      } catch {
        this.snakePathLength = 0;
      }
    }
  }

  ensureLoopRunning() {
    if (this.rafId !== null) return;
    const mode = this.state.mode;
    if (mode === 'off' || mode === 'static') return;

    const tick = () => {
      this.rafId = null;
      if (this.state.mode === 'off') return;

      if (!this.isPaused()) {
        this.syncOverlayPosition();
        if (this.state.mode === 'diffraction') {
          const dir = this.state.diffReverse ? -1 : 1;
          this.angle = (this.angle + this.state.diffSpeed * dir + 360) % 360;
          if (this.state.diffJump > 0 && Math.random() < this.state.diffJump * 0.02) {
            this.angle = (this.angle + 130) % 360;
          }
          this.breatheTime += 0.05;
          this.updateDiffractionFrame();
        } else if (this.state.mode === 'jumper') {
          this.angle = (this.angle + this.state.jumpSpeed) % 360;
          this.updateJumperFrame();
        } else if (this.state.mode === 'snake') {
          this.tickSnake();
        } else if (this.state.mode === 'audio') {
          this.tickAudio();
        }
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  tickSnake() {
    if (!this.snakePathEl || !this.snakePathLength) return;
    const len = this.snakePathLength;

    let effectiveSpeed = this.state.snakeSpeed;
    if (this.state.snakeHyperCycle) {
      if (!this.hyperStart) this.hyperStart = Date.now();
      const duration = 60 * 1000;
      const progress = ((Date.now() - this.hyperStart) % duration) / duration;
      if (progress <= 0.5) {
        const targetCount = 1 + Math.floor(progress * 2 * 99);
        if (targetCount !== this.snakeCircles.length) {
          this.state.snakeCount = targetCount;
          this.rebuildSnakeCircles();
        }
        effectiveSpeed = 0.25;
      } else {
        if (this.snakeCircles.length !== 100) {
          this.state.snakeCount = 100;
          this.rebuildSnakeCircles();
        }
        effectiveSpeed = 0.25 + (progress - 0.5) * 2 * 4.75;
      }
    } else {
      this.hyperStart = null;
      if (this.state.snakeAutoGrow && this.state.snakeCount < 100 && Math.random() < 0.05) {
        this.state.snakeCount += 1;
        this.rebuildSnakeCircles();
      }
    }

    this.snakePhase = (this.snakePhase + effectiveSpeed * 1.9) % len;
    const spacing = Math.min(10, (len * 0.58) / Math.max(this.snakeCircles.length, 1));
    const headLeadOffset = this.snakeHeads.length > 0 ? 10 : 0;

    for (let k = 0; k < this.snakeCircles.length; k += 1) {
      const item = this.snakeCircles[k];
      let d = (this.snakePhase - headLeadOffset - item.index * spacing) % len;
      if (d < 0) d += len;
      const pt = this.snakePathEl.getPointAtLength(d);
      item.el.setAttribute('cx', pt.x.toFixed(1));
      item.el.setAttribute('cy', pt.y.toFixed(1));
    }

    for (let h = 0; h < this.snakeHeads.length; h += 1) {
      const head = this.snakeHeads[h];
      let d = (this.snakePhase + head.offsetFrac * len) % len;
      if (d < 0) d += len;
      const pt = this.snakePathEl.getPointAtLength(d);
      head.el.setAttribute('transform', `translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`);
    }
  }

  tickAudio() {
    if (!this.audioPathEl || !this.boxW || !this.boxH) return;
    const band = this.state.audioBand;
    this.time += band === 'bass' ? 0.035 : band === 'treble' ? 0.14 : 0.075;

    let amp = 2.0;
    if (this.micActive && this.analyser && this.micData) {
      this.analyser.getByteFrequencyData(this.micData);
      let sum = 0;
      for (let i = 0; i < this.micData.length; i += 1) sum += this.micData[i];
      const avg = sum / this.micData.length;
      amp = Math.max(0.6, (avg / 255) * 8.0);
    } else {
      const base = band === 'bass' ? 3.2 : band === 'treble' ? 1.6 : 2.2;
      amp = base + Math.sin(this.time * 0.7) * 0.7 + (band === 'treble' ? Math.random() * 1.1 : 0);
    }
    amp = Math.min(8, amp * this.state.audioGain);

    const w = this.boxW;
    const h = this.boxH;
    // Trace RIGHT ON the exact outer border (0px inset) — 16px SVG viewBox pad lets peaks extend outside!
    const inset = 0;
    const pX = inset;
    const pY = inset;
    const pW = Math.max(12, w - inset * 2);
    const pH = Math.max(12, h - inset * 2);
    const effR = Math.max(0, Math.min(this.boxR - inset, pW / 2, pH / 2));

    const points = [];
    const step = 8;

    for (let x = pX + effR; x <= pX + pW - effR; x += step) points.push({ x, y: pY, nx: 0, ny: -1, c: false });
    const trC = { x: pX + pW - effR, y: pY + effR };
    for (let a = -90; a <= 0; a += 18) {
      const rad = (a * Math.PI) / 180;
      points.push({ x: trC.x + effR * Math.cos(rad), y: trC.y + effR * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
    }
    for (let y = pY + effR; y <= pY + pH - effR; y += step) points.push({ x: pX + pW, y, nx: 1, ny: 0, c: false });
    const brC = { x: pX + pW - effR, y: pY + pH - effR };
    for (let a = 0; a <= 90; a += 18) {
      const rad = (a * Math.PI) / 180;
      points.push({ x: brC.x + effR * Math.cos(rad), y: brC.y + effR * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
    }
    for (let x = pX + pW - effR; x >= pX + effR; x -= step) points.push({ x, y: pY + pH, nx: 0, ny: 1, c: false });
    const blC = { x: pX + effR, y: pY + pH - effR };
    for (let a = 90; a <= 180; a += 18) {
      const rad = (a * Math.PI) / 180;
      points.push({ x: blC.x + effR * Math.cos(rad), y: blC.y + effR * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
    }
    for (let y = pY + pH - effR; y >= pY + effR; y -= step) points.push({ x: pX, y, nx: -1, ny: 0, c: false });
    const tlC = { x: pX + effR, y: pY + effR };
    for (let a = 180; a < 270; a += 18) {
      const rad = (a * Math.PI) / 180;
      points.push({ x: tlC.x + effR * Math.cos(rad), y: tlC.y + effR * Math.sin(rad), nx: Math.cos(rad), ny: Math.sin(rad), c: true });
    }

    let totalDist = 0;
    const dists = [0];
    for (let i = 1; i < points.length; i += 1) {
      const dx = points[i].x - points[i - 1].x;
      const dy = points[i].y - points[i - 1].y;
      totalDist += Math.hypot(dx, dy);
      dists.push(totalDist);
    }

    const baseFreq = band === 'bass' ? 0.035 : band === 'treble' ? 0.14 : 0.075;
    const rawFreq = baseFreq * Number(this.state.audioFreq || 1);
    const cycles = Math.max(1, Math.round((totalDist * rawFreq) / (2 * Math.PI)));
    const adjFreq = (cycles * 2 * Math.PI) / Math.max(1, totalDist);

    let d = '';
    for (let i = 0; i < points.length; i += 1) {
      const pt = points[i];
      const localAmp = !this.state.audioPulseCorners && pt.c ? 0 : amp;
      const wave = getWaveY(this.state.audioShape, dists[i] * adjFreq + this.time, localAmp);
      const fx = pt.x + pt.nx * wave;
      const fy = pt.y + pt.ny * wave;
      d += i === 0 ? `M ${fx.toFixed(1)},${fy.toFixed(1)} ` : `L ${fx.toFixed(1)},${fy.toFixed(1)} `;
    }
    d += 'Z';
    this.audioPathEl.setAttribute('d', d);
  }

  renderSubControls() {
    if (!this.controlsHost) return;
    this.controlsHost.innerHTML = '';
    const mode = this.state.mode;
    if (mode === 'off') return;

    const addRange = (label, key, min, max, step, onAfter, suffix = '') => {
      const row = document.createElement('div');
      row.className = 'sliderRow';
      const lbl = document.createElement('label');
      lbl.textContent = label;
      const input = document.createElement('input');
      input.type = 'range';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(this.state[key]);
      const valEl = document.createElement('span');
      valEl.className = 'pbfx-val';
      valEl.textContent = `${this.state[key]}${suffix}`;
      input.addEventListener('input', () => {
        this.state[key] = parseFloat(input.value);
        valEl.textContent = `${this.state[key]}${suffix}`;
        saveState(this.state);
        if (onAfter) onAfter();
      });
      row.appendChild(lbl);
      row.appendChild(input);
      row.appendChild(valEl);
      this.controlsHost.appendChild(row);
    };

    const addSelect = (label, key, options, onAfter) => {
      const row = document.createElement('div');
      row.className = 'sliderRow';
      const lbl = document.createElement('label');
      lbl.textContent = label;
      const sel = document.createElement('select');
      sel.style.flex = '1';
      options.forEach((opt) => {
        const o = document.createElement('option');
        o.value = String(opt.value);
        o.textContent = opt.label;
        sel.appendChild(o);
      });
      sel.value = String(this.state[key]);
      sel.addEventListener('change', () => {
        this.state[key] = typeof options[0].value === 'number' ? Number(sel.value) : sel.value;
        saveState(this.state);
        if (onAfter) onAfter();
      });
      row.appendChild(lbl);
      row.appendChild(sel);
      this.controlsHost.appendChild(row);
    };

    const addColor = (label, key, onAfter) => {
      const row = document.createElement('div');
      row.className = 'sliderRow';
      const lbl = document.createElement('label');
      lbl.textContent = label;
      const input = document.createElement('input');
      input.type = 'color';
      input.value = this.state[key] || '#34e1ff';
      input.className = 'pbfx-color-input';
      input.addEventListener('input', () => {
        this.state[key] = input.value;
        saveState(this.state);
        if (onAfter) onAfter();
      });
      row.appendChild(lbl);
      row.appendChild(input);
      this.controlsHost.appendChild(row);
    };

    const addCheck = (label, key, onAfter) => {
      const row = document.createElement('label');
      row.className = 'phone-check-row';
      const sp = document.createElement('span');
      sp.textContent = label;
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = Boolean(this.state[key]);
      cb.addEventListener('change', () => {
        this.state[key] = cb.checked;
        saveState(this.state);
        if (onAfter) onAfter();
      });
      row.appendChild(sp);
      row.appendChild(cb);
      this.controlsHost.appendChild(row);
    };

    if (mode === 'diffraction') {
      addSelect('Palette', 'diffPalette', DIFFRACTION_PALETTES.map((p) => ({ value: p.id, label: p.name })), () => this.updateDiffractionFrame());
      addRange('Width', 'diffWidth', 1, 10, 1, () => { if (this.ringEl) this.ringEl.style.padding = `${this.state.diffWidth}px`; }, 'px');
      addRange('Speed', 'diffSpeed', 0, 10, 0.2);
      addRange('Jump', 'diffJump', 0, 1, 0.05);
      addCheck('Mirror stops', 'diffMirror', () => this.updateDiffractionFrame());
      addCheck('Diffract contrast', 'diffDiffract', () => {
        if (this.ringEl) this.ringEl.style.filter = this.state.diffDiffract ? 'contrast(1.35) saturate(1.4)' : 'none';
      });
      addCheck('Reverse spin', 'diffReverse');
      addCheck('Breathe pulse', 'diffBreathe', () => this.updateDiffractionFrame());
    } else if (mode === 'jumper') {
      addSelect('Palette', 'jumpPalette', [
        { value: 'rainbow', label: 'Rainbow' },
        { value: 'cool', label: 'Cool' },
        { value: 'warm', label: 'Warm' },
        { value: 'cyber', label: 'Cyber' },
      ], () => this.updateJumperFrame());
      addRange('Width', 'jumpWidth', 1, 10, 1, () => { if (this.ringEl) this.ringEl.style.padding = `${this.state.jumpWidth}px`; }, 'px');
      addRange('Spin', 'jumpSpeed', 0, 6, 0.2);
      addCheck('Quantum Jump', 'jumpEnabled', () => this.applyMode());
      if (this.state.jumpEnabled) {
        addRange('Jump Timer', 'jumpIntervalSec', 1, 20, 0.5, () => this.applyMode(), 's');
      }
      addCheck('Mirror', 'jumpMirror', () => this.updateJumperFrame());
      addCheck('Repeating Conic', 'jumpDiffract', () => this.updateJumperFrame());
    } else if (mode === 'static') {
      addSelect('Target', 'staticTarget', [
        { value: 'border', label: 'Border only' },
        { value: 'border-crt', label: 'Border + CRT' },
        { value: 'vibe-bar', label: 'Vibe Bar' },
      ], () => this.applyMode());
      addRange('Density', 'staticFreq', 0.15, 0.95, 0.05, () => this.applyMode());
      if (this.state.staticTarget !== 'vibe-bar') {
        addRange('Thickness', 'staticWidth', 1, 8, 1, () => {
          if (this.ringEl) this.ringEl.style.padding = `${this.state.staticWidth}px`;
        }, 'px');
        addRange('Brightness', 'staticBrightness', 0.5, 2.2, 0.1, () => {
          if (this.ringEl) this.ringEl.style.filter = `brightness(${this.state.staticBrightness})`;
        });
      }
      addCheck('Monochrome', 'staticMono', () => this.applyMode());
      if (!this.state.staticMono) {
        addColor('Tint', 'staticColor', () => this.applyMode());
      }
      addCheck('Animate grain', 'staticAnimated', () => {
        if (this.ringEl) this.ringEl.classList.toggle('is-animated', this.state.staticAnimated);
      });
      if (this.state.staticAnimated) {
        addRange('Anim Speed', 'staticAnimSpeed', 0, 100, 5, () => {
          if (this.ringEl) {
            const dur = Math.max(0.35, 2.2 - (this.state.staticAnimSpeed / 100) * 1.8);
            this.ringEl.style.animationDuration = `${dur.toFixed(2)}s`;
          }
        });
      }
    } else if (mode === 'snake') {
      addSelect('Head', 'snakeHead', [
        { value: 'errl', label: 'Errl SVG' },
        { value: 'avatar', label: 'My Avatar' },
        { value: 'both', label: 'Errl + Avatar' },
        { value: 'bubbles', label: 'Bubbles only' },
      ], () => {
        this.rebuildSnakeHeads();
        this.syncSvgGeometry();
      });
      addRange('Length', 'snakeCount', 1, 100, 1, () => this.rebuildSnakeCircles());
      addRange('Speed', 'snakeSpeed', 0.2, 5.0, 0.1);
      addRange('Rail', 'snakeRailWidth', 1, 6, 1, () => {
        if (this.snakePathEl) this.snakePathEl.setAttribute('stroke-width', String(this.state.snakeRailWidth));
      }, 'px');
      addCheck('Auto Grow', 'snakeAutoGrow');
      addCheck('Hyper Cycle (60s)', 'snakeHyperCycle', () => { this.hyperStart = null; });
    } else if (mode === 'audio') {
      addSelect('Shape', 'audioShape', [
        { value: 'sine', label: 'Sine' },
        { value: 'triangle', label: 'Triangle' },
        { value: 'square', label: 'Square' },
        { value: 'sawtooth', label: 'Sawtooth' },
        { value: 'noise', label: 'Noise' },
      ]);
      addSelect('Band', 'audioBand', [
        { value: 'bass', label: 'Bass' },
        { value: 'mid', label: 'Mid' },
        { value: 'treble', label: 'Treble' },
      ]);
      addSelect('Style', 'audioStyle', [
        { value: 'neon', label: 'Neon' },
        { value: 'rainbow', label: 'Rainbow' },
        { value: 'heat', label: 'Heat' },
        { value: 'color', label: 'Custom Color' },
      ], () => {
        this.applyAudioStroke(this.audioPathEl);
        this.renderSubControls();
      });
      if (this.state.audioStyle === 'color') {
        addColor('Wave Color', 'audioColor', () => this.applyAudioStroke(this.audioPathEl));
      }
      addRange('Gain', 'audioGain', 0.1, 3.0, 0.1);
      addRange('Density', 'audioFreq', 0.1, 3.0, 0.1);
      addRange('Thickness', 'audioWidth', 1, 8, 0.5, () => {
        if (this.audioPathEl) this.audioPathEl.setAttribute('stroke-width', String(this.state.audioWidth));
      }, 'px');
      addCheck('Pulse corners', 'audioPulseCorners');

      const btnRow = document.createElement('div');
      btnRow.className = 'phone-btn-row';
      const micBtn = document.createElement('button');
      micBtn.type = 'button';
      micBtn.className = `mini-reset${this.micActive ? ' active' : ''}`;
      micBtn.textContent = this.micActive ? 'Stop Mic' : 'Use Mic (Optional)';
      micBtn.addEventListener('click', () => this.toggleMic());
      btnRow.appendChild(micBtn);
      this.controlsHost.appendChild(btnRow);
    }
  }
}

function initPhoneBorderFx() {
  const panel = document.getElementById('errlPanel');
  const modeSelect = document.getElementById('phoneBorderFxMode');
  const controlsHost = document.getElementById('phoneBorderFxControls');
  const resetBtn = document.getElementById('phoneBorderFxReset');
  const statusEl = document.getElementById('phoneBorderFxStatus');
  if (!panel || !modeSelect) return;
  if (window.__errlPhoneBorderFx) return;
  window.__errlPhoneBorderFx = new PhoneBorderFxController(panel, modeSelect, controlsHost, resetBtn, statusEl);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPhoneBorderFx);
} else {
  initPhoneBorderFx();
}
