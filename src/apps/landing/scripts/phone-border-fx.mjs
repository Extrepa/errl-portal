/**
 * Errl Phone Border FX (Opt-in Experiment)
 * Brings all 5 border experiments (Diffraction, Gradient Jumper, Static Noise,
 * Bubble/Neon Snake, and Audio-Reactive Wave) onto #errlPanel as an opt-in
 * overlay controlled from the Phone's HUD / Comfort tab.
 *
 * Off by default. Local-only (localStorage). Zero impact when off, minimized,
 * hidden, or when reduced-motion / perf-safe is active.
 */

const STORAGE_KEY = 'errl_phone_border_fx_v1';
const SVG_NS = 'http://www.w3.org/2000/svg';

const DIFFRACTION_PALETTES = [
  { id: 0, name: 'Prism', stops: ['#ff00ff', '#00ffff', '#ffff00', '#ff00ff'] },
  { id: 1, name: 'Solar', stops: ['#ff4500', '#ff8c00', '#ffd700', '#ff4500'] },
  { id: 2, name: 'Ice', stops: ['#00ffff', '#1e90ff', '#ffffff', '#00ffff'] },
  { id: 3, name: 'Matrix', stops: ['#00ff00', '#041204', '#00ff00', '#041204'] },
  { id: 4, name: 'Rainbow', stops: ['#ff00ff', '#ff0044', '#ffff00', '#00ff66', '#00ffff', '#4466ff', '#ff00ff'] },
  { id: 5, name: 'Mint', stops: ['#10b981', '#3b82f6', '#34e1ff', '#10b981'] },
];

const JUMPER_PALETTES = {
  rainbow: '#ff0000 0deg, #00ff00 60deg, #0000ff 120deg, #00ff00 180deg, #ff0000 240deg, #ff0000 360deg',
  cool: '#0ea5e9 0deg, #8b5cf6 90deg, #ec4899 180deg, #8b5cf6 270deg, #0ea5e9 360deg',
  warm: '#ef4444 0deg, #f59e0b 90deg, #ef4444 180deg, #f59e0b 270deg, #ef4444 360deg',
  cyber: '#02070a 0deg, #22d3ee 45deg, #02070a 90deg, #e879f9 135deg, #02070a 180deg, #22d3ee 225deg, #02070a 270deg, #e879f9 315deg, #02070a 360deg',
};

