/**
 * Rising Bubbles (Three.js) Phone tab controls and mode selector wiring.
 * Extracted from portal-app.js — see docs/PORTAL_MAP.md.
 */
const $ = (id) => document.getElementById(id);

export function initRisingBubblesControls({ clamp, on, updateBundle }) {
  // Rising Bubbles (Three.js) controls
  (function risingBubblesControls(){
    function withRB(cb){
      const RB = window.errlRisingBubblesThree;
      if (RB && typeof RB.setSpeed === 'function') return cb(RB);
      setTimeout(()=> withRB(cb), 100);
    }

    // Basic controls
    const speed = $("rbSpeed");
    const density = $("rbDensity");
    const scale = $("rbScale");
    const alpha = $("rbAlpha");
    const wobble = $("rbWobble");
    const freq = $("rbFreq");
    const minSize = $("rbMin");
    const maxSize = $("rbMax");
    const sizeHz = $("rbSizeHz");
    const jumboPct = $("rbJumboPct");
    const jumboScale = $("rbJumboScale");
    const attract = $("rbAttract");
    const attractIntensity = $("rbAttractIntensity");
    const ripples = $("rbRipples");
    const rippleIntensity = $("rbRippleIntensity");
    const mode = $("rbInteractionMode");
    const modeStatus = $("rbModeStatus");
    const modeLegend = $("rbModeLegend");

    function setModeStatus(text){
      if (!modeStatus) return;
      modeStatus.textContent = text;
    }

    function syncInteractionLocks(){
      if (attractIntensity) attractIntensity.disabled = !attract?.checked;
      if (rippleIntensity) rippleIntensity.disabled = !ripples?.checked;
    }

    function applyInteractionMode(nextMode, { persist = true } = {}) {
      const isPop = nextMode === 'pop';
      const isClassic = nextMode === 'classic';
      const normalized = isPop ? 'pop' : (isClassic ? 'classic' : 'ambient');
      const isAmbient = normalized === 'ambient';
      if (mode) mode.value = normalized;
      withRB((RB)=> { if (RB.setInteractionMode) RB.setInteractionMode(normalized); });
      if (isAmbient) {
        setModeStatus('Atmospheric ambient drift.');
        if (modeLegend) modeLegend.textContent = 'Ambient drift — bubbles rise gently and respond to pointer attraction or tap ripples below.';
      } else if (isPop) {
        if (attract) {
          attract.checked = false;
          withRB((RB)=> RB.setAttract && RB.setAttract(false));
        }
        if (ripples) {
          ripples.checked = true;
          withRB((RB)=> RB.setRipples && RB.setRipples(true));
        }
        if (rippleIntensity && parseFloat(rippleIntensity.value || '0') < 1.0) {
          rippleIntensity.value = '1.0';
          withRB((RB)=> RB.setRippleIntensity && RB.setRippleIntensity(rippleIntensity.value));
        }
        setModeStatus('Pop mode active.');
        if (modeLegend) modeLegend.textContent = 'Pop — click or tap bubbles to burst them with sound and ripple waves.';
      } else {
        withRB((RB)=> { if (RB.setAttract) RB.setAttract(!!attract?.checked); });
        setModeStatus('Drag & Fling active.');
        if (modeLegend) modeLegend.textContent = 'Drag & Fling — click or touch a bubble to grab, drag, and throw it, or swipe across to flick nearby bubbles.';
      }
      syncInteractionLocks();
      if (persist) persistRB();
    }

    function persistRB(){
      try{
        const obj = {
          speed: parseFloat(speed?.value || '1'),
          // Note: rbDensity is now bubble COUNT multiplier (see RB tab label).
          density: parseFloat(density?.value || '1'),
          scale: parseFloat(scale?.value || '1.0'),
          alpha: parseFloat(alpha?.value || '0.95'),
          wobble: parseFloat(wobble?.value || '1'),
          freq: parseFloat(freq?.value || '1'),
          min: parseInt(minSize?.value || '14'),
          max: parseInt(maxSize?.value || '36'),
          sizeHz: parseFloat(sizeHz?.value || '0'),
          jumboPct: parseFloat(jumboPct?.value || '0.1'),
          jumboScale: parseFloat(jumboScale?.value || '1.6'),
          attract: !!attract?.checked,
          attractIntensity: parseFloat(attractIntensity?.value || '1.0'),
          ripples: !!ripples?.checked,
          rippleIntensity: parseFloat(rippleIntensity?.value || '1.2'),
          interactionMode: mode?.value || 'ambient'
        };
        updateBundle((b)=> { b.rb = obj; });
      }catch(e){}
    }

    function applyRbBundle(rb){
      if (!rb || typeof rb !== 'object') return;
      const setNum = (el, v)=>{
        if (!el || v === undefined || v === null || Number.isNaN(+v)) return;
        el.value = String(v);
      };
      setNum(speed, rb.speed);
      setNum(density, rb.density);
      setNum(scale, rb.scale);
      setNum(alpha, rb.alpha);
      setNum(wobble, rb.wobble);
      setNum(freq, rb.freq);
      setNum(minSize, rb.min);
      setNum(maxSize, rb.max);
      setNum(sizeHz, rb.sizeHz);
      setNum(jumboPct, rb.jumboPct);
      setNum(jumboScale, rb.jumboScale);
      setNum(attractIntensity, rb.attractIntensity);
      setNum(rippleIntensity, rb.rippleIntensity);
      if (mode && rb.interactionMode) {
        const m = rb.interactionMode;
        const allowed = m === 'pop' || m === 'classic' || m === 'ambient';
        mode.value = allowed ? m : 'ambient';
        if (!allowed) {
          applyInteractionMode('ambient', { persist: false });
        }
      } else if (mode) {
        mode.value = 'ambient';
        applyInteractionMode('ambient', { persist: false });
      }
      try { if (mode) mode.dispatchEvent(new Event('change', { bubbles: true })); } catch(_) {}
      if (attract && rb.attract !== undefined) {
        attract.checked = !!rb.attract;
        try { attract.dispatchEvent(new Event('change', { bubbles: true })); } catch(_) {}
      }
      if (ripples && rb.ripples !== undefined) {
        ripples.checked = !!rb.ripples;
        try { ripples.dispatchEvent(new Event('change', { bubbles: true })); } catch(_) {}
      }
      const emit = (el)=>{ try { el && el.dispatchEvent(new Event('input', { bubbles: true })); } catch(_) {} };
      [speed, density, scale, alpha, wobble, freq, minSize, maxSize, sizeHz, jumboPct, jumboScale, attractIntensity, rippleIntensity].forEach(emit);
      persistRB();
    }
    window.__errlApplyRbBundle = applyRbBundle;

    if (speed) on(speed, 'input', ()=> { withRB(RB=> RB.setSpeed && RB.setSpeed(speed.value)); persistRB(); });
    // Repurposed: count multiplier.
    if (density) on(density, 'input', ()=> { withRB(RB=> RB.setDensity && RB.setDensity(density.value)); persistRB(); });
    if (scale) on(scale, 'input', ()=> { withRB(RB=> RB.setScale && RB.setScale(scale.value)); persistRB(); });
    if (alpha) on(alpha, 'input', ()=> { withRB(RB=> RB.setAlpha && RB.setAlpha(alpha.value)); persistRB(); });
    if (wobble) on(wobble, 'input', ()=> { withRB(RB=> RB.setWobble && RB.setWobble(wobble.value)); persistRB(); });
    if (freq) on(freq, 'input', ()=> { withRB(RB=> RB.setFreq && RB.setFreq(freq.value)); persistRB(); });
    if (minSize) on(minSize, 'input', ()=> { withRB(RB=> RB.setMinSize && RB.setMinSize(minSize.value)); persistRB(); });
    if (maxSize) on(maxSize, 'input', ()=> { withRB(RB=> RB.setMaxSize && RB.setMaxSize(maxSize.value)); persistRB(); });
    if (sizeHz) on(sizeHz, 'input', ()=> { withRB(RB=> RB.setSizeHz && RB.setSizeHz(sizeHz.value)); persistRB(); });
    if (jumboPct) on(jumboPct, 'input', ()=> { withRB(RB=> RB.setJumboPct && RB.setJumboPct(jumboPct.value)); persistRB(); });
    if (jumboScale) on(jumboScale, 'input', ()=> { withRB(RB=> RB.setJumboScale && RB.setJumboScale(jumboScale.value)); persistRB(); });
    if (attract) on(attract, 'change', ()=> {
      withRB(RB=> RB.setAttract && RB.setAttract(attract.checked));
      syncInteractionLocks();
      persistRB();
    });
    if (attractIntensity) on(attractIntensity, 'input', ()=> { withRB(RB=> RB.setAttractIntensity && RB.setAttractIntensity(attractIntensity.value)); persistRB(); });
    if (ripples) on(ripples, 'change', ()=> {
      withRB(RB=> RB.setRipples && RB.setRipples(ripples.checked));
      syncInteractionLocks();
      persistRB();
    });
    if (rippleIntensity) on(rippleIntensity, 'input', ()=> { withRB(RB=> RB.setRippleIntensity && RB.setRippleIntensity(rippleIntensity.value)); persistRB(); });
    if (mode) on(mode, 'change', ()=> {
      if (density) {
        const collect = mode.value === 'collect';
        density.setAttribute('max', collect ? '2.5' : '2');
      }
      applyInteractionMode(mode.value, { persist: true });
    });

    // Apply initial values on load
    setTimeout(()=> {
      withRB(RB=> {
        if (speed && RB.setSpeed) RB.setSpeed(speed.value);
        if (density && RB.setDensity) RB.setDensity(density.value);
        if (scale && RB.setScale) RB.setScale(scale.value);
        if (alpha && RB.setAlpha) RB.setAlpha(alpha.value);
        if (wobble && RB.setWobble) RB.setWobble(wobble.value);
        if (freq && RB.setFreq) RB.setFreq(freq.value);
        if (minSize && RB.setMinSize) RB.setMinSize(minSize.value);
        if (maxSize && RB.setMaxSize) RB.setMaxSize(maxSize.value);
        if (sizeHz && RB.setSizeHz) RB.setSizeHz(sizeHz.value);
        if (jumboPct && RB.setJumboPct) RB.setJumboPct(jumboPct.value);
        if (jumboScale && RB.setJumboScale) RB.setJumboScale(jumboScale.value);
        if (attract && RB.setAttract) RB.setAttract(attract.checked);
        if (attractIntensity && RB.setAttractIntensity) RB.setAttractIntensity(attractIntensity.value);
        if (ripples && RB.setRipples) RB.setRipples(ripples.checked);
        if (rippleIntensity && RB.setRippleIntensity) RB.setRippleIntensity(rippleIntensity.value);
      });
      applyInteractionMode(mode?.value || 'ambient', { persist: false });
      syncInteractionLocks();
    }, 500);

    // RB Advanced Animation controls
    const rbAdvModeLoop = $("rbAdvModeLoop");
    const rbAdvModePing = $("rbAdvModePing");
    const rbAdvAnimSpeed = $("rbAdvAnimSpeed");
    const rbAdvPlayPause = $("rbAdvPlayPause");
    let rbAnimating = false;
    let rbAnimMode = 'loop'; // 'loop' or 'ping'
    let rbAnimRaf = null;
    let rbAnimStartTime = 0;
    let rbAnimWobbleBase = 1;
    let rbAnimFreqBase = 1;
    
    // Expose stop function for reset
    window.__errlStopRBAnimation = function() {
      stopRBAnimation();
    };

    function startRBAnimation(){
      if (rbAnimating) return;
      rbAnimating = true;
      rbAnimStartTime = Date.now();
      rbAnimWobbleBase = clamp(parseFloat(wobble?.value || '1'), 0, 2);
      rbAnimFreqBase = clamp(parseFloat(freq?.value || '1'), 0, 2);
      updateRBPlayPauseButton();
      animateRB();
    }

    function stopRBAnimation(){
      rbAnimating = false;
      if (rbAnimRaf) {
        cancelAnimationFrame(rbAnimRaf);
        rbAnimRaf = null;
      }
      updateRBPlayPauseButton();
    }

    function animateRB(){
      if (!rbAnimating) return;
      const speedVal = clamp(parseFloat(rbAdvAnimSpeed?.value || '0.1'), 0.02, 2);
      const period = 10000 / speedVal; // Period in ms based on speed
      const elapsed = (Date.now() - rbAnimStartTime) % period;
      const t = elapsed / period; // 0 to 1
      
      let normalizedT = t;
      if (rbAnimMode === 'ping') {
        // Ping-pong: 0 -> 1 -> 0
        normalizedT = t < 0.5 ? t * 2 : 2 - (t * 2);
      }
      
      // Oscillate around the baseline captured when Play was pressed
      const wobbleRange = 0.5;
      const freqRange = 0.5;
      
      const animatedWobble = clamp(rbAnimWobbleBase + (normalizedT - 0.5) * wobbleRange, 0, 2);
      const animatedFreq = clamp(rbAnimFreqBase + (normalizedT - 0.5) * freqRange, 0, 2);
      
      withRB(RB=> {
        RB.setWobble(animatedWobble);
        RB.setFreq(animatedFreq);
      });
      
      window.__errlAutoTick = true;
      try {
        if (wobble) wobble.value = animatedWobble.toFixed(2);
        if (freq) freq.value = animatedFreq.toFixed(2);
      } finally {
        window.__errlAutoTick = false;
      }
      
      rbAnimRaf = requestAnimationFrame(animateRB);
    }

    function updateRBPlayPauseButton(){
      if (!rbAdvPlayPause) return;
      rbAdvPlayPause.textContent = rbAnimating ? 'Pause' : 'Play';
      rbAdvPlayPause.setAttribute('aria-pressed', rbAnimating ? 'true' : 'false');
      rbAdvPlayPause.classList.toggle('animating', rbAnimating);
      rbAdvPlayPause.title = rbAnimating ? 'Pause animation' : 'Play animation';
    }

    // Initialize loop mode as active by default
    if (rbAdvModeLoop) {
      rbAdvModeLoop.classList.add('active');
      on(rbAdvModeLoop, 'click', ()=>{
        rbAnimMode = 'loop';
        rbAdvModeLoop.classList.add('active');
        if (rbAdvModePing) rbAdvModePing.classList.remove('active');
      });
    }

    if (rbAdvModePing) {
      on(rbAdvModePing, 'click', ()=>{
        rbAnimMode = 'ping';
        rbAdvModePing.classList.add('active');
        if (rbAdvModeLoop) rbAdvModeLoop.classList.remove('active');
      });
    }

    if (rbAdvPlayPause) {
      updateRBPlayPauseButton(); // Initialize button state
      on(rbAdvPlayPause, 'click', ()=>{
        if (rbAnimating) {
          stopRBAnimation();
        } else {
          startRBAnimation();
        }
      });
    }
  })();

}
