/**
 * Bubbles tab (`data-tab="rb"`) progressive-reveal controller for Bubble Lab 2D.
 * Zero `id` attributes on dynamically generated inputs/selects so portal-app.js
 * snapshotUiControls() never serializes transient controls into bundle.ui.
 */
import {
  BACKDROPS,
  BLEND_MODES,
  BUBBLE_FINISHES,
  BUBBLE_FORMS,
  DEFAULT_BUBBLE_LAB_CONFIG,
  FILL_STYLES,
  LAB_INTERACTION_MODES,
  PALETTES,
  PALETTE_IDS,
  QUICK_COMBOS,
  normalizeBubbleLabConfig,
} from './bubble-lab-config.js';
import { createBubbleAvatarPool } from './bubble-avatar-pool.js';
import { createBubbleLabCanvas } from './bubble-lab-canvas.js';
import {
  renderBlendSwatch,
  renderFillSwatch,
  renderFinishSwatch,
  renderFormSwatch,
  renderInteractionSwatch,
} from '../phone/bubble-swatches.js';
import {
  createAnimatableSliderRow,
  createSubTabBar,
  createSummaryAccordion,
} from '../phone/phone-reveal-ui.js';

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

export function initBubbleLabControls({ getBundle, updateBundle, animator }) {
  const canvas = document.getElementById('riseBubbles');
  const subtabHost = document.getElementById('rbLabSubtabHost');
  const classicPane = document.getElementById('rbClassicMotionPane');
  const motionExtra = document.getElementById('rbLabMotionExtra');
  const stylePane = document.getElementById('rbLabStylePane');
  const pickPane = document.getElementById('rbLabPickPane');
  if (!canvas || !subtabHost || !stylePane || !pickPane) return null;

  let config = normalizeBubbleLabConfig(getBundle()?.bubbleLab);
  let activeSubtab = 'motion';
  let editMode = false;
  let selectedBubble = null;
  let avatarExpanded = false;
  let syncing = false;
  let suspended = false;
  let legacyInteractionMode = 'ambient';
  let legacyDensity = 1;
  let tuneAccRef = null;
  let spawnAccRef = null;
  let ptrAccRef = null;
  let motionDisposers = [];
  let styleDisposers = [];
  let pickDisposers = [];

  function disposeList(list) {
    while (list.length) {
      const fn = list.pop();
      if (typeof fn === 'function') fn();
    }
  }

  let popCount = 0;
  let motionOpen = { mode: false, pointer: false, spawn: false };
  let lastMixNotice = null;
  const avatarPool = createBubbleAvatarPool();
  const labCanvas = createBubbleLabCanvas({
    canvas,
    frontCanvas: document.getElementById('riseBubblesFront'),
    avatarPool,
    onSelectBubble: (b) => {
      selectedBubble = b;
      renderPickPane();
    },
    onBubblePop: (detail) => {
      popCount += 1;
      try {
        window.dispatchEvent(new CustomEvent('errl:rb-pop', {
          detail: { clientX: detail?.clientX, clientY: detail?.clientY, popCount },
        }));
      } catch (_) {}
    },
  });

  function clampNum(v, lo, hi, fallback) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(lo, Math.min(hi, n));
  }

  function applyShimPatch(patch) {
    config = normalizeBubbleLabConfig({ ...config, ...patch, enabled: true });
    labCanvas.setConfig(config);
    refreshMotionSliders();
    syncClassicSlidersFromConfig();
  }

  // Compatibility shim so rising-bubbles-controls.js, scrollBridge.ts, legacyBridge.ts,
  // and Playwright checks continue working seamlessly on the unified Bubble Lab 2D engine.
  window.errlRisingBubblesThree = {
    setSpeed: (v) => applyShimPatch({ riseSpeed: clampNum(v, 0, 2.6, config.riseSpeed) }),
    setDensity: (v) => {
      const mult = clampNum(v, 0, 2.5, legacyDensity);
      legacyDensity = mult;
      applyShimPatch({ count: Math.round(clampNum(mult * 26, 8, 86, config.count)) });
    },
    setScale: (v) => applyShimPatch({ scale: clampNum(v, 0.5, 1.85, config.scale) }),
    setAlpha: (v) => applyShimPatch({ opacity: clampNum(v, 0.2, 1.0, config.opacity) }),
    setWobble: (v) => applyShimPatch({ wobble: clampNum(v, 0, 2.0, config.wobble) }),
    setFreq: (v) => applyShimPatch({ wobbleFreq: clampNum(v, 0.1, 2.5, config.wobbleFreq) }),
    setMinSize: (v) => applyShimPatch({ minSize: Math.round(clampNum(v, 8, 48, config.minSize)) }),
    setMaxSize: (v) => applyShimPatch({ maxSize: Math.round(clampNum(v, 16, 72, config.maxSize)) }),
    setSizeHz: (v) => applyShimPatch({ sizePulseHz: clampNum(v, 0, 1.5, config.sizePulseHz) }),
    setJumboPct: (v) => applyShimPatch({ jumboPct: clampNum(v, 0, 0.5, config.jumboPct) }),
    setJumboScale: (v) => applyShimPatch({ jumboScale: clampNum(v, 1.0, 2.4, config.jumboScale) }),
    setAttract: (v) => applyShimPatch({ attract: Boolean(v) }),
    setAttractIntensity: (v) => applyShimPatch({ attractIntensity: clampNum(v, 0, 1.8, config.attractIntensity) }),
    setRipples: (v) => applyShimPatch({ ripples: Boolean(v) }),
    setRippleIntensity: (v) => applyShimPatch({ rippleIntensity: clampNum(v, 0, 1.8, config.rippleIntensity) }),
    setAvoidErrl: (v) => applyShimPatch({ avoidErrl: Boolean(v) }),
    setAvoidErrlStrength: (v) => applyShimPatch({ avoidErrlStrength: clampNum(v, 0.1, 1.5, config.avoidErrlStrength) }),
    setInteractionMode: (m) => {
      const norm = m === 'pop' ? 'pop' : (m === 'classic' ? 'classic' : 'ambient');
      legacyInteractionMode = norm;
      applyShimPatch({ interaction: norm === 'classic' ? 'fling' : 'ambient' });
    },
    setScrollDrift: (progress) => {
      if (typeof labCanvas.setScrollDrift === 'function') labCanvas.setScrollDrift(progress);
    },
    setSuspended: (flag) => {
      suspended = Boolean(flag);
      if (suspended) labCanvas.stop();
      else labCanvas.start();
    },
    isSuspended: () => suspended,
    getControls: () => ({
      interactionMode: legacyInteractionMode,
      speed: config.riseSpeed,
      density: legacyDensity,
      scale: config.scale,
      alpha: config.opacity,
      wobble: config.wobble,
    }),
  };

  function emitBubbleLabChanged() {
    try {
      window.dispatchEvent(new CustomEvent('errl:bubble-lab-changed', { detail: { config: { ...config } } }));
    } catch (_) {}
  }

  function updateSummaryLabel() {
    if (!engineBadge) return;
    const formName = BUBBLE_FORMS.find((f) => f.id === config.form)?.name || 'Spheres';
    const palName = PALETTES[config.palette]?.name || 'Soap Pearl';
    engineBadge.textContent = `${formName} · ${palName}`;
  }

  function persist(patch, { fromAnim = false, rebuild = true } = {}) {
    config = normalizeBubbleLabConfig({
      ...config,
      ...patch,
      enabled: true,
    });
    if (!suspended) labCanvas.setConfig(config);
    if (!fromAnim) {
      updateBundle((b) => {
        b.bubbleLab = { ...config };
      });
    }
    syncClassicSlidersFromConfig();
    updateSummaryLabel();
    emitBubbleLabChanged();
    if (fromAnim || !rebuild) {
      if (tuneAccRef) {
        tuneAccRef.setSummary(
          `Rim ${config.rimThickness.toFixed(2)}x · Blur ${config.blur.toFixed(1)}px · Trail ${config.trail.toFixed(2)}`
        );
      }
      if (spawnAccRef) {
        spawnAccRef.setSummary(
          `${config.minSize}–${config.maxSize}px · Jumbo ${Math.round(config.jumboPct * 100)}%`
        );
      }
      if (ptrAccRef) {
        ptrAccRef.setSummary(
          `Attract ${config.attract ? 'On' : 'Off'} · Ripples ${config.ripples ? 'On' : 'Off'} · Errl ${config.avoidErrl ? `${config.avoidErrlStrength.toFixed(2)}x` : 'Off'}`
        );
      }
      return;
    }
    refreshUi();
  }

  function syncClassicSlidersFromConfig() {
    if (syncing || !config.enabled) return;
    syncing = true;
    try {
      const rbSpeed = document.getElementById('rbSpeed');
      const rbScale = document.getElementById('rbScale');
      const rbAlpha = document.getElementById('rbAlpha');
      const rbWobble = document.getElementById('rbWobble');
      const rbMode = document.getElementById('rbInteractionMode');
      if (rbSpeed && Math.abs(parseFloat(rbSpeed.value) - config.riseSpeed) > 0.02) {
        rbSpeed.value = String(Math.min(2.2, Math.max(0, config.riseSpeed)));
      }
      if (rbScale && Math.abs(parseFloat(rbScale.value) - config.scale) > 0.02) {
        rbScale.value = String(Math.min(1.5, Math.max(0.6, config.scale)));
      }
      if (rbAlpha && Math.abs(parseFloat(rbAlpha.value) - config.opacity) > 0.02) {
        rbAlpha.value = String(Math.min(1, Math.max(0, config.opacity)));
      }
      if (rbWobble && Math.abs(parseFloat(rbWobble.value) - config.wobble) > 0.02) {
        rbWobble.value = String(Math.min(1.4, Math.max(0, config.wobble)));
      }
      if (rbMode) {
        const mapped = config.interaction === 'fling' ? 'classic' : (legacyInteractionMode === 'pop' ? 'pop' : 'ambient');
        if (rbMode.value !== mapped && (config.interaction === 'ambient' || config.interaction === 'fling')) {
          rbMode.value = mapped;
        }
      }
    } finally {
      syncing = false;
    }
  }

  function bindClassicMirror() {
    const bind = (id, key, transform) => {
      const inp = document.getElementById(id);
      if (!inp) return;
      inp.addEventListener('input', () => {
        if (syncing || !config.enabled || window.__errlHistorySkip) return;
        const val = transform ? transform(inp.value) : parseFloat(inp.value);
        if (!Number.isFinite(val)) return;
        syncing = true;
        try {
          config = normalizeBubbleLabConfig({ ...config, [key]: val });
          labCanvas.setConfig(config);
          updateBundle((b) => { b.bubbleLab = { ...config }; });
          refreshMotionSliders();
        } finally {
          syncing = false;
        }
      });
    };
    bind('rbSpeed', 'riseSpeed');
    bind('rbScale', 'scale');
    bind('rbAlpha', 'opacity');
    bind('rbWobble', 'wobble');
    const rbMode = document.getElementById('rbInteractionMode');
    if (rbMode) {
      rbMode.addEventListener('change', () => {
        if (syncing || !config.enabled || window.__errlHistorySkip) return;
        const rawMode = rbMode.value;
        legacyInteractionMode = rawMode === 'pop' ? 'pop' : (rawMode === 'classic' ? 'classic' : 'ambient');
        const nextMode = legacyInteractionMode === 'classic' ? 'fling' : 'ambient';
        syncing = true;
        try {
          config = normalizeBubbleLabConfig({ ...config, interaction: nextMode });
          labCanvas.setConfig(config);
          updateBundle((b) => { b.bubbleLab = { ...config }; });
          renderMotionExtra();
        } finally {
          syncing = false;
        }
      });
    }
  }

  function shuffleCombo() {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const nonHollow = FILL_STYLES.filter((f) => f.id !== 'hollow').map((f) => f.id);
    const mix = [...nonHollow].sort(() => Math.random() - 0.5).slice(0, 2 + Math.floor(Math.random() * 2));
    persist(
      {
        enabled: true,
        form: pick(BUBBLE_FORMS).id,
        fillStyle: mix[0],
        activeFills: mix,
        blendFills: true,
        avatarFrequency: mix.includes('errl-avatar') ? Number((0.18 + Math.random() * 0.35).toFixed(2)) : config.avatarFrequency,
        finish: pick(BUBBLE_FINISHES).id,
        palette: pick(PALETTE_IDS),
        interaction: pick(LAB_INTERACTION_MODES).id,
        blendMode: pick(['source-over', 'screen', 'lighter']),
        riseSpeed: Number((0.45 + Math.random() * 1.15).toFixed(2)),
        count: Math.round(22 + Math.random() * 44),
        scale: Number((0.75 + Math.random() * 0.65).toFixed(2)),
        wobble: Number((0.45 + Math.random() * 1.25).toFixed(2)),
        sheen: Number((0.8 + Math.random() * 0.65).toFixed(2)),
        opacity: Number((0.52 + Math.random() * 0.42).toFixed(2)),
        sizeVariance: Number((0.35 + Math.random() * 1.1).toFixed(2)),
        rimThickness: Number((0.75 + Math.random() * 1.65).toFixed(2)),
        blur: pick([0, 0, 0, 1.5, 3]),
        colorShift: Number((Math.random() * 1.4).toFixed(2)),
        trail: Number((Math.random() * 0.85).toFixed(2)),
      },
      { enable: true }
    );
  }

  // ---- Header Summary + Shuffle + Subtabs ----
  const engineBar = el('div', 'phone-engine-bar');
  const engineBadge = el('span', 'phone-bubbles-bar-label', 'Spheres · Soap Pearl');
  const shuffleBtn = el('button', 'phone-engine-shuffle', 'Shuffle');
  shuffleBtn.type = 'button';
  shuffleBtn.title = 'Randomize bubble style & motion combo';

  shuffleBtn.addEventListener('click', shuffleCombo);
  engineBar.append(engineBadge, shuffleBtn);
  updateSummaryLabel();

  const subtabBar = createSubTabBar({
    tabs: [
      { id: 'motion', label: 'Motion' },
      { id: 'style', label: 'Style' },
      { id: 'pick', label: 'Pick' },
    ],
    activeId: activeSubtab,
    ariaLabel: 'Bubbles controls view',
    onChange: (id) => {
      activeSubtab = id;
      if (id !== 'pick' && editMode) {
        editMode = false;
        labCanvas.setEditMode(false);
      }
      syncSubtabVisibility();
    },
  });

  subtabHost.append(engineBar, subtabBar.el);

  function syncSubtabVisibility() {
    if (classicPane) classicPane.hidden = activeSubtab !== 'motion';
    stylePane.hidden = activeSubtab !== 'style';
    pickPane.hidden = activeSubtab !== 'pick';
    if (motionExtra) motionExtra.hidden = activeSubtab !== 'motion';
  }

  // ---- Motion Extra (unified Bubble Lab 2D controls) ----
  let motionSliders = [];
  function refreshMotionSliders() {
    motionSliders.forEach((s) => s.ctrl.setValue(config[s.key]));
  }
  function renderMotionExtra() {
    if (!motionExtra) return;
    disposeList(motionDisposers);
    motionExtra.innerHTML = '';
    motionSliders = [];
    const palette = PALETTES[config.palette] || PALETTES['soap-pearl'];
    const curMode = LAB_INTERACTION_MODES.find((m) => m.id === config.interaction) || LAB_INTERACTION_MODES[0];

    const modeAcc = createSummaryAccordion({
      title: 'Lab Interaction Mode',
      summary: curMode.name,
      open: motionOpen.mode,
      leadingHtml: renderInteractionSwatch(curMode.id, palette.colors, 26),
      onToggle: (open) => { motionOpen.mode = open; },
    });
    const modeList = el('div', 'phone-swatch-grid phone-swatch-grid--1col');
    LAB_INTERACTION_MODES.forEach((m) => {
      const btn = el('button', `phone-swatch-card${config.interaction === m.id ? ' is-active' : ''}`);
      btn.type = 'button';
      btn.innerHTML = `${renderInteractionSwatch(m.id, palette.colors, 26)}<span class="phone-swatch-meta"><strong>${m.name}</strong><span>${m.description}</span></span>`;
      btn.addEventListener('click', () => {
        motionOpen.mode = false;
        persist({ interaction: m.id }, { enable: true });
      });
      modeList.appendChild(btn);
    });
    modeAcc.bodyEl.appendChild(modeList);

    const card = el('div', 'phone-card phone-lab-card');
    const head = el('div', 'phone-card__head');
    head.appendChild(el('span', 'phone-card__title', 'Lab Motion & Feel'));
    card.appendChild(head);

    const specs = [
      ['riseSpeed', 'Rise Speed', 0, 2.6, 0.05, 'x'],
      ['count', 'Bubble Count', 8, 86, 1, ''],
      ['scale', 'Scale', 0.5, 1.85, 0.05, 'x'],
      ['wobble', 'Wobble', 0, 2.0, 0.05, ''],
      ['sheen', 'Sheen & Glow', 0.25, 1.6, 0.05, ''],
      ['opacity', 'Opacity', 0.2, 1.0, 0.02, ''],
    ];
    specs.forEach(([key, label, min, max, step, unit]) => {
      const ctrl = createAnimatableSliderRow({
        label,
        value: config[key],
        min,
        max,
        step,
        unit,
        animKey: key === 'count' ? '' : `rbLab:${key}`,
        animator: key === 'count' ? null : animator,
        onChange: (val, meta) => persist({ [key]: val }, { fromAnim: meta?.fromAnim, rebuild: false }),
      });
      motionDisposers.push(ctrl.dispose);
      motionSliders.push({ key, ctrl });
      card.appendChild(ctrl.el);
    });

    // Pointer, Ripples & Errl Avoidance accordion
    const ptrAcc = createSummaryAccordion({
      title: 'Pointer, Ripples & Errl',
      summary: `Attract ${config.attract ? 'On' : 'Off'} · Ripples ${config.ripples ? 'On' : 'Off'} · Errl ${config.avoidErrl ? `${config.avoidErrlStrength.toFixed(2)}x` : 'Off'}`,
      open: motionOpen.pointer,
      onToggle: (open) => { motionOpen.pointer = open; },
    });
    ptrAccRef = ptrAcc;
    const attractCbRow = el('label', 'phone-check-row');
    attractCbRow.appendChild(el('span', '', 'Pointer Attract (Ambient)'));
    const attractCb = document.createElement('input');
    attractCb.type = 'checkbox';
    attractCb.checked = config.attract;
    attractCb.addEventListener('change', () => persist({ attract: attractCb.checked }));
    attractCbRow.appendChild(attractCb);

    const attractPowCtrl = createAnimatableSliderRow({
      label: 'Attract Power',
      value: config.attractIntensity,
      min: 0,
      max: 1.8,
      step: 0.05,
      unit: 'x',
      animKey: 'rbLab:attractIntensity',
      animator,
      onChange: (val, meta) => persist({ attractIntensity: val }, { fromAnim: meta?.fromAnim, rebuild: false }),
    });
    motionDisposers.push(attractPowCtrl.dispose);
    motionSliders.push({ key: 'attractIntensity', ctrl: attractPowCtrl });

    const ripCbRow = el('label', 'phone-check-row');
    ripCbRow.appendChild(el('span', '', 'Tap Ripples & Push'));
    const ripCb = document.createElement('input');
    ripCb.type = 'checkbox';
    ripCb.checked = config.ripples;
    ripCb.addEventListener('change', () => persist({ ripples: ripCb.checked }));
    ripCbRow.appendChild(ripCb);

    const ripPowCtrl = createAnimatableSliderRow({
      label: 'Ripple Power',
      value: config.rippleIntensity,
      min: 0,
      max: 1.8,
      step: 0.05,
      unit: 'x',
      animKey: 'rbLab:rippleIntensity',
      animator,
      onChange: (val, meta) => persist({ rippleIntensity: val }, { fromAnim: meta?.fromAnim, rebuild: false }),
    });
    motionDisposers.push(ripPowCtrl.dispose);
    motionSliders.push({ key: 'rippleIntensity', ctrl: ripPowCtrl });

    const avoidCbRow = el('label', 'phone-check-row');
    avoidCbRow.appendChild(el('span', '', 'Avoid Errl'));
    const avoidCb = document.createElement('input');
    avoidCb.type = 'checkbox';
    avoidCb.checked = Boolean(config.avoidErrl);
    avoidCb.addEventListener('change', () => {
      if (!avoidCb.checked && animator) animator.pause('rbLab:avoidErrlStrength');
      persist({ avoidErrl: avoidCb.checked });
    });
    avoidCbRow.appendChild(avoidCb);

    ptrAcc.bodyEl.append(attractCbRow, attractPowCtrl.el, ripCbRow, ripPowCtrl.el, avoidCbRow);
    if (config.avoidErrl) {
      const avoidPowCtrl = createAnimatableSliderRow({
        label: 'Avoid Strength',
        value: config.avoidErrlStrength,
        min: 0.1,
        max: 1.5,
        step: 0.05,
        unit: 'x',
        animKey: 'rbLab:avoidErrlStrength',
        animator,
        onChange: (val, meta) => persist({ avoidErrlStrength: val }, { fromAnim: meta?.fromAnim, rebuild: false }),
      });
      motionDisposers.push(avoidPowCtrl.dispose);
      motionSliders.push({ key: 'avoidErrlStrength', ctrl: avoidPowCtrl });
      ptrAcc.bodyEl.appendChild(avoidPowCtrl.el);
    }

    // Restored: Spawn Shaping & Jumbo Bubbles accordion
    const spawnAcc = createSummaryAccordion({
      title: 'Spawn Shaping & Jumbo',
      summary: `${config.minSize}–${config.maxSize}px · Jumbo ${Math.round(config.jumboPct * 100)}%`,
      open: motionOpen.spawn,
      onToggle: (open) => { motionOpen.spawn = open; },
    });
    spawnAccRef = spawnAcc;
    const spawnSpecs = [
      ['wobbleFreq', 'Wobble Frequency', 0.1, 2.5, 0.05, 'x', 'rbLab:wobbleFreq'],
      ['minSize', 'Min Size', 8, 48, 1, 'px', ''],
      ['maxSize', 'Max Size', 16, 72, 1, 'px', ''],
      ['sizePulseHz', 'Size Pulse', 0, 1.5, 0.05, 'Hz', 'rbLab:sizePulseHz'],
      ['jumboScale', 'Jumbo Scale', 1.0, 2.4, 0.05, 'x', 'rbLab:jumboScale'],
    ];
    spawnSpecs.forEach(([key, label, min, max, step, unit, animKey]) => {
      const ctrl = createAnimatableSliderRow({
        label,
        value: config[key],
        min,
        max,
        step,
        unit,
        animKey,
        animator: animKey ? animator : null,
        onChange: (val, meta) => persist({ [key]: val }, { fromAnim: meta?.fromAnim, rebuild: false }),
      });
      motionDisposers.push(ctrl.dispose);
      motionSliders.push({ key, ctrl });
      spawnAcc.bodyEl.appendChild(ctrl.el);
    });
    const jumboPctCtrl = createAnimatableSliderRow({
      label: 'Jumbo Chance',
      value: Math.round(config.jumboPct * 100),
      min: 0,
      max: 50,
      step: 2,
      unit: '%',
      animKey: 'rbLab:jumboPct',
      animator,
      onChange: (pct, meta) => persist({ jumboPct: pct / 100 }, { fromAnim: meta?.fromAnim, rebuild: false }),
    });
    motionDisposers.push(jumboPctCtrl.dispose);
    spawnAcc.bodyEl.appendChild(jumboPctCtrl.el);

    motionExtra.append(modeAcc.el, card, ptrAcc.el, spawnAcc.el);
  }

  // ---- Style Pane (5 Single-Open Summary Accordions) ----
  const styleOpen = {
    palette: true,
    fill: false,
    form: false,
    finish: false,
    tuning: false,
  };

  function createSectionMixBar({ mixing, singleHint = 'Pick one', mixHint = 'Pick multiple to mix', onToggleMix, onShuffle }) {
    const bar = el('div', 'phone-section-mixbar');
    bar.appendChild(el('span', 'phone-section-mixbar__hint', mixing ? mixHint : singleHint));
    const btns = el('div', 'phone-section-mixbar__btns');
    const mixBtn = el('button', `phone-lab-chip${mixing ? ' is-active' : ''}`, mixing ? 'Mix: On' : 'Mix');
    mixBtn.type = 'button';
    mixBtn.setAttribute('aria-pressed', mixing ? 'true' : 'false');
    mixBtn.addEventListener('click', onToggleMix);
    const shufBtn = el('button', 'phone-lab-chip', 'Shuffle');
    shufBtn.type = 'button';
    shufBtn.title = mixing ? 'Pick a random mix for this section' : 'Pick a random option for this section';
    shufBtn.addEventListener('click', onShuffle);
    btns.append(mixBtn, shufBtn);
    bar.appendChild(btns);
    return bar;
  }

  function pickRandomSubset(ids, min = 2, max = 3) {
    const shuffled = [...ids].sort(() => Math.random() - 0.5);
    const count = Math.min(ids.length, min + Math.floor(Math.random() * (max - min + 1)));
    return shuffled.slice(0, count);
  }

  function renderStylePane() {
    disposeList(styleDisposers);
    stylePane.innerHTML = '';
    tuneAccRef = null;
    const palette = PALETTES[config.palette] || PALETTES['soap-pearl'];
    const curForm = BUBBLE_FORMS.find((f) => f.id === config.form) || BUBBLE_FORMS[0];
    const curFill = FILL_STYLES.find((f) => f.id === config.fillStyle) || FILL_STYLES[0];
    const curFinish = BUBBLE_FINISHES.find((f) => f.id === config.finish) || BUBBLE_FINISHES[0];
    const curBlend = BLEND_MODES.find((b) => b.id === config.blendMode) || BLEND_MODES[0];

    const recordOpen = (id) => (isOpen) => {
      Object.keys(styleOpen).forEach((k) => { styleOpen[k] = k === id ? isOpen : false; });
    };

    // 1. Palettes, Backdrops & Curated Mixes
    const palSummary = config.mixPalettes && config.activePalettes.length > 1
      ? `${config.activePalettes.length} mixed palettes`
      : palette.name;
    const palDotColors = config.mixPalettes && config.activePalettes.length > 1
      ? config.activePalettes.map((pid) => (PALETTES[pid] || palette).colors[0])
      : palette.colors;
    const palAcc = createSummaryAccordion({
      title: 'Palettes & Mixes',
      summary: `${palSummary} · ${BACKDROPS.find((b) => b.id === config.backdrop)?.name || 'Portal Default'}`,
      open: styleOpen.palette,
      leadingHtml: `<span class="phone-palette-dot" style="background:linear-gradient(135deg,${palDotColors.join(',')})"></span>`,
      groupName: 'rb-style',
      onToggle: recordOpen('palette'),
    });

    palAcc.bodyEl.appendChild(createSectionMixBar({
      mixing: config.mixPalettes,
      onToggleMix: () => persist({ mixPalettes: !config.mixPalettes }),
      onShuffle: () => {
        if (config.mixPalettes) {
          const chosen = pickRandomSubset(PALETTE_IDS, 2, 3);
          persist({ mixPalettes: true, activePalettes: chosen, palette: chosen[0] });
        } else {
          const p = PALETTE_IDS[Math.floor(Math.random() * PALETTE_IDS.length)];
          persist({ activePalettes: [p], palette: p });
        }
      },
    }));

    const palGrid = el('div', 'phone-palette-grid');
    PALETTE_IDS.forEach((pid) => {
      const p = PALETTES[pid];
      const isAct = config.mixPalettes ? config.activePalettes.includes(pid) : config.palette === pid;
      const btn = el('button', `phone-palette-card${isAct ? ' is-active' : ''}`);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
      btn.innerHTML = `<span class="phone-palette-card__bar" style="background:linear-gradient(90deg,${p.colors.join(',')})"></span><span class="phone-palette-card__name">${p.name}</span>`;
      btn.addEventListener('click', () => {
        if (config.mixPalettes) {
          const exists = config.activePalettes.includes(pid);
          let next = exists ? config.activePalettes.filter((id) => id !== pid) : [...config.activePalettes, pid];
          if (next.length === 0) next = [pid];
          persist({ activePalettes: next, palette: next[0] });
        } else {
          persist({ activePalettes: [pid], palette: pid });
        }
      });
      palGrid.appendChild(btn);
    });
    palAcc.bodyEl.appendChild(palGrid);

    const bgHead = el('div', 'phone-section-mixbar');
    bgHead.appendChild(el('span', 'phone-lab-subhead', 'Backdrop Void'));
    const bgShuf = el('button', 'phone-lab-chip', 'Shuffle');
    bgShuf.type = 'button';
    bgShuf.addEventListener('click', () => {
      const b = BACKDROPS[Math.floor(Math.random() * BACKDROPS.length)];
      persist({ backdrop: b.id });
    });
    bgHead.appendChild(bgShuf);
    const bgRow = el('div', 'phone-chip-row');
    BACKDROPS.forEach((bg) => {
      const b = el('button', `phone-lab-chip${config.backdrop === bg.id ? ' is-active' : ''}`, bg.name);
      b.type = 'button';
      b.addEventListener('click', () => persist({ backdrop: bg.id }, { enable: true }));
      bgRow.appendChild(b);
    });
    palAcc.bodyEl.append(bgHead, bgRow);

    const mixLabel = el('div', 'phone-lab-subhead', 'Curated Mixes');
    const mixNotice = el('div', 'phone-mix-notice');
    const renderMixNotice = () => {
      if (!lastMixNotice) {
        mixNotice.hidden = true;
        mixNotice.innerHTML = '';
        return;
      }
      mixNotice.hidden = false;
      mixNotice.innerHTML = '';
      mixNotice.appendChild(el('span', '', lastMixNotice.text));
      if (lastMixNotice.prevBackdrop) {
        const keepBtn = el('button', 'mini-reset', 'Keep prev backdrop');
        keepBtn.type = 'button';
        keepBtn.addEventListener('click', () => {
          const prevBg = lastMixNotice.prevBackdrop;
          lastMixNotice = null;
          persist({ backdrop: prevBg });
        });
        mixNotice.appendChild(keepBtn);
      }
      const dismissBtn = el('button', 'mini-reset', '×');
      dismissBtn.type = 'button';
      dismissBtn.setAttribute('aria-label', 'Dismiss notice');
      dismissBtn.addEventListener('click', () => {
        lastMixNotice = null;
        renderMixNotice();
      });
      mixNotice.appendChild(dismissBtn);
    };
    renderMixNotice();

    const mixList = el('div', 'phone-mix-list');
    QUICK_COMBOS.forEach((combo) => {
      const b = el('button', 'phone-mix-btn');
      b.type = 'button';
      const tags = [];
      if (combo.config.backdrop && combo.config.backdrop !== 'portal-default') {
        const bgName = BACKDROPS.find((bg) => bg.id === combo.config.backdrop)?.name || combo.config.backdrop;
        tags.push(`Backdrop: ${bgName}`);
      }
      if (combo.config.interaction && combo.config.interaction !== 'ambient') {
        tags.push(`Mode: ${combo.config.interaction}`);
      }
      const tagHtml = tags.length
        ? `<span class="phone-mix-btn__tags">${tags.map((t) => `<span class="phone-mix-tag">Also sets ${t}</span>`).join('')}</span>`
        : '';
      b.innerHTML = `<strong>${combo.name}</strong><span>${combo.summary}</span>${tagHtml}`;
      b.addEventListener('click', () => {
        const prevBackdrop = config.backdrop;
        const prevMode = config.interaction;
        const changes = [];
        const changedBackdrop = Boolean(combo.config.backdrop && combo.config.backdrop !== prevBackdrop);
        if (changedBackdrop) {
          const nextName = BACKDROPS.find((bg) => bg.id === combo.config.backdrop)?.name || combo.config.backdrop;
          changes.push(`Backdrop → ${nextName}`);
        }
        if (combo.config.interaction && combo.config.interaction !== prevMode) {
          changes.push(`Mode → ${combo.config.interaction}`);
        }
        lastMixNotice = {
          text: changes.length
            ? `Applied ${combo.name} (${changes.join(' · ')}).`
            : `Applied ${combo.name}.`,
          prevBackdrop: changedBackdrop ? prevBackdrop : null,
        };
        persist({ ...combo.config }, { enable: true });
      });
      mixList.appendChild(b);
    });
    palAcc.bodyEl.append(mixLabel, mixList, mixNotice);

    // 2. Interior Fill (with unified Mix + Shuffle + real Errl SVG avatar controls)
    const fillSummary = config.blendFills && config.activeFills.length > 1
      ? `${config.activeFills.length} blended fills`
      : curFill.name;
    const fillAcc = createSummaryAccordion({
      title: 'Interior Fill',
      summary: fillSummary,
      open: styleOpen.fill,
      leadingHtml: renderFillSwatch(config.fillStyle, palette.colors, 26),
      groupName: 'rb-style',
      onToggle: recordOpen('fill'),
    });

    fillAcc.bodyEl.appendChild(createSectionMixBar({
      mixing: config.blendFills,
      mixHint: 'Pick multiple to layer',
      onToggleMix: () => persist({ blendFills: !config.blendFills }),
      onShuffle: () => {
        const pool = FILL_STYLES.filter((f) => f.id !== 'hollow').map((f) => f.id);
        if (config.blendFills) {
          const chosen = pickRandomSubset(pool, 2, 3);
          persist({ blendFills: true, activeFills: chosen, fillStyle: chosen[0] });
        } else {
          const f = FILL_STYLES[Math.floor(Math.random() * FILL_STYLES.length)].id;
          persist({ activeFills: [f], fillStyle: f });
        }
      },
    }));

    const fillGrid = el('div', 'phone-swatch-grid');
    FILL_STYLES.forEach((f) => {
      const isAct = config.blendFills ? config.activeFills.includes(f.id) : config.fillStyle === f.id;
      const btn = el('button', `phone-swatch-card${isAct ? ' is-active' : ''}`);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
      btn.innerHTML = `${renderFillSwatch(f.id, palette.colors, 24)}<span class="phone-swatch-meta"><strong>${f.name}</strong><span>${f.description}</span></span>`;
      btn.addEventListener('click', () => {
        if (config.blendFills) {
          const exists = config.activeFills.includes(f.id);
          let next = exists ? config.activeFills.filter((id) => id !== f.id) : [...config.activeFills, f.id];
          if (next.length === 0) next = [f.id];
          persist({ activeFills: next, fillStyle: next[0] }, { enable: true });
        } else {
          persist({ activeFills: [f.id], fillStyle: f.id }, { enable: true });
        }
      });
      fillGrid.appendChild(btn);
    });
    fillAcc.bodyEl.appendChild(fillGrid);

    // Just-in-time Errl Avatar reveal
    const showAvatarPanel =
      avatarExpanded || config.activeFills.includes('errl-avatar') || config.avatarFrequency > 0.01;
    if (!showAvatarPanel) {
      const addAvBtn = el('button', 'phone-avatar-reveal-btn', '+ Add Errl face avatars inside bubbles');
      addAvBtn.type = 'button';
      addAvBtn.addEventListener('click', () => {
        avatarExpanded = true;
        persist({ avatarFrequency: 0.28 }, { enable: true });
      });
      fillAcc.bodyEl.appendChild(addAvBtn);
    } else {
      const avBox = el('div', 'phone-avatar-box');
      const freqRow = createAnimatableSliderRow({
        label: 'Errl Avatar Chance',
        value: Math.round(config.avatarFrequency * 100),
        min: 0,
        max: 100,
        step: 2,
        unit: '%',
        animKey: 'rbLab:avatarFreq',
        animator,
        onChange: (pct, meta) => persist({ avatarFrequency: pct / 100 }, { fromAnim: meta?.fromAnim, rebuild: false }),
      });
      styleDisposers.push(freqRow.dispose);
      avBox.appendChild(freqRow.el);

      const srcRow = el('div', 'phone-chip-row');
      [['user', 'My Face'], ['canonical', 'Default Face']].forEach(([val, lbl]) => {
        const b = el('button', `phone-lab-chip${config.avatarSource === val ? ' is-active' : ''}`, lbl);
        b.type = 'button';
        b.addEventListener('click', () => persist({ avatarSource: val }, { enable: true }));
        srcRow.appendChild(b);
      });
      avBox.appendChild(srcRow);

      const commLabel = el('label', 'phone-check-row phone-avatar-comm');
      const commText = el('span', '', 'Include Community Avatars');
      const commCb = document.createElement('input');
      commCb.type = 'checkbox';
      commCb.checked = config.includeCommunityAvatars;
      commCb.addEventListener('change', () => {
        persist({ includeCommunityAvatars: commCb.checked }, { enable: true });
      });
      commLabel.append(commText, commCb);
      avBox.appendChild(commLabel);

      const commStatus = avatarPool.getCommunityStatus();
      const commCount = avatarPool.getCommunityCount();
      if (config.includeCommunityAvatars) {
        const note = el('div', 'phone-avatar-status');
        if (commStatus === 'loading') note.textContent = 'Loading community avatars from Forum…';
        else if (commStatus === 'ready') note.textContent = `${commCount} community avatar${commCount === 1 ? '' : 's'} mixed in.`;
        else note.textContent = 'Using your Errl (live community avatars load on errl.wtf).';
        avBox.appendChild(note);
      }

      fillAcc.bodyEl.appendChild(avBox);
    }

    // 3. Bubble Shape (with Mix + Shuffle)
    const formSummary = config.mixForms && config.activeForms.length > 1
      ? `${config.activeForms.length} mixed shapes`
      : curForm.name;
    const formAcc = createSummaryAccordion({
      title: 'Bubble Shape',
      summary: formSummary,
      open: styleOpen.form,
      leadingHtml: renderFormSwatch(config.form, palette.colors, 26),
      groupName: 'rb-style',
      onToggle: recordOpen('form'),
    });
    formAcc.bodyEl.appendChild(createSectionMixBar({
      mixing: config.mixForms,
      onToggleMix: () => persist({ mixForms: !config.mixForms }),
      onShuffle: () => {
        const allIds = BUBBLE_FORMS.map((f) => f.id);
        if (config.mixForms) {
          const chosen = pickRandomSubset(allIds, 2, 3);
          persist({ mixForms: true, activeForms: chosen, form: chosen[0] });
        } else {
          const f = allIds[Math.floor(Math.random() * allIds.length)];
          persist({ activeForms: [f], form: f });
        }
      },
    }));
    const formGrid = el('div', 'phone-swatch-grid');
    BUBBLE_FORMS.forEach((f) => {
      const isAct = config.mixForms ? config.activeForms.includes(f.id) : config.form === f.id;
      const btn = el('button', `phone-swatch-card${isAct ? ' is-active' : ''}`);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
      btn.innerHTML = `${renderFormSwatch(f.id, palette.colors, 24)}<span class="phone-swatch-meta"><strong>${f.name}</strong><span>${f.description}</span></span>`;
      btn.addEventListener('click', () => {
        if (config.mixForms) {
          const exists = config.activeForms.includes(f.id);
          let next = exists ? config.activeForms.filter((id) => id !== f.id) : [...config.activeForms, f.id];
          if (next.length === 0) next = [f.id];
          persist({ activeForms: next, form: next[0] });
        } else {
          persist({ activeForms: [f.id], form: f.id });
        }
      });
      formGrid.appendChild(btn);
    });
    formAcc.bodyEl.appendChild(formGrid);

    // 4. Optical Finish & Layer Blend (with Mix + Shuffle)
    const finSummary = config.mixFinishes && config.activeFinishes.length > 1
      ? `${config.activeFinishes.length} mixed finishes`
      : curFinish.name;
    const finishAcc = createSummaryAccordion({
      title: 'Finish & Layer Blend',
      summary: `${finSummary} · ${curBlend.name}`,
      open: styleOpen.finish,
      leadingHtml: renderFinishSwatch(config.finish, palette.colors, 24),
      groupName: 'rb-style',
      onToggle: recordOpen('finish'),
    });
    finishAcc.bodyEl.appendChild(createSectionMixBar({
      mixing: config.mixFinishes,
      onToggleMix: () => persist({ mixFinishes: !config.mixFinishes }),
      onShuffle: () => {
        const allIds = BUBBLE_FINISHES.map((f) => f.id);
        if (config.mixFinishes) {
          const chosen = pickRandomSubset(allIds, 2, 3);
          persist({ mixFinishes: true, activeFinishes: chosen, finish: chosen[0] });
        } else {
          const f = allIds[Math.floor(Math.random() * allIds.length)];
          persist({ activeFinishes: [f], finish: f });
        }
      },
    }));
    const finGrid = el('div', 'phone-swatch-grid');
    BUBBLE_FINISHES.forEach((fin) => {
      const isAct = config.mixFinishes ? config.activeFinishes.includes(fin.id) : config.finish === fin.id;
      const btn = el('button', `phone-swatch-card${isAct ? ' is-active' : ''}`);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
      btn.innerHTML = `${renderFinishSwatch(fin.id, palette.colors, 22)}<span class="phone-swatch-meta"><strong>${fin.name}</strong><span>${fin.description}</span></span>`;
      btn.addEventListener('click', () => {
        if (config.mixFinishes) {
          const exists = config.activeFinishes.includes(fin.id);
          let next = exists ? config.activeFinishes.filter((id) => id !== fin.id) : [...config.activeFinishes, fin.id];
          if (next.length === 0) next = [fin.id];
          persist({ activeFinishes: next, finish: next[0] });
        } else {
          persist({ activeFinishes: [fin.id], finish: fin.id });
        }
      });
      finGrid.appendChild(btn);
    });
    const blendHead = el('div', 'phone-section-mixbar');
    blendHead.appendChild(el('span', 'phone-lab-subhead', 'Layer Blending'));
    const blendShuf = el('button', 'phone-lab-chip', 'Shuffle');
    blendShuf.type = 'button';
    blendShuf.addEventListener('click', () => {
      const bm = BLEND_MODES[Math.floor(Math.random() * BLEND_MODES.length)];
      persist({ blendMode: bm.id });
    });
    blendHead.appendChild(blendShuf);
    const blendGrid = el('div', 'phone-swatch-grid');
    BLEND_MODES.forEach((bm) => {
      const btn = el('button', `phone-swatch-card${config.blendMode === bm.id ? ' is-active' : ''}`);
      btn.type = 'button';
      btn.innerHTML = `${renderBlendSwatch(bm.id, palette.colors, 22)}<span class="phone-swatch-meta"><strong>${bm.name}</strong></span>`;
      btn.addEventListener('click', () => persist({ blendMode: bm.id }, { enable: true }));
      blendGrid.appendChild(btn);
    });
    finishAcc.bodyEl.append(finGrid, blendHead, blendGrid);

    // 5. Fine Tuning (with Shuffle Tuning)
    const tuneAcc = createSummaryAccordion({
      title: 'Fine Tuning',
      summary: `Rim ${config.rimThickness.toFixed(2)}x · Blur ${config.blur.toFixed(1)}px · Trail ${config.trail.toFixed(2)}`,
      open: styleOpen.tuning,
      groupName: 'rb-style',
      onToggle: recordOpen('tuning'),
    });
    tuneAccRef = tuneAcc;
    const tuneBar = el('div', 'phone-section-mixbar');
    tuneBar.appendChild(el('span', 'phone-section-mixbar__hint', 'Press play to animate'));
    const tuneShuf = el('button', 'phone-lab-chip', 'Shuffle');
    tuneShuf.type = 'button';
    tuneShuf.addEventListener('click', () => {
      persist({
        sizeVariance: Number((0.2 + Math.random() * 1.25).toFixed(2)),
        rimThickness: Number((0.7 + Math.random() * 1.8).toFixed(2)),
        blur: [0, 0, 0.5, 1.5, 3][Math.floor(Math.random() * 5)],
        colorShift: Number((Math.random() * 1.6).toFixed(2)),
        trail: Number((Math.random() * 0.85).toFixed(2)),
      });
    });
    tuneBar.appendChild(tuneShuf);
    tuneAcc.bodyEl.appendChild(tuneBar);
    const tuneSpecs = [
      ['sizeVariance', 'Size Mix', 0, 1.5, 0.05, ''],
      ['rimThickness', 'Rim Thickness', 0.5, 3.0, 0.05, 'x'],
      ['blur', 'Bokeh Blur', 0, 10, 0.5, 'px'],
      ['colorShift', 'Iridescence Shift', 0, 2.2, 0.05, ''],
      ['trail', 'Vapor Trail', 0, 1.0, 0.05, ''],
    ];
    tuneSpecs.forEach(([key, label, min, max, step, unit]) => {
      const row = createAnimatableSliderRow({
        label,
        value: config[key],
        min,
        max,
        step,
        unit,
        animKey: `rbLab:${key}`,
        animator,
        onChange: (val, meta) => persist({ [key]: val }, { fromAnim: meta?.fromAnim, rebuild: false }),
      });
      styleDisposers.push(row.dispose);
      tuneAcc.bodyEl.appendChild(row.el);
    });

    stylePane.append(palAcc.el, fillAcc.el, formAcc.el, finishAcc.el, tuneAcc.el);
  }

  // ---- Pick Pane (Single-Bubble Editor) ----
  function renderPickPane() {
    disposeList(pickDisposers);
    pickPane.innerHTML = '';
    const tools = el('div', 'phone-pick-tools');
    const toggleBtn = el('button', `phone-lab-chip${editMode ? ' is-active' : ''}`, editMode ? 'Tap any bubble on screen' : 'Turn on pick mode');
    toggleBtn.type = 'button';
    toggleBtn.addEventListener('click', () => {
      if (!config.enabled) persist({ enabled: true });
      editMode = !editMode;
      labCanvas.setEditMode(editMode);
      renderPickPane();
    });
    const randBtn = el('button', 'phone-lab-chip', 'Pick one');
    randBtn.type = 'button';
    randBtn.addEventListener('click', () => {
      if (!config.enabled) persist({ enabled: true });
      selectedBubble = labCanvas.selectRandomBubble();
      renderPickPane();
    });
    tools.append(toggleBtn, randBtn);
    pickPane.appendChild(tools);

    if (!selectedBubble) {
      const empty = el('p', 'phone-pick-empty', 'Turn on pick mode and tap any Bubble Lab bubble — or press Pick one — to pin, recolor, reshape, clone, or resize it.');
      pickPane.appendChild(empty);
      return;
    }

    const card = el('div', 'phone-card phone-lab-card');
    const head = el('div', 'phone-card__head');
    head.appendChild(el('span', 'phone-card__title', `Bubble #${selectedBubble.id}`));
    const actions = el('div', 'phone-pick-actions');

    const pinBtn = el('button', `phone-lab-chip${selectedBubble.pinned ? ' is-active' : ''}`, selectedBubble.pinned ? 'Pinned' : 'Pin');
    pinBtn.type = 'button';
    pinBtn.addEventListener('click', () => {
      selectedBubble = { ...selectedBubble, pinned: !selectedBubble.pinned };
      labCanvas.updateBubble(selectedBubble.id, { pinned: selectedBubble.pinned });
      renderPickPane();
    });
    const cloneBtn = el('button', 'phone-lab-chip', 'Clone');
    cloneBtn.type = 'button';
    cloneBtn.addEventListener('click', () => { labCanvas.cloneBubble(selectedBubble.id); });
    const delBtn = el('button', 'phone-lab-chip phone-lab-chip--danger', 'Delete');
    delBtn.type = 'button';
    delBtn.addEventListener('click', () => { labCanvas.deleteBubble(selectedBubble.id); });
    actions.append(pinBtn, cloneBtn, delBtn);
    head.appendChild(actions);
    card.appendChild(head);

    const pickSpecs = [
      ['size', 'Size', 0.4, 2.6, 0.05, 'x'],
      ['hueShift', 'Hue Shift', -180, 180, 5, '°'],
      ['opacity', 'Opacity', 0.15, 1.0, 0.05, ''],
      ['speed', 'Speed', 0, 2.5, 0.05, 'x'],
    ];
    pickSpecs.forEach(([key, label, min, max, step, unit]) => {
      const row = createAnimatableSliderRow({
        label,
        value: selectedBubble[key],
        min,
        max,
        step,
        unit,
        animKey: `rbLabPick:${key}`,
        animator,
        onChange: (val) => {
          if (!selectedBubble) return;
          selectedBubble = { ...selectedBubble, [key]: val };
          labCanvas.updateBubble(selectedBubble.id, { [key]: val });
        },
      });
      pickDisposers.push(row.dispose);
      card.appendChild(row.el);
    });

    const selects = el('div', 'phone-pick-selects');
    const makeSel = (labelText, items, curVal, onPick) => {
      const wrap = el('label', 'phone-pick-sel-wrap');
      wrap.appendChild(el('span', '', labelText));
      const sel = document.createElement('select');
      const optDef = document.createElement('option');
      optDef.value = 'inherit';
      optDef.textContent = 'Global';
      sel.appendChild(optDef);
      items.forEach((it) => {
        const o = document.createElement('option');
        o.value = it.id;
        o.textContent = it.name;
        sel.appendChild(o);
      });
      sel.value = curVal;
      sel.addEventListener('change', () => onPick(sel.value));
      wrap.appendChild(sel);
      return wrap;
    };
    selects.append(
      makeSel('Shape', BUBBLE_FORMS, selectedBubble.form, (v) => {
        selectedBubble = { ...selectedBubble, form: v };
        labCanvas.updateBubble(selectedBubble.id, { form: v });
      }),
      makeSel('Fill', FILL_STYLES, selectedBubble.fillStyle, (v) => {
        selectedBubble = { ...selectedBubble, fillStyle: v };
        labCanvas.updateBubble(selectedBubble.id, { fillStyle: v });
      })
    );
    card.appendChild(selects);
    pickPane.appendChild(card);
  }

  function refreshUi() {
    syncSubtabVisibility();
    renderMotionExtra();
    renderStylePane();
    renderPickPane();
  }

  // Errl single-click Boop ripple (non-interfering with long-press phone unlock)
  function triggerBoop() {
    if (!config.enabled) return;
    const errlEl = document.getElementById('errlCenter') || document.getElementById('errl');
    const r = errlEl ? errlEl.getBoundingClientRect() : null;
    const cx = r ? r.left + r.width * 0.5 : window.innerWidth * 0.5;
    const cy = r ? r.top + r.height * 0.5 : window.innerHeight * 0.48;
    labCanvas.triggerRipple(cx, cy);
  }

  const errlCenter = document.getElementById('errlCenter');
  if (errlCenter) {
    let downX = 0; let downY = 0; let downAt = 0;
    errlCenter.addEventListener('pointerdown', (e) => {
      downX = e.clientX; downY = e.clientY; downAt = Date.now();
    }, { passive: true });
    errlCenter.addEventListener('pointerup', (e) => {
      if (!config.enabled) return;
      if (Date.now() - downAt < 320 && Math.hypot(e.clientX - downX, e.clientY - downY) < 10) {
        triggerBoop();
      }
    }, { passive: true });
  }

  avatarPool.subscribe(() => {
    if (activeSubtab === 'style') renderStylePane();
  });

  bindClassicMirror();
  refreshUi();
  labCanvas.setConfig(config);
  if (!suspended) labCanvas.start();

  const applyBundle = (raw) => {
    config = normalizeBubbleLabConfig(raw || DEFAULT_BUBBLE_LAB_CONFIG);
    labCanvas.setConfig(config);
    if (!suspended) labCanvas.start();
    updateSummaryLabel();
    refreshUi();
    emitBubbleLabChanged();
  };

  window.__errlApplyBubbleLabBundle = applyBundle;
  window.errlBubbleLab = {
    getConfig: () => ({ ...config }),
    setConfig: (patch) => persist(patch),
    setDprCap: (cap) => labCanvas.setDprCap(cap),
    setEnabled: (on) => {
      suspended = !on;
      if (suspended) labCanvas.stop();
      else labCanvas.start();
    },
    resetToDefault: () => {
      avatarExpanded = false;
      editMode = false;
      selectedBubble = null;
      labCanvas.setEditMode(false);
      labCanvas.clearSelection();
      applyBundle(DEFAULT_BUBBLE_LAB_CONFIG);
      updateBundle((b) => { b.bubbleLab = { ...DEFAULT_BUBBLE_LAB_CONFIG }; });
    },
    triggerBoop,
  };

  return window.errlBubbleLab;
}
