/**
 * Orbiting DOM nav bubbles around Errl: layout physics, phone dead-zone avoidance,
 * hover/audio/GL mirror hooks, and keyboard navigation (window.errlNavControls).
 * Extracted from portal-app.js — see docs/PORTAL_MAP.md.
 */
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
  const bubblePhysics = new WeakMap(); // WeakMap<bubble element, {x, y, vx, vy}>
  let lastPhysicsTs = 0;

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
    if (orbitFront) orbitFront.style.zIndex = '2';
    if (orbitBehind) orbitBehind.style.zIndex = '0';
    if (errl) errl.style.zIndex = '1';
    
    bubblesInitialized = true;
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
    // Ensure initialization before updating
    if (!bubblesInitialized) {
      if (!initializeBubbles()) {
        return requestAnimationFrame(updateBubbles);
      }
    }
    
    if (!errl) {
      bubblesInitialized = false;
      return requestAnimationFrame(updateBubbles);
    }

    // Zen mode hides nav bubbles cleanly.
    if (document.body && document.body.classList.contains('errl-zen-mode')) {
      lastPhysicsTs = ts;
      return requestAnimationFrame(updateBubbles);
    }
    
    const orbitIntervalMs = getOrbitIntervalMs();
    if (ts - lastOrbitUpdate < orbitIntervalMs){
      return requestAnimationFrame(updateBubbles);
    }
    const rawDt = lastPhysicsTs ? (ts - lastPhysicsTs) * 0.001 : 0.016;
    const dt = clamp(rawDt, 0.004, 0.05);
    lastPhysicsTs = ts;
    lastOrbitUpdate = ts;

    const rect = errl.getBoundingClientRect();
    // Ensure we have valid dimensions before calculating center
    if (rect.width === 0 || rect.height === 0) {
      document.body.classList.remove('errl-layout-ready');
      return requestAnimationFrame(updateBubbles);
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
      return requestAnimationFrame(updateBubbles);
    }

    // Verify containers exist before proceeding
    const orbitFront = document.getElementById('navOrbit');
    const orbitBehind = document.getElementById('navOrbitBehind');
    if (!orbitFront || !orbitBehind) {
      console.warn('[portal-app] Orbit containers missing, retrying...');
      return requestAnimationFrame(updateBubbles);
    }
    
    // Explicitly set z-index via JavaScript inline styles to ensure it applies
    // Inline styles have higher specificity than CSS classes
    orbitFront.style.zIndex = '2';
    orbitBehind.style.zIndex = '0';
    // Also ensure Errl has correct z-index (inline style overrides CSS)
    if (errl) {
      errl.style.zIndex = '1';
    }
    const pad = 10;
    const tSec = ts * 0.001;
    const reducedMotion = isReducedMotionUi();
    const speedDegPerSec = reducedMotion ? 0 : (12 * navOrbitSpeed); // stop orbit drift under reduced motion
    const wobbleAmpDeg = reducedMotion ? 0 : (3.5 * clamp(navOrbitSpeed, 0, 2));
    const radiusWobble = reducedMotion ? 0 : (10 * viewportScale * clamp(navOrbitSpeed, 0, 2));
    const bubbleRadiusPx = getBubbleRadiusPx();
    const minOrbitDist = getMinOrbitDistPx(rect);
    const dead = getPhonePanelDeadZone();
    const minX = pad + bubbleRadiusPx;
    const minY = pad + bubbleRadiusPx;
    const maxX = window.innerWidth - pad - bubbleRadiusPx;
    const maxY = window.innerHeight - pad - bubbleRadiusPx;
    const playfulBounce = !reducedMotion;
    const pairGap = window.innerWidth <= 480 ? 8 : 12;
    const minPairDist = bubbleRadiusPx * 2 + pairGap;
    const springK = playfulBounce ? 9.0 : 18.0;
    const damping = Math.exp((playfulBounce ? -3.4 : -8.5) * dt);
    const maxSpeed = 480;

    // 1. Compute orbit target and integrate spring velocity for each active bubble
    const states = [];
    for (let i = 0; i < active.length; i++) {
      const el = active[i];
      const hoveredPos = hoveredBubbles.get(el);
      const isFrozen = !!(hoveredPos && Number.isFinite(hoveredPos.x) && Number.isFinite(hoveredPos.y));

      const baseAngleDeg = parseFloat((el.dataset && el.dataset.angle) || '');
      const baseDist = parseFloat((el.dataset && el.dataset.dist) || '160');
      const scrollAngle = scrollNav ? scrollNav.angleOffsetDeg : 0;
      const scrollRadius = scrollNav ? scrollNav.radiusOffset : 0;
      const angleDeg = (Number.isFinite(baseAngleDeg) ? baseAngleDeg : ((i / Math.max(1, active.length)) * 360))
        + (tSec * speedDegPerSec)
        + Math.sin(tSec * 0.65 + i * 1.7) * wobbleAmpDeg
        + scrollAngle;
      const rad = angleDeg * Math.PI / 180;
      let dist = (Number.isFinite(baseDist) ? baseDist : 160) * navRadius * viewportScale * orbitDistScale
        + Math.sin(tSec * 0.9 + i * 1.3) * radiusWobble
        + scrollRadius;
      dist = Math.max(dist, minOrbitDist);

      const targetX = cx + Math.cos(rad) * dist;
      const targetY = cy + Math.sin(rad) * dist;

      let st = bubblePhysics.get(el);
      if (!st || !Number.isFinite(st.x) || !Number.isFinite(st.y)) {
        st = { x: targetX, y: targetY, vx: 0, vy: 0 };
        bubblePhysics.set(el, st);
        resolvePhoneAvoidance(st, dead, bubbleRadiusPx, minX, maxX, minY, maxY, false);
        clampBubbleBounds(st, minX, maxX, minY, maxY, false);
      }

      if (isFrozen) {
        st.x = hoveredPos.x;
        st.y = hoveredPos.y;
        st.vx = 0;
        st.vy = 0;
      } else if (Number.isFinite(targetX) && Number.isFinite(targetY)) {
        st.vx += (targetX - st.x) * springK * dt;
        st.vy += (targetY - st.y) * springK * dt;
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

      states.push({ el, st, isFrozen, idx: i });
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

    // 3. Apply positions and front/behind layering (skip reparenting while hovered/pressed so clicks never drop)
    const hysteresis = 10;
    for (let i = 0; i < states.length; i++) {
      const { el, st } = states[i];
      if (!Number.isFinite(st.x) || !Number.isFinite(st.y)) continue;
      const isInteracting = hoveredBubbles.has(el) || pressedBubbles.has(el);
      const currentlyBehind = el.parentElement === orbitBehind;
      let shouldBeBehind = currentlyBehind;
      if (!isInteracting) {
        if (st.y > cy + hysteresis) shouldBeBehind = true;
        else if (st.y < cy - hysteresis) shouldBeBehind = false;
        const targetParent = shouldBeBehind ? orbitBehind : orbitFront;
        if (targetParent && el.parentElement !== targetParent) {
          targetParent.appendChild(el);
        }
      }

      el.style.position = 'absolute';
      el.style.left = st.x.toFixed(2) + 'px';
      el.style.top = st.y.toFixed(2) + 'px';
      el.style.pointerEvents = 'auto';

      if (shouldBeBehind) el.classList.add('bubble--behind');
      else el.classList.remove('bubble--behind');
    }

    syncGLNavOrbsIfDom();
    requestAnimationFrame(updateBubbles);
  }
  
  // Start the bubble update loop - will wait for DOM if needed
  // Set initial z-index immediately (don't wait for first frame)
  const orbitFrontInit = document.getElementById('navOrbit');
  const orbitBehindInit = document.getElementById('navOrbitBehind');
  const errlInit = document.getElementById('errl');
  if (orbitFrontInit) orbitFrontInit.style.zIndex = '2';
  if (orbitBehindInit) orbitBehindInit.style.zIndex = '0';
  if (errlInit) errlInit.style.zIndex = '1';
  requestAnimationFrame(updateBubbles);
  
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

      function glOrbIndexForThisBubble(){
        const vis = getVisibleNavBubblesList();
        const ix = vis.indexOf(b);
        return ix >= 0 ? ix : 0;
      }

      function applyHoldHover(){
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
        b.style.setProperty('--hover-glow', bgColor);
        b.style.boxShadow = `0 0 30px rgba(255,255,255,0.9), 0 0 60px ${bgColor}`;
        const oi = glOrbIndexForThisBubble();
        audioEngine.playHover(oi);
        window.errlGLOrbHover && window.errlGLOrbHover(oi, true);
      }

      function clearHoldHover(){
        // Unfreeze bubble position when leaving hover/hold
        hoveredBubbles.delete(b);
        // Reset glow
        b.style.boxShadow = '';
        const oi = glOrbIndexForThisBubble();
        window.errlGLOrbHover && window.errlGLOrbHover(oi, false);
      }

      // Desktop mouse hover remains as-is.
      b.addEventListener('mouseenter', applyHoldHover);
      b.addEventListener('mouseleave', clearHoldHover);

      // Pointer press tracking (all pointer types) prevents mid-click DOM reparenting.
      b.addEventListener('pointerdown', (e)=>{
        try{
          if (e && e.isPrimary === false) return;
          pressedBubbles.add(b);
          if (!e || (e.pointerType !== 'touch' && e.pointerType !== 'pen')) return;
          b.dataset.holdPointerId = String(e.pointerId);
          try { b.setPointerCapture && b.setPointerCapture(e.pointerId); } catch(_) {}
          applyHoldHover();
        } catch(_) {}
      });
      function onPointerUpCancel(e){
        try{
          pressedBubbles.delete(b);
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

      b.addEventListener('click', ()=>{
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
