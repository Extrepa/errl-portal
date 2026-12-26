/**
 * Classic SVG goo controls (Errl tab) and slow nav gradient play/pause controller.
 * Extracted from portal-app.js — see docs/PORTAL_MAP.md.
 */
import { getBundle } from '../phone/state-bundle.js';

const $ = (id) => document.getElementById(id);

export function initClassicGoo({
  applyUiSnapshot,
  isReducedMotionUi,
  settingsReady,
  syncDesignNavFromStorage,
  writeShowDesignNav,
  updateBundle,
  on,
  clamp,
}) {
  // Classic SVG goo controls (Errl tab)
  (function classicGooControls(){
    const enabled = $("classicGooEnabled");
    const strength = $("classicGooStrength");
    const wobble = $("classicGooWobble");
    const speed = $("classicGooSpeed");
    const strengthAuto = $("classicGooStrengthAuto");
    const wobbleAuto = $("classicGooWobbleAuto");
    const speedAuto = $("classicGooSpeedAuto");
    const autoSpeed = $("classicGooAutoSpeed");
    const mouseReactive = $("classicGooMouseReact");
    const errlImg = $("errlCenter");
    const aura = $("errlAuraMask");
    const nodes = {
      noise: document.getElementById('classicGooNoise'),
      blur: document.getElementById('classicGooVisc'),
      disp: document.getElementById('classicGooDisp'),
      drip: document.getElementById('classicGooDrip')
    };
    const autoDescriptors = [
      { key: 'strength', slider: strength, toggle: strengthAuto },
      { key: 'wobble', slider: wobble, toggle: wobbleAuto },
      { key: 'speed', slider: speed, toggle: speedAuto },
    ];
    let animating = false;
    let raf = null;
    let lastTs = 0;
    let pointerBoost = 0;
    let pointerDecayRaf = null;
    let pointerMoveRaf = null;
    let pendingPointerEvent = null;

    function toggleClass(on){
      if (errlImg) errlImg.classList.toggle('goo', on);
      if (aura) aura.classList.toggle('goo', on);
    }
    function apply(){
      const on = !!enabled?.checked;
      toggleClass(on);
      if (!on) return;
      // pointerBoost represents how close mouse is to center (0 = far, 1 = center)
      // When close to center, reduce goo effects to make it more "normal"
      const normalizationFactor = pointerBoost; // 1 = at center (reduce goo), 0 = far away (normal goo)
      const mult = parseFloat(strength?.value || '0');
      const wob = parseFloat(wobble?.value || '0');
      const spd = parseFloat(speed?.value || '0');
      // Reduce goo effects when mouse is close to center
      // Tuned for 0..1 sliders with a subtle midpoint at 0.5.
      // Keep some visible character at mid, but avoid the old “too strong” feel.
      // Increase range so 1.0 is clearly visible, while 0.5 stays subtle.
      const dispScale = 5 + mult * 18 * (1 - normalizationFactor * 0.6);
      const wobBlur = wob * (1 - normalizationFactor * 0.5) * 5.5;
      const noiseWob = 0.0035 + wob * (1 - normalizationFactor * 0.4) * 0.010;
      const noiseSpd = 0.0040 + spd * (1 - normalizationFactor * 0.5) * 0.012;
      const dripVal = spd * (1 - normalizationFactor * 0.6) * 5.5;
      if (nodes.disp) nodes.disp.setAttribute('scale', dispScale.toFixed(2));
      if (nodes.blur) nodes.blur.setAttribute('stdDeviation', wobBlur.toFixed(2));
      if (nodes.noise) nodes.noise.setAttribute('baseFrequency', `${noiseWob.toFixed(4)} ${noiseSpd.toFixed(4)}`);
      if (nodes.drip) nodes.drip.setAttribute('dy', dripVal.toFixed(2));
    }
    const autoStates = new Map();

    function getSliderStepInfo(slider){
      const raw = (slider && typeof slider.step === 'string') ? slider.step : '';
      const step = parseFloat(raw || '0');
      if (!Number.isFinite(step) || step <= 0) return { step: null, decimals: 0 };
      const decimals = raw.includes('.') ? (raw.split('.')[1] || '').length : 0;
      return { step, decimals };
    }
    function roundToStep(value, step){
      return step ? (Math.round(value / step) * step) : value;
    }

    function advanceSlider(descriptor, delta){
      const slider = descriptor.slider;
      if (!slider) return;
      const min = parseFloat(slider.min || '0');
      const max = parseFloat(slider.max || '1');
      const span = Math.max(0.0001, max - min);
      let state = autoStates.get(descriptor.key);
      if (!state) {
        state = { target: null, direction: 1, norm: null };
        autoStates.set(descriptor.key, state);
      }
      // Maintain an internal high-precision value so small deltas accumulate even
      // when the input has a coarse step (otherwise the slider may never move).
      const sliderValue = parseFloat(slider.value || String(min));
      const sliderNorm = Math.min(1, Math.max(0, (sliderValue - min) / span));
      if (state.norm == null || !Number.isFinite(state.norm)) {
        state.norm = sliderNorm;
      } else {
        // If user moved the slider manually, sync our internal value.
        const { step: stepSize } = getSliderStepInfo(slider);
        const stepNorm = stepSize ? (stepSize / span) : 0;
        if (stepNorm > 0 && Math.abs(sliderNorm - state.norm) > stepNorm * 0.75) {
          state.norm = sliderNorm;
        }
      }
      const currentNorm = Math.min(1, Math.max(0, Number(state.norm) || 0));
      if (state.target == null || Math.abs(state.target - currentNorm) < 0.01) {
        let nextTarget = Math.random();
        // avoid tiny jitter by ensuring meaningful distance
        if (Math.abs(nextTarget - currentNorm) < 0.05) {
          nextTarget = Math.min(1, Math.max(0, currentNorm + (Math.random() > 0.5 ? 0.15 : -0.15)));
        }
        state.target = Math.min(1, Math.max(0, nextTarget));
        state.direction = state.target >= currentNorm ? 1 : -1;
      }
      const step = Math.min(delta, 0.2);
      let nextNorm = currentNorm + state.direction * step;
      const overshootForward = state.direction > 0 && nextNorm > state.target;
      const overshootBackward = state.direction < 0 && nextNorm < state.target;
      if (overshootForward || overshootBackward) {
        nextNorm = state.target;
        state.target = null;
      }
      nextNorm = Math.min(1, Math.max(0, nextNorm));
      state.norm = nextNorm;
      const nextValue = min + nextNorm * span;
      const { step: stepSize, decimals } = getSliderStepInfo(slider);
      const rounded = stepSize ? roundToStep(nextValue, stepSize) : nextValue;
      slider.value = stepSize ? rounded.toFixed(decimals) : String(rounded);
      window.__errlAutoTick = true;
      try {
        slider.dispatchEvent(new Event('input', { bubbles: true }));
      } finally {
        window.__errlAutoTick = false;
      }
    }

    function anyAutoEnabled(){
      return autoDescriptors.some(({ toggle }) => !!toggle?.checked);
    }

    function startAnimation(){
      if (animating) return;
      animating = true;
      lastTs = 0;
      raf = requestAnimationFrame(step);
    }

    function stopAnimation(){
      if (!animating) return;
      animating = false;
      if (raf) cancelAnimationFrame(raf);
      raf = null;
      lastTs = 0;
    }

    function syncAnimationState(){
      if (anyAutoEnabled() && enabled?.checked !== false) {
        startAnimation();
      } else {
        stopAnimation();
      }
    }

    function step(timestamp){
      if (!animating) return;
      if (!enabled?.checked){
        stopAnimation();
        return;
      }
      if (!anyAutoEnabled()){
        stopAnimation();
        return;
      }
      if (document.hidden || isReducedMotionUi()) {
        lastTs = timestamp;
        raf = requestAnimationFrame(step);
        return;
      }
      if (!lastTs) {
        lastTs = timestamp;
        raf = requestAnimationFrame(step);
        return;
      }
      const elapsedMs = timestamp - lastTs;
      if (elapsedMs < 50) {
        raf = requestAnimationFrame(step);
        return;
      }
      const deltaSeconds = clamp(elapsedMs / 1000, 0, 0.1);
      lastTs = timestamp;
      // Auto speed controls how quickly we sweep sliders. Keep it linear so users
      // can feel the effect immediately (0 = stop).
      const rate = clamp(parseFloat(autoSpeed?.value || '0.05'), 0, 0.25);
      // Allow true stop at 0.
      if (rate <= 0) {
        raf = requestAnimationFrame(step);
        return;
      }
      const delta = rate * deltaSeconds;
      autoDescriptors.forEach((descriptor) => {
        const { toggle } = descriptor;
        if (toggle?.checked) {
          advanceSlider(descriptor, delta);
        } else {
          autoStates.delete(descriptor.key);
        }
      });
      raf = requestAnimationFrame(step);
    }

    function saveAutoConfig(){
      if (window.__errlHistorySkip) return;
      // Persistence is handled by the unified bundle auto-sync (and Save Defaults).
      // Keep this function for wiring, but only update the bundle's semantic goo section best-effort.
      try{
        updateBundle((b)=>{
          b.goo = b.goo || {};
          b.goo.auto = {
            rate: parseFloat(autoSpeed?.value || '0.05'),
            strength: !!strengthAuto?.checked,
            wobble: !!wobbleAuto?.checked,
            speed: !!speedAuto?.checked,
          };
          b.goo.mouseReactive = !!mouseReactive?.checked;
        });
      }catch(_){}
    }

    function loadAutoConfig(){
      // Inputs are restored via bundle.ui snapshot in loadPersisted(). Nothing to do here.
    }

    function setPointerBoost(value){
      const clamped = Math.max(0, Math.min(1, value));
      if (Math.abs(clamped - pointerBoost) < 0.005) return;
      pointerBoost = clamped;
      if (enabled?.checked) apply();
    }

    function pointerMoveHandler(event){
      if (!mouseReactive?.checked || !enabled?.checked) return;
      // Store the latest event for processing in the next frame
      pendingPointerEvent = event;
      // Throttle updates to requestAnimationFrame for smooth rendering
      if (!pointerMoveRaf) {
        pointerMoveRaf = requestAnimationFrame(() => {
          pointerMoveRaf = null;
          if (!pendingPointerEvent) return;
          const evt = pendingPointerEvent;
          pendingPointerEvent = null;
          const target = errlImg || aura;
          if (!target) return;
          const rect = target.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const dx = evt.clientX - cx;
          const dy = evt.clientY - cy;
          const maxDim = Math.max(rect.width, rect.height) || 1;
          const dist = Math.min(Math.hypot(dx, dy) / maxDim, 1);
          // Invert: closer to center (dist closer to 0) = higher normalization factor
          // This will reduce goo effects when mouse is close to center
          const normalizationFactor = 1 - dist;
          setPointerBoost(normalizationFactor);
          if (pointerDecayRaf) cancelAnimationFrame(pointerDecayRaf);
          pointerDecayRaf = null;
        });
      }
    }

    function pointerLeaveHandler(){
      // Cancel any pending pointer move updates
      if (pointerMoveRaf) {
        cancelAnimationFrame(pointerMoveRaf);
        pointerMoveRaf = null;
      }
      pendingPointerEvent = null;
      if (pointerDecayRaf) cancelAnimationFrame(pointerDecayRaf);
      const decay = () => {
        // Decay normalization factor back to 0 (normal goo state)
        pointerBoost = Math.max(0, pointerBoost - 0.02);
        if (pointerBoost > 0.01) {
          apply();
          pointerDecayRaf = requestAnimationFrame(decay);
        } else {
          pointerBoost = 0;
          pointerDecayRaf = null;
          apply();
        }
      };
      pointerDecayRaf = requestAnimationFrame(decay);
    }

    ;[enabled,strength,wobble,speed].forEach(el=> el && el.addEventListener('input', apply));
    autoDescriptors.forEach((descriptor) => {
      const { toggle } = descriptor;
      if (!toggle) return;
      on(toggle, 'change', () => {
        if (toggle.checked) {
          if (enabled && !enabled.checked) {
            enabled.checked = true;
            enabled.dispatchEvent(new Event('change', { bubbles: true }));
          }
        } else {
          autoStates.delete(descriptor.key);
        }
        saveAutoConfig();
        syncAnimationState();
      });
    });
    on(autoSpeed, 'input', () => {
      saveAutoConfig();
    });
    on(mouseReactive, 'change', () => {
      if (!mouseReactive?.checked) {
        setPointerBoost(0);
      }
      saveAutoConfig();
    });
    on(enabled, 'change', ()=>{
      if (!enabled.checked) {
        stopAnimation();
        setPointerBoost(0);
      }
      apply();
      syncAnimationState();
    });
    // Play/pause button for auto-fade
    const autoPlayPause = $("classicGooAutoPlayPause");
    function updateAutoPlayPauseButton() {
      if (!autoPlayPause) return;
      const hasAuto = anyAutoEnabled();
      // Always show button when auto is enabled, hide when disabled
      autoPlayPause.style.display = hasAuto ? 'block' : 'none';
      if (hasAuto) {
        autoPlayPause.textContent = animating ? 'Pause' : 'Play';
        autoPlayPause.setAttribute('aria-pressed', animating ? 'true' : 'false');
        autoPlayPause.title = animating ? 'Pause auto-fade animation' : 'Play auto-fade animation';
        // Add/remove animating class for visual feedback
        if (animating) {
          autoPlayPause.classList.add('animating');
        } else {
          autoPlayPause.classList.remove('animating');
        }
      }
    }
    if (autoPlayPause) {
      on(autoPlayPause, 'click', ()=>{
        if (animating) {
          stopAnimation();
        } else {
          if (anyAutoEnabled() && enabled?.checked) {
            startAnimation();
          }
        }
        updateAutoPlayPauseButton();
      });
    }
    // Update button visibility when auto toggles change
    autoDescriptors.forEach(({ toggle }) => {
      if (toggle) {
        on(toggle, 'change', updateAutoPlayPauseButton);
      }
    });
    on(enabled, 'change', updateAutoPlayPauseButton);

    // Expose stop function for reset
    window.__errlStopGooAuto = function() {
      stopAnimation();
    };
    
    // Defer bundle-based restoration until settings are ready.
    settingsReady.then(()=>{
      const bundle = getBundle();
      if (bundle && bundle.ui) {
        const prevSkip = window.__errlHistorySkip;
        window.__errlHistorySkip = true;
        try {
          applyUiSnapshot(bundle.ui);
        } finally {
          if (prevSkip) window.__errlHistorySkip = prevSkip;
          else delete window.__errlHistorySkip;
        }
      }
    }).catch(()=>{});

    loadAutoConfig();
    // Ensure goo is enabled by default if checkbox is checked (even before loadPersisted runs)
    if (enabled && enabled.checked) {
      apply();
    }
    syncAnimationState();
    updateAutoPlayPauseButton();
    window.addEventListener('pointermove', pointerMoveHandler, { passive: true });
    window.addEventListener('pointerleave', pointerLeaveHandler, { passive: true });
  })();

  // Slow Gradient button with play/pause
  (function navGradientControls(){
    let gradientAnimating = false;
    let gradientRaf = null;
    const slowGradientBtn = $("navSlowGradient");
    const gradientPlayPause = $("navGradientPlayPause");
    // Global flag used by Nav Goo+ controls to gate animation.
    window.__errlNavGradientAnimating = false;
    
    // Expose stop function for reset
    window.__errlStopNavGradient = function() {
      stopGradientAnimation();
    };
    
    function startGradientAnimation(){
      if (gradientAnimating || !window.errlGLSetGoo) return;
      gradientAnimating = true;
      window.__errlNavGradientAnimating = true;
      const startTime = Date.now();
      const period = 8000; // 8 second cycle
      
      function clamp(n, a, b){
        n = Number(n);
        if (!Number.isFinite(n)) return a;
        return Math.max(a, Math.min(b, n));
      }
      function readBaseParams(){
        const fEl = $("navFlow");
        const wEl = $("navWiggle");
        const gEl = $("navGrip");
        const vEl = $("navVisc");
        const dEl = $("navDrip");
        const baseSpeed = clamp(parseFloat(fEl?.value || '0.3'), 0, 2);
        const baseWiggle = clamp(parseFloat(wEl?.value || '0.2'), 0, 1);
        const baseIntensity = clamp(parseFloat(gEl?.value || '0.5'), 0, 1);
        const baseVisc = clamp(parseFloat(vEl?.value || '0.35'), 0, 1);
        const baseDrip = dEl
          ? clamp((parseFloat(dEl.value || '0') + 1) / 2, 0, 1)
          : 0.1;
        return { baseSpeed, baseWiggle, baseIntensity, baseVisc, baseDrip };
      }

      function animate(){
        if (!gradientAnimating) return;
        const elapsed = (Date.now() - startTime) % period;
        const t = elapsed / period; // 0 to 1
        const { baseSpeed, baseWiggle, baseIntensity, baseVisc, baseDrip } = readBaseParams();
        const wave = t * Math.PI * 2;
        // Respect sliders as the baseline; animate gently around them.
        const speed = clamp(baseSpeed + Math.sin(wave) * 0.10, 0, 2);
        const wiggle = clamp(baseWiggle + Math.cos(wave) * 0.10, 0, 1);
        const drip = clamp(baseDrip + Math.sin(wave) * 0.05, 0, 1);
        window.errlGLSetGoo({
          speed,
          wiggle,
          intensity: baseIntensity,
          viscosity: baseVisc,
          drip
        });
        
        gradientRaf = requestAnimationFrame(animate);
      }
      gradientRaf = requestAnimationFrame(animate);
      updateGradientButton();
    }
    
    function stopGradientAnimation(){
      gradientAnimating = false;
      window.__errlNavGradientAnimating = false;
      if (gradientRaf) {
        cancelAnimationFrame(gradientRaf);
        gradientRaf = null;
      }
      // Immediately stop motion by forcing speed to 0 (keep other params).
      if (typeof window.errlGLSetGoo === 'function') {
        const w = $("navWiggle");
        const g = $("navGrip");
        const v = $("navVisc");
        const d = $("navDrip");
        const params = { speed: 0 };
        if (w) {
          const wig = parseFloat(w.value || '0');
          if (Number.isFinite(wig)) params.wiggle = wig;
        }
        if (g) {
          const amp = parseFloat(g.value || '0');
          if (Number.isFinite(amp)) params.intensity = amp;
        }
        if (v) {
          const vis = parseFloat(v.value || '0');
          if (Number.isFinite(vis)) params.viscosity = vis;
        }
        if (d) {
          const dr = (parseFloat(d.value || '0') + 1) / 2;
          if (Number.isFinite(dr)) params.drip = dr;
        }
        window.errlGLSetGoo(params);
      }
      updateGradientButton();
    }
    
    function updateGradientButton(){
      if (!gradientPlayPause) return;
      gradientPlayPause.style.display = 'inline-flex';
      gradientPlayPause.classList.toggle('animating', gradientAnimating);
      if (gradientAnimating) {
        gradientPlayPause.textContent = 'Pause';
        gradientPlayPause.setAttribute('aria-pressed', 'true');
        gradientPlayPause.title = 'Pause gradient animation';
      } else {
        gradientPlayPause.textContent = 'Play';
        gradientPlayPause.setAttribute('aria-pressed', 'false');
        gradientPlayPause.title = 'Play gradient animation';
      }
    }
    updateGradientButton();
    
    if (slowGradientBtn) {
      on(slowGradientBtn, 'click', ()=>{
        window.enableErrlGL && window.enableErrlGL();
        if (!window.errlGLSetGoo) return;
        // Set a pleasant baseline and start animation (animation respects sliders).
        const f = $("navFlow"); if (f) f.value = 0.3;
        const w = $("navWiggle"); if (w) w.value = 0.2;
        const g = $("navGrip"); if (g) g.value = 0.55;
        const v = $("navVisc"); if (v) v.value = 0.35;
        // navDrip slider is -1..1 mapped to 0..1 drip; 0.1 => -0.8
        const d = $("navDrip"); if (d) d.value = -0.8;

        // Persist + update any derived handlers by dispatching input events,
        // consistent with other buttons (e.g. Randomize).
        const bump = (el) => {
          try { el && el.dispatchEvent(new Event('input', { bubbles: true })); } catch (_) {}
        };
        bump(f); bump(w); bump(g); bump(v); bump(d);

        // Start animation
        startGradientAnimation();
      });
    }
    
    if (gradientPlayPause) {
      on(gradientPlayPause, 'click', ()=>{
        if (gradientAnimating) {
          stopGradientAnimation();
        } else {
          window.enableErrlGL && window.enableErrlGL();
          startGradientAnimation();
        }
      });
    }
  })();

}
