/**
 * Smooth per-slider waveform animator for Errl Phone controls.
 * Ported from Bubble Lab's sliderAnim.ts — single rAF loop, only runs while >= 1 slider is playing.
 * Every apply call is wrapped in window.__errlAutoTick so Undo/Redo history stays clean.
 */

export const ANIM_RATES = [0.25, 0.5, 1, 2];

export const ANIM_WAVES = [
  { id: 'wave', label: 'Wave' },
  { id: 'pulse', label: 'Linear' },
  { id: 'drift', label: 'Drift' },
];

/** Gentle base angular speed in radians/sec at 1x rate (~17.5s per full cycle). */
export const BASE_OMEGA = 0.36;

const SOFT_START_SECONDS = 1.4;
const FOLLOW_RATE = 4.2;

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep01(u) {
  const c = clamp01(u);
  return c * c * (3 - 2 * c);
}

/** Evaluate a normalized [0..1] waveform value at phase (radians). */
export function sampleAnimWave(wave, phase) {
  if (wave === 'pulse') {
    const u = (((phase / (Math.PI * 2)) % 1) + 1) % 1;
    const tri = u < 0.5 ? u * 2 : 2 - u * 2;
    const cornerBlend = 0.22;
    return tri * (1 - cornerBlend) + smoothstep01(tri) * cornerBlend;
  }
  if (wave === 'drift') {
    return clamp01(0.5 + 0.34 * Math.sin(phase) + 0.16 * Math.sin(phase * 1.73 + 1.1));
  }
  return 0.5 + 0.5 * Math.sin(phase);
}

/** Choose an initial phase so pressing Play starts smoothly near the slider's current value. */
export function seedPhaseFromValue(wave, value, min, max) {
  const span = max - min;
  if (span <= 0) return 0;
  const norm = clamp01((value - min) / span);
  if (wave === 'pulse') return norm * Math.PI;
  return Math.asin(Math.max(-1, Math.min(1, norm * 2 - 1)));
}

/** Map a phase directly onto [min..max] as a continuous un-snapped float for silky motion. */
export function valueFromPhase(entry, phase) {
  const norm = sampleAnimWave(entry.wave, phase);
  const raw = entry.min + norm * (entry.max - entry.min);
  const clamped = Math.max(entry.min, Math.min(entry.max, raw));
  return Number(clamped.toFixed(4));
}

/** Advance an active animation entry in place with soft-start ramp and exponential smoothing. */
export function stepSliderAnim(entry, dt) {
  entry.ramp = clamp01(entry.ramp + dt / SOFT_START_SECONDS);
  const speedScale = smoothstep01(entry.ramp);
  entry.phase += dt * BASE_OMEGA * entry.rate * speedScale;

  const target = valueFromPhase(entry, entry.phase);
  const alpha = 1 - Math.exp(-dt * FOLLOW_RATE * (0.35 + 0.65 * speedScale));
  entry.current += (target - entry.current) * alpha;

  const clamped = Math.max(entry.min, Math.min(entry.max, entry.current));
  return Number(clamped.toFixed(4));
}

function isMotionReduced() {
  if (typeof document !== 'undefined' && document.body?.classList.contains('reduced-motion')) {
    return true;
  }
  try {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (_) {
    return false;
  }
}

export function createSliderAnimator() {
  const entries = new Map();
  const listeners = new Set();
  let rafId = 0;
  let lastTime = 0;

  function notify() {
    const activeCount = getActiveCount();
    listeners.forEach((fn) => {
      try { fn(activeCount); } catch (_) {}
    });
  }

  function getActiveCount() {
    let n = 0;
    entries.forEach((e) => { if (e.playing) n += 1; });
    return n;
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function ensureLoop() {
    if (rafId || getActiveCount() === 0) return;
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function tick(now) {
    rafId = 0;
    if (getActiveCount() === 0) return;

    const rawDt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    const dt = isMotionReduced() ? rawDt * 0.15 : rawDt;

    window.__errlAutoTick = true;
    try {
      entries.forEach((entry) => {
        if (!entry.playing) return;
        const val = stepSliderAnim(entry, dt);
        try { entry.onApply(val); } catch (_) {}
      });
    } finally {
      window.__errlAutoTick = false;
    }

    if (getActiveCount() > 0) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function register(key, meta) {
    if (!key || !meta) return;
    const prev = entries.get(key);
    const current = typeof meta.getValue === 'function' ? Number(meta.getValue()) : (prev?.current ?? meta.min ?? 0);
    entries.set(key, {
      playing: prev ? prev.playing : false,
      rate: prev ? prev.rate : 1,
      wave: prev ? prev.wave : 'wave',
      phase: prev ? prev.phase : seedPhaseFromValue('wave', current, meta.min, meta.max),
      ramp: prev ? prev.ramp : 0,
      current,
      min: Number(meta.min),
      max: Number(meta.max),
      step: Number(meta.step) || 0.01,
      label: String(meta.label || key),
      getValue: meta.getValue,
      onApply: meta.onApply,
    });
  }

  function unregister(key) {
    if (!entries.delete(key)) return;
    if (getActiveCount() === 0) stopLoop();
    notify();
  }

  function toggle(key) {
    const entry = entries.get(key);
    if (!entry) return false;
    if (entry.playing) {
      entry.playing = false;
      if (getActiveCount() === 0) stopLoop();
    } else {
      const val = typeof entry.getValue === 'function' ? Number(entry.getValue()) : entry.current;
      entry.current = Number.isFinite(val) ? val : entry.min;
      entry.phase = seedPhaseFromValue(entry.wave, entry.current, entry.min, entry.max);
      entry.ramp = 0;
      entry.playing = true;
      ensureLoop();
    }
    notify();
    return entry.playing;
  }

  function pause(key) {
    const entry = entries.get(key);
    if (!entry || !entry.playing) return;
    entry.playing = false;
    if (getActiveCount() === 0) stopLoop();
    notify();
  }

  function pauseAll() {
    let changed = false;
    entries.forEach((entry) => {
      if (entry.playing) {
        entry.playing = false;
        changed = true;
      }
    });
    stopLoop();
    if (changed) notify();
  }

  function update(key, patch = {}) {
    const entry = entries.get(key);
    if (!entry) return;
    if (patch.rate !== undefined && ANIM_RATES.includes(patch.rate)) {
      entry.rate = patch.rate;
    }
    if (patch.wave && patch.wave !== entry.wave) {
      const val = typeof entry.getValue === 'function' ? Number(entry.getValue()) : entry.current;
      entry.wave = patch.wave;
      entry.current = Number.isFinite(val) ? val : entry.current;
      entry.phase = seedPhaseFromValue(entry.wave, entry.current, entry.min, entry.max);
    }
    notify();
  }

  function getEntry(key) {
    const entry = entries.get(key);
    if (!entry) return null;
    return {
      playing: entry.playing,
      rate: entry.rate,
      wave: entry.wave,
      min: entry.min,
      max: entry.max,
      step: entry.step,
      label: entry.label,
    };
  }

  function countPlaying(keys = []) {
    let n = 0;
    for (const k of keys) {
      if (entries.get(k)?.playing) n += 1;
    }
    return n;
  }

  function subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }

  return {
    register,
    unregister,
    toggle,
    pause,
    pauseAll,
    update,
    getEntry,
    getActiveCount,
    countPlaying,
    subscribe,
  };
}
