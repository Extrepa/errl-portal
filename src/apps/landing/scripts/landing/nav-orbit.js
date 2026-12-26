/**
 * Orbiting DOM nav bubbles around Errl: layout physics, phone dead-zone avoidance,
 * hover/audio/GL mirror hooks, and keyboard navigation (window.errlNavControls).
 * Extracted from portal-app.js — see docs/PORTAL_MAP.md.
 */
import {
  DEFAULT_NAV_LAB_CONFIG,
  applyNavOrbStyle,
  computeNavModeTarget,
  normalizeNavLabConfig,
  renderNavModeOverlay,
} from './nav-modes.js';

const $ = (id) => document.getElementById(id);

export function initNavOrbit({
  audioEngine,
  clamp,
  getVisibleNavBubblesList,
  isErrlNavBubbleVisible,
  isReducedMotionUi,
  on,
}) {
  // Orbiting nav bubbles around Errl
  // Initialize variables - will be set when DOM is ready
  let errl = null;
  let bubbles = [];
  let navOrbitSpeedInput = null;
  let navRadiusInput = null;
  let navOrbSizeInput = null;
  let navOrbitSpeed = 1;
  let navRadius = 1.0;
  let navOrbScale = 1;
  let keyboardNavActive = false;
  let keyboardNavIndex = -1;
  let bubblesInitialized = false;
  // Track hovered/pressed bubbles and playful 2D bounce physics state
  const hoveredBubbles = new Map(); // Map<bubble element, {x, y}>
  const pressedBubbles = new Set(); // Set<bubble element>
  const bubblePhysics = new WeakMap(); // WeakMap<bubble element, {x, y, vx, vy, trail}>
  let lastPhysicsTs = 0;
  let lastMorphTs = 0;
  let lastMorphMode = 'orbital';
  let lastMeasureTs = 0;
  let cachedErrlRect = null;
  let cachedBubbleR = 0;
  let cachedDeadZone = null;
  let orbitRafId = 0;
  let navLabCfg = normalizeNavLabConfig(DEFAULT_NAV_LAB_CONFIG);
  let vortexReversed = false;
  let lastHoveredEl = null;
  const suppressHoverUntil = new WeakMap();
  const dragState = {
    el: null,
    pointerId: null,
    startX: 0,
    startY: 0,
    offsetX: 0,
    offsetY: 0,
    moved: false,
    x: 0,
    y: 0,
    lastX: 0,
    lastY: 0,
    lastTs: 0,
    vx: 0,
    vy: 0,
    holdTimer: 0,
  };

  function invalidateMeasureCache() {
    lastMeasureTs = 0;
  }
  window.addEventListener('resize', invalidateMeasureCache, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (orbitRafId) {
        cancelAnimationFrame(orbitRafId);
        orbitRafId = 0;
      }
    } else if (!orbitRafId) {
      lastPhysicsTs = 0;
      invalidateMeasureCache();
      orbitRafId = requestAnimationFrame(updateBubbles);
    }
  });

  function syncNavLabStyles() {
    document.body?.classList.toggle('errl-nav-labels-always', Boolean(navLabCfg.alwaysShowLabels));
    bubbles.forEach((el, idx) => {
      applyNavOrbStyle(el, idx, navLabCfg, hoveredBubbles.has(el));
    });
    if (navLabCfg.mode === 'orbital' || navLabCfg.mode === 'lava') {
      const ovSvg = document.getElementById('navModeOverlay');
      if (ovSvg && ovSvg.style.display !== 'none') ovSvg.style.display = 'none';
    }
    if (navLabCfg.mode === 'orbital') {
      bubbles.forEach((el) => { if (el.style.borderRadius) el.style.removeProperty('border-radius'); });
    }
    lastMorphMode = '';
    invalidateMeasureCache();
  }

  // Vortex mode: hold on empty canvas space to reverse swirl direction
  window.addEventListener('pointerdown', (e) => {
    if (navLabCfg.mode !== 'vortex') return;
    const t = e.target;
    if (t && (t.id === 'riseBubbles' || t === document.body)) {
      vortexReversed = true;
    }
  }, { passive: true });
  ['pointerup', 'pointercancel', 'blur'].forEach((evName) => {
    window.addEventListener(evName, () => { vortexReversed = false; }, { passive: true });
  });

  function setNavOrbitSpeed(value, { syncInput = true } = {}){
    const min = parseFloat(navOrbitSpeedInput?.min ?? '0');
    const max = parseFloat(navOrbitSpeedInput?.max ?? '2');
    navOrbitSpeed = clamp(Number(value), min, max);
    if (syncInput && navOrbitSpeedInput) navOrbitSpeedInput.value = String(navOrbitSpeed);
    return navOrbitSpeed;
  }
  function setNavRadius(value, { syncInput = true } = {}){
    const min = parseFloat(navRadiusInput?.min ?? '0.6');
    const max = parseFloat(navRadiusInput?.max ?? '1.6');
    navRadius = clamp(Number(value), min, max);
    if (syncInput && navRadiusInput) navRadiusInput.value = String(navRadius);
    return navRadius;
  }
  function setNavOrbScale(value, { syncInput = true } = {}){
    const min = parseFloat(navOrbSizeInput?.min ?? '0.6');
    const max = parseFloat(navOrbSizeInput?.max ?? '1.6');
    navOrbScale = clamp(Number(value), min, max);
    if (syncInput && navOrbSizeInput) navOrbSizeInput.value = String(navOrbScale);
    if (window.errlGLSetOrbScale) window.errlGLSetOrbScale(navOrbScale);
    const effective = getEffectiveNavOrbScale();
    const orbits = Array.from(document.querySelectorAll('.nav-orbit'));
    orbits.forEach((orbit) => {
      if (orbit && orbit.style) orbit.style.setProperty('--navOrbScale', String(effective));
    });
    invalidateMeasureCache();
    syncGLNavOrbsIfDom();
    return navOrbScale;
  }
  function syncGLNavOrbsIfDom(){
    window.errlGLSyncOrbs && window.errlGLSyncOrbs();
  }
  function getActiveBubbles(){
    return bubbles.filter((el)=> isErrlNavBubbleVisible(el));
  }
  function focusKeyboardBubble(nextIndex){
    const active = getActiveBubbles();
    if (!active.length) return;
    keyboardNavIndex = (nextIndex + active.length) % active.length;
    active.forEach((el)=> el.classList.remove('bubble--focus'));
    const target = active[keyboardNavIndex];
    target.classList.add('bubble--focus');
    target.focus({ preventScroll: true });
  }
  function deactivateKeyboardNav(){
    keyboardNavActive = false;
    keyboardNavIndex = -1;
    bubbles.forEach((el)=> el && el.classList && el.classList.remove('bubble--focus'));
  }
  function activateKeyboardNav(){
    const active = getActiveBubbles();
    if (!active.length) return;
    keyboardNavActive = true;
    focusKeyboardBubble(0);
  }

  // Event listeners are now attached in initializeBubbles()

  // Initialize bubble system - ensures DOM is ready
  function initializeBubbles() {
    if (bubblesInitialized) return true;
    
    // Check for required elements
    errl = $("errl");
    if (!errl) {
      console.warn('[portal-app] Errl element (#errl) not found, retrying...');
      return false;
    }
    
    bubbles = Array.from(document.querySelectorAll('.nav-orbit .bubble'));
    navOrbitSpeedInput = $("navOrbitSpeed");
    navRadiusInput = $("navRadius");
    navOrbSizeInput = $("navOrbSize");
    
    // Check for bubbles
    if (bubbles.length === 0) {
      console.warn('[portal-app] No nav bubbles found, retrying...');
      return false;
    }
    
    // Initialize values from inputs
    navOrbitSpeed = parseFloat(navOrbitSpeedInput?.value || '1');
    navRadius = parseFloat(navRadiusInput?.value || '1.0');
    navOrbScale = parseFloat(navOrbSizeInput?.value || '1');
    // Apply initial scale via CSS variable so it's visible immediately.
    const orbits = Array.from(document.querySelectorAll('.nav-orbit'));
    orbits.forEach((orbit) => {
      const effective = window.innerWidth <= 480 ? Math.min(navOrbScale, 0.95) : navOrbScale;
      if (orbit && orbit.style) orbit.style.setProperty('--navOrbScale', String(effective));
    });
    
    // Attach event listeners
    on(navOrbitSpeedInput, 'input', ()=>{
      const next = parseFloat(navOrbitSpeedInput?.value || '0');
      setNavOrbitSpeed(next, { syncInput: false });
    });
    on(navRadiusInput, 'input', ()=>{
      const next = parseFloat(navRadiusInput?.value || '1');
      setNavRadius(next, { syncInput: false });
    });
    on(navOrbSizeInput, 'input', ()=>{
      const next = parseFloat(navOrbSizeInput?.value || '1');
      setNavOrbScale(next, { syncInput: false });
    });
    
    // Attach bubble listeners
    attachBubbleListeners();
    
    // Set z-index immediately on initialization to ensure layering works
    const orbitFront = document.getElementById('navOrbit');
    const orbitBehind = document.getElementById('navOrbitBehind');
    if (orbitFront) orbitFront.style.zIndex = '3';
    if (orbitBehind) orbitBehind.style.zIndex = '0';
    if (errl) errl.style.zIndex = '1';

    const panelEl = document.getElementById('errlPanel');
    if (panelEl && !panelEl.dataset.measureCacheBound) {
      panelEl.dataset.measureCacheBound = '1';
      panelEl.addEventListener('pointerup', invalidateMeasureCache, { passive: true });
      panelEl.addEventListener('click', invalidateMeasureCache, { passive: true });
    }

    bubblesInitialized = true;
    invalidateMeasureCache();
    syncNavLabStyles();
    console.log('[portal-app] Nav bubbles initialized:', bubbles.length, 'bubbles found');
    return true;
  }

  // Throttle orbit updates to ~30 FPS and avoid heavy DOM queries every frame
  let lastOrbitUpdate = 0;
  function getOrbitIntervalMs(){
    // Default to smooth ~60fps; allow perf-safe mode to cap updates.
    // (perf-safe is controlled by the debug harness / body class)
    try{
      return document.body && document.body.classList.contains('perf-safe') ? 33 : 16;
    }catch(_){
      return 16;
    }
  }
  function getOrbitDistTierScale(){
    const w = window.innerWidth;
    const minVp = Math.min(window.innerWidth, window.innerHeight);
    if (w <= 480) return clamp(minVp / 520, 0.88, 1.0);
    if (w <= 768) return clamp(w / 720, 0.95, 1.05);
    return 1;
  }
  function getEffectiveNavOrbScale(){
    const mobile = window.innerWidth <= 480;
    return mobile ? Math.min(navOrbScale, 0.95) : navOrbScale;
  }
  function getBubbleRadiusPx(){
    const sample = document.querySelector('#navOrbit .bubble, #navOrbitBehind .bubble');
    if (sample) {
      const w = sample.getBoundingClientRect().width;
      if (w > 0) return w * 0.5;
    }
    const mobile = window.innerWidth <= 480;
    const base = mobile
      ? clamp(window.innerWidth * 0.14, 52, 72)
      : clamp(window.innerWidth * 0.096, 67, 118);
    return 0.5 * base * getEffectiveNavOrbScale();
  }
  function getMinOrbitDistPx(errlRect){
    const errlR = Math.max(errlRect.width, errlRect.height) * 0.5;
    const bubbleR = getBubbleRadiusPx();
    const gap = window.innerWidth <= 480 ? 14 : 18;
    return errlR + bubbleR + gap;
  }
  function getPhonePanelDeadZone(){
    const panel = document.getElementById('errlPanel');
    if (!panel) return null;
    if (document.body && document.body.classList.contains('errl-phone-hidden')) return null;
    const pr = panel.getBoundingClientRect();
    if (pr.width <= 0 || pr.height <= 0) return null;
    const pad = panel.classList.contains('minimized') ? 10 : 12;
    return {
      left: pr.left - pad,
      top: pr.top - pad,
      right: pr.right + pad,
      bottom: pr.bottom + pad,
    };
  }
  function resolvePhoneAvoidance(state, dead, r, minX, maxX, minY, maxY, bounce){
    if (!dead) return;
    const leftEdge = dead.left - r;
    const rightEdge = dead.right + r;
    const topEdge = dead.top - r;
    const bottomEdge = dead.bottom + r;
    if (state.x <= leftEdge || state.x >= rightEdge || state.y <= topEdge || state.y >= bottomEdge) {
      return;
    }
    // Evaluate all 4 escape axes; strongly prefer axes that stay cleanly inside the viewport.
    const candidates = [
      { axis: 'y', target: topEdge, dist: Math.abs(state.y - topEdge), inBounds: topEdge >= minY, sign: -1 },
      { axis: 'x', target: leftEdge, dist: Math.abs(state.x - leftEdge), inBounds: leftEdge >= minX, sign: -1 },
      { axis: 'x', target: rightEdge, dist: Math.abs(rightEdge - state.x), inBounds: rightEdge <= maxX, sign: 1 },
      { axis: 'y', target: bottomEdge, dist: Math.abs(bottomEdge - state.y), inBounds: bottomEdge <= maxY, sign: 1 },
    ];
    let best = candidates[0];
    let bestScore = Infinity;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      // Add large penalty if pushing along this axis would leave the viewport.
      const overflow = c.inBounds ? 0 : 10000 + (c.axis === 'x'
        ? Math.max(minX - c.target, c.target - maxX, 0)
        : Math.max(minY - c.target, c.target - maxY, 0));
      const score = c.dist + overflow;
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    if (best.axis === 'x') {
      state.x = clamp(best.target, minX, maxX);
      if (bounce && state.vx * best.sign < 0) {
        state.vx = -state.vx * 0.65 + best.sign * 24;
      }
    } else {
      state.y = clamp(best.target, minY, maxY);
      if (bounce && state.vy * best.sign < 0) {
        state.vy = -state.vy * 0.65 + best.sign * 24;
      }
    }
  }
  function clampBubbleBounds(state, minX, maxX, minY, maxY, bounce){
    if (minX <= maxX) {
      if (state.x < minX) {
        state.x = minX;
        if (bounce && state.vx < 0) state.vx = -state.vx * 0.6;
      } else if (state.x > maxX) {
        state.x = maxX;
        if (bounce && state.vx > 0) state.vx = -state.vx * 0.6;
      }
    } else {
      state.x = window.innerWidth * 0.5;
    }
    if (minY <= maxY) {
      if (state.y < minY) {
        state.y = minY;
        if (bounce && state.vy < 0) state.vy = -state.vy * 0.6;
      } else if (state.y > maxY) {
        state.y = maxY;
        if (bounce && state.vy > 0) state.vy = -state.vy * 0.6;
      }
    } else {
      state.y = window.innerHeight * 0.5;
    }
  }
  function updateBubbles(ts){
    orbitRafId = 0;
    if (document.hidden) return;
    // Ensure initialization before updating
    if (!bubblesInitialized) {
      if (!initializeBubbles()) {
        orbitRafId = requestAnimationFrame(updateBubbles);
        return;
      }
    }
    
    if (!errl) {
      bubblesInitialized = false;
      orbitRafId = requestAnimationFrame(updateBubbles);
      return;
    }

    // Zen mode hides nav bubbles cleanly.
    if (document.body && document.body.classList.contains('errl-zen-mode')) {
      lastPhysicsTs = ts;
      orbitRafId = requestAnimationFrame(updateBubbles);
      return;
    }
    
    const orbitIntervalMs = getOrbitIntervalMs();
    if (ts - lastOrbitUpdate < orbitIntervalMs){
      orbitRafId = requestAnimationFrame(updateBubbles);
      return;
    }
    const rawDt = lastPhysicsTs ? (ts - lastPhysicsTs) * 0.001 : 0.016;
    const dt = clamp(rawDt, 0.004, 0.05);
    lastPhysicsTs = ts;
    lastOrbitUpdate = ts;

    if (!cachedErrlRect || (ts - lastMeasureTs) >= 250) {
      cachedErrlRect = errl.getBoundingClientRect();
      cachedBubbleR = getBubbleRadiusPx();
      cachedDeadZone = getPhonePanelDeadZone();
      lastMeasureTs = ts;
    }
    const rect = cachedErrlRect;
    // Ensure we have valid dimensions before calculating center
    if (!rect || rect.width === 0 || rect.height === 0) {
      document.body.classList.remove('errl-layout-ready');
      lastMeasureTs = 0;
      orbitRafId = requestAnimationFrame(updateBubbles);
      return;
    }
    document.body.classList.add('errl-layout-ready');
    const scrollNav = window.errlSceneScroll && typeof window.errlSceneScroll.getState === 'function'
      ? window.errlSceneScroll.getState()
      : null;
    const cx = rect.left + rect.width/2;
    const cy = rect.top + rect.height/2 + (scrollNav ? scrollNav.centerOffsetY : 0);
    const minViewport = Math.min(window.innerWidth, window.innerHeight);
    const viewportScale = clamp(minViewport / 900, 0.55, 1.05);
    const orbitDistScale = getOrbitDistTierScale();

    // Orbit layout: bubbles orbit around Errl using their data-angle/data-dist.
    // As they orbit, bubbles above Errl render in front; below Errl render behind.
    const active = bubbles.filter((el)=> isErrlNavBubbleVisible(el));
    if (!active.length) {
      syncGLNavOrbsIfDom();
      orbitRafId = requestAnimationFrame(updateBubbles);
      return;
    }

    // Verify containers exist before proceeding
    const orbitFront = document.getElementById('navOrbit');
    const orbitBehind = document.getElementById('navOrbitBehind');
    if (!orbitFront || !orbitBehind) {
      console.warn('[portal-app] Orbit containers missing, retrying...');
      orbitRafId = requestAnimationFrame(updateBubbles);
      return;
    }
    
    const pad = 10;
    const tSec = ts * 0.001;
    const reducedMotion = isReducedMotionUi();
    const speedDegPerSec = reducedMotion ? 0 : (12 * navOrbitSpeed); // stop orbit drift under reduced motion
    const wobbleAmpDeg = reducedMotion ? 0 : (3.5 * clamp(navOrbitSpeed, 0, 2));
    const radiusWobble = reducedMotion ? 0 : (10 * viewportScale * clamp(navOrbitSpeed, 0, 2));
    const bubbleRadiusPx = cachedBubbleR;
    const errlR = Math.max(rect.width, rect.height) * 0.5;
    const gap = window.innerWidth <= 480 ? 14 : 18;
    const minOrbitDist = errlR + bubbleRadiusPx + gap;
    const dead = cachedDeadZone;
    const minX = pad + bubbleRadiusPx;
    const minY = pad + bubbleRadiusPx;
    const maxX = window.innerWidth - pad - bubbleRadiusPx;
    const maxY = window.innerHeight - pad - bubbleRadiusPx;
    const playfulBounce = !reducedMotion;
    const spacingMult = clamp(navLabCfg.spacing ?? 1, 0.5, 2.2);
    const basePairGap = window.innerWidth <= 480 ? 8 : 12;
    const pairGap = Math.max(
      2,
      basePairGap * spacingMult + Math.max(0, spacingMult - 1) * (window.innerWidth <= 480 ? 28 : 56)
    );
    const minPairDist = bubbleRadiusPx * 2 + pairGap;
    const springK = playfulBounce ? 9.0 : 18.0;
    const damping = Math.exp((playfulBounce ? -3.4 : -8.5) * dt);
    const maxSpeed = 480;

    // 1. Compute orbit / nav-mode target and integrate spring velocity for each active bubble
    const states = [];
    const rxBase = Math.min(window.innerWidth * (window.innerWidth < 640 ? 0.34 : 0.28), window.innerWidth < 640 ? 150 : 285);
    const ryBase = Math.min(window.innerHeight * (window.innerWidth < 640 ? 0.28 : 0.26), window.innerWidth < 640 ? 175 : 195);
    const isOrbital = navLabCfg.mode === 'orbital';
    const modeSpeedMult = reducedMotion ? 0 : (0.55 + clamp(navOrbitSpeed, 0, 2) * 0.45);
    const modeWobbleMult = reducedMotion ? 0 : clamp(navLabCfg.wobble ?? 1, 0, 2);

    for (let i = 0; i < active.length; i++) {
      const el = active[i];
      const key = el.getAttribute('data-nav-bubble-key') || '';
      const ov = (navLabCfg.overrides && navLabCfg.overrides[key]) || null;
      const hoveredPos = hoveredBubbles.get(el);
      const isDragged = dragState.el === el && dragState.moved;
      const isFrozen = !isDragged && !!(hoveredPos && Number.isFinite(hoveredPos.x) && Number.isFinite(hoveredPos.y));

      let targetX = cx;
      let targetY = cy;
      let morph = '';
      let forceFront = false;

      if (isOrbital) {
        const rawBaseAngle = parseFloat((el.dataset && el.dataset.angle) || '');
        const evenAngle = (i * (360 / Math.max(1, active.length))) + 45;
        let baseAngleDeg = Number.isFinite(rawBaseAngle) ? rawBaseAngle : evenAngle;
        if (Math.abs(spacingMult - 1) > 0.01) {
          const blend = clamp((spacingMult - 0.85) / 0.8, 0, 1);
          const diff = (((evenAngle - baseAngleDeg + 540) % 360) - 180);
          baseAngleDeg += diff * blend;
        }
        const baseDist = parseFloat((el.dataset && el.dataset.dist) || '160');
        const scrollAngle = scrollNav ? scrollNav.angleOffsetDeg : 0;
        const scrollRadius = scrollNav ? scrollNav.radiusOffset : 0;
        const orbSpd = ov ? ov.speed : 1;
        const orbWob = ov ? ov.wobble : 1;
        const angleDeg = baseAngleDeg
          + (tSec * speedDegPerSec * orbSpd)
          + Math.sin(tSec * 0.65 + i * 1.7) * wobbleAmpDeg * orbWob
          + scrollAngle;
        const rad = angleDeg * Math.PI / 180;
        let dist = (Number.isFinite(baseDist) ? baseDist : 160) * navRadius * viewportScale * orbitDistScale * (0.9 + spacingMult * 0.14)
          + Math.sin(tSec * 0.9 + i * 1.3) * radiusWobble * orbWob
          + scrollRadius;
        dist = Math.max(dist, minOrbitDist);
        targetX = cx + Math.cos(rad) * dist;
        targetY = cy + Math.sin(rad) * dist;
      } else {
        const tInfo = computeNavModeTarget({
          mode: navLabCfg.mode,
          idx: i,
          total: active.length,
          cx,
          cy,
          rxBase: Math.max(rxBase * navRadius * 0.92, minOrbitDist),
          ryBase: Math.max(ryBase * navRadius * 0.92, minOrbitDist * 0.8),
          tSec,
          speedMult: modeSpeedMult,
          wobbleMult: modeWobbleMult,
          spacingMult,
          ov,
          vortexReversed,
          scrollNav,
        });
        targetX = tInfo.targetX;
        targetY = tInfo.targetY;
        morph = tInfo.morph || '';
        forceFront = Boolean(tInfo.forceFront);
      }

      let st = bubblePhysics.get(el);
      if (!st || !Number.isFinite(st.x) || !Number.isFinite(st.y)) {
        st = { x: targetX, y: targetY, vx: 0, vy: 0, trail: [] };
        bubblePhysics.set(el, st);
        resolvePhoneAvoidance(st, dead, bubbleRadiusPx, minX, maxX, minY, maxY, false);
        clampBubbleBounds(st, minX, maxX, minY, maxY, false);
      }

      if (isDragged) {
        st.x = dragState.x;
        st.y = dragState.y;
        st.vx = 0;
        st.vy = 0;
      } else if (isFrozen) {
        st.x = hoveredPos.x;
        st.y = hoveredPos.y;
        st.vx = 0;
        st.vy = 0;
      } else if (Number.isFinite(targetX) && Number.isFinite(targetY)) {
        const k = navLabCfg.mode === 'vortex' ? 14.0 : springK;
        st.vx += (targetX - st.x) * k * dt;
        st.vy += (targetY - st.y) * k * dt;
        st.vx *= damping;
        st.vy *= damping;
        const spd = Math.hypot(st.vx, st.vy);
        if (spd > maxSpeed) {
          const s = maxSpeed / spd;
          st.vx *= s;
          st.vy *= s;
        }
        st.x += st.vx * dt;
        st.y += st.vy * dt;
      }

      if (navLabCfg.mode === 'vortex' && !reducedMotion) {
        if (!st.trail) st.trail = [];
        st.trail.unshift({ x: st.x, y: st.y });
        if (st.trail.length > 10) st.trail.length = 10;
      } else if (st.trail && st.trail.length) {
        st.trail.length = 0;
      }

      states.push({ el, st, isFrozen: isFrozen || isDragged, idx: i, morph, forceFront, sizeMult: ov ? ov.size : 1 });
    }

    // 2. Pairwise elastic collision & phone/viewport separation (3 iterations keep bubbles separated even on tight mobile)
    const PASSES = 3;
    for (let pass = 0; pass < PASSES; pass++) {
      for (let i = 0; i < states.length; i++) {
        const a = states[i];
        if (!a.isFrozen) {
          resolvePhoneAvoidance(a.st, dead, bubbleRadiusPx, minX, maxX, minY, maxY, playfulBounce && pass === 0);
          clampBubbleBounds(a.st, minX, maxX, minY, maxY, playfulBounce && pass === 0);
        }
      }
      for (let i = 0; i < states.length; i++) {
        for (let j = i + 1; j < states.length; j++) {
          const a = states[i];
          const b = states[j];
          let dx = b.st.x - a.st.x;
          let dy = b.st.y - a.st.y;
          let dist = Math.hypot(dx, dy);
          if (dist < minPairDist) {
            let nx, ny;
            if (dist < 0.001) {
              const fallbackAng = ((a.idx + b.idx + 1) * 1.6180339) % (Math.PI * 2);
              nx = Math.cos(fallbackAng);
              ny = Math.sin(fallbackAng);
              dist = 0.001;
            } else {
              nx = dx / dist;
              ny = dy / dist;
            }
            const overlap = minPairDist - dist;
            if (a.isFrozen && !b.isFrozen) {
              b.st.x += nx * overlap;
              b.st.y += ny * overlap;
            } else if (b.isFrozen && !a.isFrozen) {
              a.st.x -= nx * overlap;
              a.st.y -= ny * overlap;
            } else if (!a.isFrozen && !b.isFrozen) {
              a.st.x -= nx * overlap * 0.5;
              a.st.y -= ny * overlap * 0.5;
              b.st.x += nx * overlap * 0.5;
              b.st.y += ny * overlap * 0.5;
            }

            // Playful elastic bounce impulse on the first pass when approaching
            if (pass === 0 && playfulBounce) {
              const rvx = b.st.vx - a.st.vx;
              const rvy = b.st.vy - a.st.vy;
              const relNorm = rvx * nx + rvy * ny;
              if (relNorm < 12) {
                const restitution = 0.82;
                const impulse = Math.max(-(1 + restitution) * relNorm * 0.5, 42);
                if (a.isFrozen && !b.isFrozen) {
                  b.st.vx += nx * impulse * 1.4;
                  b.st.vy += ny * impulse * 1.4;
                } else if (b.isFrozen && !a.isFrozen) {
                  a.st.vx -= nx * impulse * 1.4;
                  a.st.vy -= ny * impulse * 1.4;
                } else if (!a.isFrozen && !b.isFrozen) {
                  a.st.vx -= nx * impulse;
                  a.st.vy -= ny * impulse;
                  b.st.vx += nx * impulse;
                  b.st.vy += ny * impulse;
                }
              }
            }
          }
        }
      }
      // Final bounds pass inside loop so pushed bubbles never escape the viewport
      for (let i = 0; i < states.length; i++) {
        const a = states[i];
        if (!a.isFrozen) {
          resolvePhoneAvoidance(a.st, dead, bubbleRadiusPx, minX, maxX, minY, maxY, false);
          clampBubbleBounds(a.st, minX, maxX, minY, maxY, false);
        }
      }
    }

    // 3. Apply positions, organic morph, and front/behind layering (skip reparenting while hovered/pressed so clicks never drop)
    const hysteresis = 10;
    const shouldWriteMorph = lastMorphMode !== navLabCfg.mode || (ts - lastMorphTs) >= 65;
    if (shouldWriteMorph) {
      lastMorphTs = ts;
      lastMorphMode = navLabCfg.mode;
    }
    for (let i = 0; i < states.length; i++) {
      const { el, st, morph, forceFront } = states[i];
      if (!Number.isFinite(st.x) || !Number.isFinite(st.y)) continue;
      const isDragged = dragState.el === el && dragState.moved;
      const isInteracting = hoveredBubbles.has(el) || pressedBubbles.has(el);
      const currentlyBehind = el.parentElement === orbitBehind;
      let shouldBeBehind = (forceFront || isDragged) ? false : currentlyBehind;
      if (!isInteracting && !forceFront && !isDragged) {
        if (st.y > cy + hysteresis) shouldBeBehind = true;
        else if (st.y < cy - hysteresis) shouldBeBehind = false;
      }
      if (!isInteracting || forceFront || isDragged) {
        const targetParent = shouldBeBehind ? orbitBehind : orbitFront;
        if (targetParent && el.parentElement !== targetParent) {
          targetParent.appendChild(el);
        }
      }

      el.style.position = 'absolute';
      el.style.left = st.x.toFixed(2) + 'px';
      el.style.top = st.y.toFixed(2) + 'px';
      el.style.pointerEvents = 'auto';
      if (shouldWriteMorph) {
        if (morph) el.style.borderRadius = morph;
        else if (el.style.borderRadius) el.style.removeProperty('border-radius');
      }

      if (shouldBeBehind) el.classList.add('bubble--behind');
      else el.classList.remove('bubble--behind');
    }

    const ovSvg = document.getElementById('navModeOverlay');
    if (ovSvg) {
      renderNavModeOverlay({
        svgEl: ovSvg,
        mode: navLabCfg.mode,
        cx,
        cy,
        rxBase: Math.max(rxBase * navRadius * 0.92, minOrbitDist),
        ryBase: Math.max(ryBase * navRadius * 0.92, minOrbitDist * 0.8),
        states,
        bubbleRadiusPx,
        paletteId: navLabCfg.palette,
        sheen: navLabCfg.sheen,
        hoveredEl: lastHoveredEl,
      });
    }

    syncGLNavOrbsIfDom();
    orbitRafId = requestAnimationFrame(updateBubbles);
  }
  
  // Start the bubble update loop - will wait for DOM if needed
  // Set initial z-index immediately (don't wait for first frame)
  const orbitFrontInit = document.getElementById('navOrbit');
  const orbitBehindInit = document.getElementById('navOrbitBehind');
  const errlInit = document.getElementById('errl');
  if (orbitFrontInit) orbitFrontInit.style.zIndex = '3';
  if (orbitBehindInit) orbitBehindInit.style.zIndex = '0';
  if (errlInit) errlInit.style.zIndex = '1';
  if (!document.hidden) orbitRafId = requestAnimationFrame(updateBubbles);
  
  // Additional safeguard: Try to initialize on DOMContentLoaded if not already done
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      if (!bubblesInitialized) {
        initializeBubbles();
      }
    });
  } else {
    // DOM already loaded, try initialization immediately
    if (!bubblesInitialized) {
      initializeBubbles();
    }
  }

  // Hover → GL orb squish + audio + background color glow
  function attachBubbleListeners(){
    bubbles = Array.from(document.querySelectorAll('.nav-orbit .bubble'));
    bubbles.forEach((b, domIndex)=>{
      // Skip if listeners already attached
      if (b.dataset.listenersAttached) return;
      b.dataset.listenersAttached = 'true';
      b.setAttribute('draggable', 'false');
      b.addEventListener('dragstart', (e) => e.preventDefault());

      function glOrbIndexForThisBubble(){
        const vis = getVisibleNavBubblesList();
        const ix = vis.indexOf(b);
        return ix >= 0 ? ix : 0;
      }

      function applyHoldHover(){
        if ((suppressHoverUntil.get(b) || 0) > performance.now()) return;
        // Freeze bubble position when hovering/holding
        const currentX = parseFloat(b.style.left) || 0;
        const currentY = parseFloat(b.style.top) || 0;
        if (Number.isFinite(currentX) && Number.isFinite(currentY)) {
          hoveredBubbles.set(b, { x: currentX, y: currentY });
        }

        // Get background color from body or errl-bg
        let bgColor = 'rgba(0,200,255,0.7)'; // default
        try {
          const bgEl = document.querySelector('.errl-bg .base') || document.body;
          const computed = window.getComputedStyle(bgEl);
          const bg = computed.background || computed.backgroundColor;
          // Try to extract color from gradient or solid color
          if (bg.includes('radial-gradient')) {
            // Extract color from gradient - use a prominent color from the gradient
            const match = bg.match(/rgba?\([^)]+\)/);
            if (match) {
              bgColor = match[0].replace(/\)$/, ',0.7)');
            }
          } else if (bg && !bg.includes('url')) {
            bgColor = bg.replace(/\)$/, ',0.7)').replace(/rgb\(/, 'rgba(');
          }
        } catch(e) {}

        // Apply glow & audio
        lastHoveredEl = b;
        b.style.setProperty('--hover-glow', bgColor);
        b.style.boxShadow = `0 0 30px rgba(255,255,255,0.9), 0 0 60px ${bgColor}`;
        const oi = glOrbIndexForThisBubble();
        audioEngine.playHover(oi);
        window.errlGLOrbHover && window.errlGLOrbHover(oi, true);
      }

      function clearHoldHover(){
        // Unfreeze bubble position when leaving hover/hold
        if (lastHoveredEl === b) lastHoveredEl = null;
        hoveredBubbles.delete(b);
        // Reset glow
        b.style.boxShadow = '';
        if (navLabCfg.styleEnabled) {
          applyNavOrbStyle(b, domIndex, navLabCfg, false);
        }
        const oi = glOrbIndexForThisBubble();
        window.errlGLOrbHover && window.errlGLOrbHover(oi, false);
      }

      // Desktop mouse hover remains as-is.
      b.addEventListener('mouseenter', applyHoldHover);
      b.addEventListener('mouseleave', clearHoldHover);

      // Grab, hold & pull around with elastic spring-back (quick click/tap <= 7px and < 200ms navigates normally).
      b.addEventListener('pointerdown', (e)=>{
        try{
          if (e && e.isPrimary === false) return;
          if (e.button && e.button !== 0) return;
          if (dragState.holdTimer) { clearTimeout(dragState.holdTimer); dragState.holdTimer = 0; }
          const st = bubblePhysics.get(b);
          const curX = st && Number.isFinite(st.x) ? st.x : (parseFloat(b.style.left) || e.clientX);
          const curY = st && Number.isFinite(st.y) ? st.y : (parseFloat(b.style.top) || e.clientY);
          const now = performance.now();
          pressedBubbles.add(b);
          dragState.el = b;
          dragState.pointerId = e.pointerId;
          dragState.startX = e.clientX;
          dragState.startY = e.clientY;
          dragState.offsetX = curX - e.clientX;
          dragState.offsetY = curY - e.clientY;
          dragState.moved = false;
          dragState.x = curX;
          dragState.y = curY;
          dragState.lastX = e.clientX;
          dragState.lastY = e.clientY;
          dragState.lastTs = now;
          dragState.vx = 0;
          dragState.vy = 0;
          delete b.dataset.dragMoved;
          try { b.setPointerCapture && b.setPointerCapture(e.pointerId); } catch(_) {}
          if (e.pointerType === 'touch' || e.pointerType === 'pen') {
            b.dataset.holdPointerId = String(e.pointerId);
            applyHoldHover();
          }
          // Click-and-hold / tap-and-hold (>= 200ms) latches into grab mode even before moving 7px
          dragState.holdTimer = setTimeout(() => {
            dragState.holdTimer = 0;
            if (dragState.el === b && !dragState.moved) {
              dragState.moved = true;
              b.dataset.dragMoved = '1';
              b.classList.add('bubble--lab-dragging');
            }
          }, 200);
        } catch(_) {}
      });
      b.addEventListener('pointermove', (e)=>{
        if (dragState.el !== b || dragState.pointerId !== e.pointerId) return;
        if (!dragState.moved && Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY) > 7) {
          if (dragState.holdTimer) { clearTimeout(dragState.holdTimer); dragState.holdTimer = 0; }
          dragState.moved = true;
          b.dataset.dragMoved = '1';
          b.classList.add('bubble--lab-dragging');
        }
        if (dragState.moved) {
          e.preventDefault();
          const now = performance.now();
          const dt = Math.max(0.004, (now - dragState.lastTs) / 1000);
          const instVx = (e.clientX - dragState.lastX) / dt;
          const instVy = (e.clientY - dragState.lastY) / dt;
          dragState.vx = dragState.vx * 0.45 + instVx * 0.55;
          dragState.vy = dragState.vy * 0.45 + instVy * 0.55;
          dragState.lastX = e.clientX;
          dragState.lastY = e.clientY;
          dragState.lastTs = now;
          dragState.x = clamp(e.clientX + dragState.offsetX, 24, window.innerWidth - 24);
          dragState.y = clamp(e.clientY + dragState.offsetY, 24, window.innerHeight - 24);
        }
      });
      function onPointerUpCancel(e){
        try{
          if (dragState.holdTimer) { clearTimeout(dragState.holdTimer); dragState.holdTimer = 0; }
          pressedBubbles.delete(b);
          const wasDragged = dragState.el === b && dragState.moved;
          if (dragState.el === b && (dragState.pointerId == null || e.pointerId === dragState.pointerId)) {
            if (wasDragged) {
              const st = bubblePhysics.get(b);
              if (st) {
                st.vx = clamp(dragState.vx, -680, 680);
                st.vy = clamp(dragState.vy, -680, 680);
              }
              suppressHoverUntil.set(b, performance.now() + 360);
            }
            b.classList.remove('bubble--lab-dragging');
            dragState.el = null;
            dragState.pointerId = null;
            dragState.moved = false;
          }
          const pid = b.dataset.holdPointerId ? Number(b.dataset.holdPointerId) : null;
          if (pid != null && e && typeof e.pointerId === 'number' && e.pointerId !== pid) return;
          delete b.dataset.holdPointerId;
          clearHoldHover();
          try { b.releasePointerCapture && b.releasePointerCapture(e.pointerId); } catch(_) {}
        } catch(_) {}
      }
      b.addEventListener('pointerup', onPointerUpCancel);
      b.addEventListener('pointercancel', onPointerUpCancel);
      b.addEventListener('lostpointercapture', onPointerUpCancel);

      b.addEventListener('click', (e)=>{
        if (b.dataset.dragMoved === '1') {
          delete b.dataset.dragMoved;
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        pressedBubbles.delete(b);
        if (keyboardNavActive) deactivateKeyboardNav();
      });
    });
    if (keyboardNavActive) {
      const nextIndex = keyboardNavIndex >= 0 ? keyboardNavIndex : 0;
      focusKeyboardBubble(nextIndex);
    }
  }

  window.errlNavControls = {
    getState: () => ({
      speed: navOrbitSpeed,
      radius: navRadius,
      orbScale: navOrbScale,
    }),
    setSpeed: (value, opts) => setNavOrbitSpeed(Number(value), opts),
    setRadius: (value, opts) => setNavRadius(Number(value), opts),
    setOrbScale: (value, opts) => setNavOrbScale(Number(value), opts),
    setNavLabConfig: (next) => {
      navLabCfg = normalizeNavLabConfig(next);
      syncNavLabStyles();
      return navLabCfg;
    },
    getNavLabConfig: () => ({ ...navLabCfg }),
  };

  const keyboardNavHandler = (e)=>{
    if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      if (keyboardNavActive) {
        deactivateKeyboardNav();
      } else {
        activateKeyboardNav();
      }
      return;
    }
    if (!keyboardNavActive) return;
    const active = getActiveBubbles();
    if (!active.length) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      deactivateKeyboardNav();
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      focusKeyboardBubble(keyboardNavIndex + 1);
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      focusKeyboardBubble(keyboardNavIndex - 1);
      return;
    }
    if (e.key === 'Home') {
      e.preventDefault();
      focusKeyboardBubble(0);
      return;
    }
    if (e.key === 'End') {
      e.preventDefault();
      focusKeyboardBubble(active.length - 1);
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const target = active[keyboardNavIndex];
      if (target) target.click();
    }
  };
  window.addEventListener('keydown', keyboardNavHandler);

  return {
    syncGLNavOrbsIfDom,
    getErrl: () => errl,
    getBubbles: () => bubbles,
  };
}
