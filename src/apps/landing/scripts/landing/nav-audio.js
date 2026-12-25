/**
 * Lightweight WebAudio engine for nav bubble hover pings and Rising Bubbles pops.
 * Extracted from portal-app.js — see docs/PORTAL_MAP.md.
 */
export function createNavAudioEngine({
  enabled = false,
  master = 0.4,
  bass = 0.2,
} = {}) {
  const Ctor = window.AudioContext || window.webkitAudioContext;
  let ctx = null;
  let masterGain = null;
  let bassFilter = null;
  let isEnabled = !!enabled;
  let masterLevel = Number.isFinite(master) ? master : 0.4;
  let bassLevel = Number.isFinite(bass) ? bass : 0.2;

  function ensure() {
    if (!isEnabled || !Ctor) return null;
    if (!ctx) {
      try {
        ctx = new Ctor();
        masterGain = ctx.createGain();
        masterGain.gain.value = masterLevel;
        bassFilter = ctx.createBiquadFilter();
        bassFilter.type = 'lowshelf';
        bassFilter.frequency.value = 160;
        bassFilter.gain.value = (bassLevel * 24) - 12;
        bassFilter.connect(masterGain);
        masterGain.connect(ctx.destination);
      } catch (e) {
        console.warn('AudioContext unavailable', e);
        isEnabled = false;
        return null;
      }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return { ctx, destination: bassFilter || masterGain || ctx.destination };
  }

  return {
    playHover(index) {
      const chain = ensure();
      if (!chain) return;
      const { ctx: audioCtx, destination } = chain;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const now = audioCtx.currentTime;
      osc.type = 'sine';
      osc.frequency.value = 320 + index * 28;
      osc.connect(gain);
      gain.connect(destination);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.05, masterLevel * 0.25), now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc.start(now);
      osc.stop(now + 0.5);
    },
    playPop(intensity) {
      const chain = ensure();
      if (!chain) return;
      const { ctx: audioCtx, destination } = chain;
      const now = audioCtx.currentTime;
      const gain = audioCtx.createGain();
      const oscA = audioCtx.createOscillator();
      const oscB = audioCtx.createOscillator();
      const level = Math.max(0.03, Math.min(0.2, (masterLevel * 0.18) + (Number(intensity) || 0) * 0.02));
      oscA.type = 'triangle';
      oscB.type = 'sine';
      oscA.frequency.value = 530;
      oscB.frequency.value = 780;
      oscA.connect(gain);
      oscB.connect(gain);
      gain.connect(destination);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(level, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      oscA.start(now);
      oscB.start(now + 0.004);
      oscA.stop(now + 0.17);
      oscB.stop(now + 0.17);
    },
    setEnabled(on) {
      isEnabled = !!on;
      if (!isEnabled && ctx && ctx.state !== 'closed') {
        ctx.suspend().catch(() => {});
      } else if (isEnabled && ctx) {
        ctx.resume().catch(() => {});
      }
    },
    setMaster(value) {
      masterLevel = value;
      if (masterGain) masterGain.gain.value = value;
    },
    setBass(value) {
      bassLevel = value;
      if (bassFilter) bassFilter.gain.value = (value * 24) - 12;
    },
  };
}