const DEFAULT_STATE = {
  mode: 'off', // 'off' | 'diffraction' | 'jumper' | 'static' | 'snake' | 'audio'
  // Diffraction
  diffPalette: 0,
  diffWidth: 3,
  diffSpeed: 2,
  diffJump: 0.25,
  diffMirror: false,
  diffDiffract: false,
  // Gradient Jumper
  jumpPalette: 'rainbow',
  jumpWidth: 3,
  jumpSpeed: 1.4,
  jumpMirror: false,
  jumpDiffract: false,
  jumpEnabled: true,
  jumpIntervalMs: 2500,
  // Static Noise
  staticFreq: 0.65,
  staticWidth: 4,
  staticBrightness: 1.25,
  staticMono: true,
  staticAnimated: true,
  // Bubble / Neon Snake
  snakeCount: 22,
  snakeSpeed: 1.4,
  snakeRailWidth: 2,
  snakeAutoGrow: false,
  // Audio Wave
  audioShape: 'sine', // 'sine' | 'triangle' | 'square' | 'sawtooth' | 'noise'
  audioBand: 'mid',   // 'bass' | 'mid' | 'treble'
  audioStyle: 'neon', // 'pink' | 'neon' | 'heat' | 'rainbow'
  audioGain: 1.0,
  audioWidth: 2.5,
  audioPulseCorners: true,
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

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota / privacy mode errors
  }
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

    // Runtime animation state
    this.angle = 0;
    this.cx = 50;
    this.cy = 50;
    this.time = 0;
    this.snakePhase = 0;
    this.snakePathEl = null;
    this.snakeCircles = [];
    this.snakePathLength = 0;
    this.audioPathEl = null;
    this.turbulenceEl = null;
    this.ringEl = null;

    // Optional mic state (never persisted)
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
        saveState(this.state);
        if (this.modeSelect) this.modeSelect.value = 'off';
        this.applyMode();
      });
    }
  }

  bindEnvObservers() {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.state.mode !== 'off') {
        this.ensureLoopRunning();
      }
    });

    if (typeof MutationObserver !== 'undefined') {
      this.mutationObserver = new MutationObserver(() => {
        if (this.state.mode !== 'off' && !this.isPaused()) {
          this.syncSvgGeometry();
          this.ensureLoopRunning();
        }
      });
      this.mutationObserver.observe(this.panel, { attributes: true, attributeFilter: ['class'] });
      this.mutationObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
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
    } catch (err) {
      this.setStatus('Mic permission declined — using simulated wave.');
      this.stopMic();
      this.renderSubControls();
    }
  }

  stopMic() {
    this.micActive = false;
    if (this.micStream) {
      try {
        this.micStream.getTracks().forEach((t) => t.stop());
      } catch {
        // ignore
      }
      this.micStream = null;
    }
    if (this.audioCtx) {
      try {
        this.audioCtx.close();
      } catch {
        // ignore
      }
      this.audioCtx = null;
    }
    this.analyser = null;
    this.micData = null;
  }

  setStatus(msg) {
    if (this.statusEl) this.statusEl.textContent = msg || '';
  }

  removeOverlay() {
    if (this.overlay && this.overlay.parentNode) {
      this.overlay.parentNode.removeChild(this.overlay);
    }
    this.overlay = null;
    this.ringEl = null;
    this.turbulenceEl = null;
    this.snakePathEl = null;
    this.snakeCircles = [];
    this.audioPathEl = null;
  }

  applyMode() {
    this.stopLoops();
    this.removeOverlay();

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
    this.panel.appendChild(overlay);
    this.overlay = overlay;

    if (mode === 'diffraction') {
      this.buildDiffraction();
      this.setStatus('Diffraction conic border active on Phone.');
    } else if (mode === 'jumper') {
      this.buildJumper();
      this.setStatus('Gradient Jumper border active on Phone.');
    } else if (mode === 'static') {
      this.buildStatic();
      this.setStatus('Static Noise border active on Phone.');
    } else if (mode === 'snake') {
      this.buildSnake();
      this.setStatus('Bubble Snake SVG border active on Phone.');
    } else if (mode === 'audio') {
      this.buildAudio();
      this.setStatus(this.micActive ? 'Live mic active on Phone wave border.' : 'Audio Wave border (simulated) active on Phone.');
    }

    this.renderSubControls();
    this.ensureLoopRunning();
  }

  buildDiffraction() {
    const ring = document.createElement('div');
    ring.className = 'pbfx-ring';
    ring.style.padding = `${this.state.diffWidth}px`;
    if (this.state.diffDiffract) {
      ring.style.filter = 'contrast(1.4) saturate(1.5)';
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
      this.intervalId = setInterval(() => {
        if (this.isPaused()) return;
        this.cx = 20 + Math.random() * 60;
        this.cy = 20 + Math.random() * 60;
      }, Math.max(400, this.state.jumpIntervalMs));
    }
  }

  updateJumperFrame() {
    if (!this.ringEl) return;
    const type = this.state.jumpDiffract ? 'repeating-conic-gradient' : 'conic-gradient';
    const base = JUMPER_PALETTES[this.state.jumpPalette] || JUMPER_PALETTES.rainbow;
    const colors = this.state.jumpMirror ? `${base}, ${base}` : base;
    this.ringEl.style.background = `${type}(from ${this.angle.toFixed(1)}deg at ${this.cx.toFixed(1)}% ${this.cy.toFixed(1)}%, ${colors})`;
  }

  buildStatic() {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.position = 'absolute';
    const mono = this.state.staticMono ? '<feColorMatrix type="saturate" values="0" />' : '';
    svg.innerHTML = `<defs><filter id="pbfx-static-filter"><feTurbulence type="fractalNoise" baseFrequency="${this.state.staticFreq}" numOctaves="2" seed="1" />${mono}</filter></defs>`;
    this.overlay.appendChild(svg);
    this.turbulenceEl = svg.querySelector('feTurbulence');

    const ring = document.createElement('div');
    ring.className = `pbfx-static-ring${this.state.staticAnimated ? ' is-animated' : ''}`;
    ring.style.borderWidth = `${this.state.staticWidth}px`;
    ring.style.filter = `url(#pbfx-static-filter) brightness(${this.state.staticBrightness})`;
    this.overlay.appendChild(ring);
    this.ringEl = ring;

    this.intervalId = setInterval(() => {
      if (this.isPaused() || !this.turbulenceEl) return;
      this.turbulenceEl.setAttribute('seed', String(Math.floor(Math.random() * 100)));
    }, 90);
  }

  buildSnake() {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.classList.add('pbfx-svg');
    svg.innerHTML = `<defs><filter id="pbfx-snake-glow"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;

    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', '#8b5cf6');
    path.setAttribute('stroke-width', String(this.state.snakeRailWidth));
    path.setAttribute('opacity', '0.55');
    path.setAttribute('filter', 'url(#pbfx-snake-glow)');
    svg.appendChild(path);

    const group = document.createElementNS(SVG_NS, 'g');
    svg.appendChild(group);

    this.overlay.appendChild(svg);
    this.svgEl = svg;
    this.snakePathEl = path;
    this.snakeGroupEl = group;

    this.rebuildSnakeCircles();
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
    const count = Math.max(4, Math.min(60, Math.round(this.state.snakeCount)));
    for (let i = count - 1; i >= 0; i -= 1) {
      const c = document.createElementNS(SVG_NS, 'circle');
      const r = 4.6 - (i / Math.max(count, 1)) * 2.4;
      c.setAttribute('r', r.toFixed(2));
      c.setAttribute('fill', `hsl(${(i * 15) % 360}, 100%, 62%)`);
      c.setAttribute('opacity', '0.88');
      this.snakeGroupEl.appendChild(c);
      this.snakeCircles.push({ el: c, index: i });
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
    let stroke = '#ec4899';
    if (this.state.audioStyle === 'neon') stroke = 'url(#pbfx-grad-neon)';
    else if (this.state.audioStyle === 'heat') stroke = 'url(#pbfx-grad-heat)';
    else if (this.state.audioStyle === 'rainbow') stroke = 'url(#pbfx-grad-rainbow)';
    pathEl.setAttribute('stroke', stroke);
  }

  syncSvgGeometry() {
    if (!this.svgEl || !this.panel) return;
    const w = this.panel.clientWidth;
    const h = this.panel.clientHeight;
    if (w < 20 || h < 20) return;
    this.svgEl.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const cs = window.getComputedStyle(this.panel);
    const radius = parseFloat(cs.borderTopLeftRadius) || 14;
    this.boxW = w;
    this.boxH = h;
    this.boxR = radius;

    if (this.snakePathEl) {
      const inset = 5 + this.state.snakeRailWidth / 2;
      this.snakePathEl.setAttribute('d', buildRoundedRectPath(w, h, inset, radius));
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
        if (this.state.mode === 'diffraction') {
          this.angle = (this.angle + this.state.diffSpeed) % 360;
          if (this.state.diffJump > 0 && Math.random() < this.state.diffJump * 0.02) {
            this.angle = (this.angle + 130) % 360;
          }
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
    this.snakePhase = (this.snakePhase + this.state.snakeSpeed * 2.2) % len;

    if (this.state.snakeAutoGrow && this.state.snakeCount < 60 && Math.random() < 0.04) {
      this.state.snakeCount += 1;
      this.rebuildSnakeCircles();
    }

    const spacing = Math.min(11, (len * 0.55) / Math.max(this.snakeCircles.length, 1));
    for (let k = 0; k < this.snakeCircles.length; k += 1) {
      const item = this.snakeCircles[k];
      let d = (this.snakePhase - item.index * spacing) % len;
      if (d < 0) d += len;
      const pt = this.snakePathEl.getPointAtLength(d);
      item.el.setAttribute('cx', pt.x.toFixed(1));
      item.el.setAttribute('cy', pt.y.toFixed(1));
    }
  }

  tickAudio() {
    if (!this.audioPathEl || !this.boxW || !this.boxH) return;
    const band = this.state.audioBand;
    this.time += band === 'bass' ? 0.04 : band === 'treble' ? 0.16 : 0.09;

    let amp = 2.6;
    if (this.micActive && this.analyser && this.micData) {
      this.analyser.getByteFrequencyData(this.micData);
      let sum = 0;
      for (let i = 0; i < this.micData.length; i += 1) sum += this.micData[i];
      const avg = sum / this.micData.length;
      amp = Math.max(0.8, (avg / 255) * 9.5);
    } else {
      const base = band === 'bass' ? 3.8 : band === 'treble' ? 2.0 : 2.6;
      amp = base + Math.sin(this.time * 0.7) * 0.9 + (band === 'treble' ? Math.random() * 1.4 : 0);
    }
    amp = Math.min(9, amp * this.state.audioGain);

    const w = this.boxW;
    const h = this.boxH;
    const inset = Math.min(10, 4 + amp * 0.55);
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

    const rawFreq = band === 'bass' ? 0.035 : band === 'treble' ? 0.12 : 0.075;
    const cycles = Math.max(2, Math.round((totalDist * rawFreq) / (2 * Math.PI)));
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

    const addRange = (label, key, min, max, step, onAfter) => {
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
      input.addEventListener('input', () => {
        this.state[key] = parseFloat(input.value);
        saveState(this.state);
        if (onAfter) onAfter();
      });
      row.appendChild(lbl);
      row.appendChild(input);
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
      addRange('Width', 'diffWidth', 1, 8, 1, () => { if (this.ringEl) this.ringEl.style.padding = `${this.state.diffWidth}px`; });
      addRange('Speed', 'diffSpeed', 0, 8, 0.5);
      addRange('Jump %', 'diffJump', 0, 1, 0.05);
      addCheck('Mirror stops', 'diffMirror', () => this.updateDiffractionFrame());
      addCheck('Diffract contrast', 'diffDiffract', () => {
        if (this.ringEl) this.ringEl.style.filter = this.state.diffDiffract ? 'contrast(1.4) saturate(1.5)' : 'none';
      });
    } else if (mode === 'jumper') {
      addSelect('Palette', 'jumpPalette', [
        { value: 'rainbow', label: 'Rainbow' },
        { value: 'cool', label: 'Cool' },
        { value: 'warm', label: 'Warm' },
        { value: 'cyber', label: 'Cyber' },
      ], () => this.updateJumperFrame());
      addRange('Width', 'jumpWidth', 1, 8, 1, () => { if (this.ringEl) this.ringEl.style.padding = `${this.state.jumpWidth}px`; });
      addRange('Spin', 'jumpSpeed', 0, 6, 0.2);
      addCheck('Quantum Jump', 'jumpEnabled', () => this.applyMode());
      addCheck('Mirror', 'jumpMirror', () => this.updateJumperFrame());
      addCheck('Repeating Conic', 'jumpDiffract', () => this.updateJumperFrame());
    } else if (mode === 'static') {
      addRange('Roughness', 'staticFreq', 0.05, 0.95, 0.05, () => {
        if (this.turbulenceEl) this.turbulenceEl.setAttribute('baseFrequency', String(this.state.staticFreq));
      });
      addRange('Thickness', 'staticWidth', 2, 8, 1, () => {
        if (this.ringEl) this.ringEl.style.borderWidth = `${this.state.staticWidth}px`;
      });
      addRange('Brightness', 'staticBrightness', 0.6, 2.5, 0.1, () => {
        if (this.ringEl) this.ringEl.style.filter = `url(#pbfx-static-filter) brightness(${this.state.staticBrightness})`;
      });
      addCheck('Monochrome', 'staticMono', () => this.applyMode());
      addCheck('Neon color cycle', 'staticAnimated', () => {
        if (this.ringEl) this.ringEl.classList.toggle('is-animated', this.state.staticAnimated);
      });
    } else if (mode === 'snake') {
      addRange('Bubbles', 'snakeCount', 6, 60, 1, () => this.rebuildSnakeCircles());
      addRange('Speed', 'snakeSpeed', 0.2, 4.5, 0.1);
      addRange('Rail', 'snakeRailWidth', 1, 5, 1, () => {
        if (this.snakePathEl) this.snakePathEl.setAttribute('stroke-width', String(this.state.snakeRailWidth));
        this.syncSvgGeometry();
      });
      addCheck('Auto Grow', 'snakeAutoGrow');
    } else if (mode === 'audio') {
      addSelect('Wave', 'audioShape', [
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
        { value: 'pink', label: 'Pink' },
      ], () => this.applyAudioStroke(this.audioPathEl));
      addRange('Gain', 'audioGain', 0.2, 2.5, 0.1);
      addRange('Stroke', 'audioWidth', 1, 5, 0.5, () => {
        if (this.audioPathEl) this.audioPathEl.setAttribute('stroke-width', String(this.state.audioWidth));
      });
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
