// L0 DOM starfield for #bgParticles
(function(){
  const canvas = document.getElementById('bgParticles');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const DPR = 1;
  let stars = [];
  let alpha = 0.16;
  let speed = 0.12;
  let boostUntil = 0;
  let boostAmount = 0;
  let lastDraw = 0;
  let rafId = 0;

  function resize(){
    const w = innerWidth, h = innerHeight;
    canvas.width = Math.max(1, Math.floor(w * DPR));
    canvas.height = Math.max(1, Math.floor(h * DPR));
    canvas.style.width = w+'px';
    canvas.style.height = h+'px';
    ctx.setTransform(DPR,0,0,DPR,0,0);
    build();
  }
  function build(){
    const count = Math.round((innerWidth*innerHeight)/22000);
    stars = Array.from({length: count}, ()=>{
      const hue = 200 + Math.random()*120;
      return {
        x: Math.random()*innerWidth,
        y: Math.random()*innerHeight,
        r: 0.6 + Math.random()*1.6,
        vx: (Math.random()-0.5)*speed,
        vy: (Math.random()-0.5)*speed,
        hue,
        hslBase: `hsla(${hue.toFixed(0)},70%,75%,`,
      };
    });
  }
  let lastRenderedReduced = false;
  function isReducedMotion(){
    try {
      if (document.body && document.body.classList.contains('reduced-motion')) return true;
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (_) { return false; }
  }
  function drawStars(move, boostOn, alphaScale){
    ctx.clearRect(0,0,innerWidth,innerHeight);
    ctx.globalCompositeOperation = 'lighter';
    const coreA = Math.min(1, alpha * alphaScale).toFixed(3);
    const haloA = Math.min(1, alpha * alphaScale * 0.22).toFixed(3);
    for(const s of stars){
      if (move) {
        s.x += s.vx; s.y += s.vy;
        if (boostOn) {
          s.x += (Math.random() - 0.5) * 0.2 * boostAmount;
          s.y += (Math.random() - 0.5) * 0.2 * boostAmount;
        }
        if (s.x < 0) s.x += innerWidth; if (s.x > innerWidth) s.x -= innerWidth;
        if (s.y < 0) s.y += innerHeight; if (s.y > innerHeight) s.y -= innerHeight;
      }
      ctx.fillStyle = s.hslBase + haloA + ')';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * 2.2, 0, Math.PI*2);
      ctx.fill();
      ctx.fillStyle = s.hslBase + coreA + ')';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI*2);
      ctx.fill();
    }
  }
  function step(now){
    rafId = 0;
    if (document.hidden) return;
    const reduced = isReducedMotion();
    if (reduced) {
      if (!lastRenderedReduced) {
        drawStars(false, false, 1);
        lastRenderedReduced = true;
      }
      setTimeout(() => { if (!document.hidden && !rafId) rafId = requestAnimationFrame(step); }, 250);
      return;
    }
    lastRenderedReduced = false;
    const ts = now || performance.now();
    if (ts - lastDraw < 32) {
      rafId = requestAnimationFrame(step);
      return;
    }
    lastDraw = ts;
    const boostOn = ts < boostUntil;
    const alphaScale = boostOn ? (1 + boostAmount * 0.7) : 1;
    drawStars(true, boostOn, alphaScale);
    rafId = requestAnimationFrame(step);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    } else if (!rafId) {
      lastDraw = 0;
      rafId = requestAnimationFrame(step);
    }
  });
  window.errlBgParticlesBoost = function(opts){
    if (isReducedMotion()) return;
    const o = opts || {};
    const amount = Math.max(0.1, Math.min(2, Number(o.amount) || 0.4));
    const durationMs = Math.max(180, Math.min(4000, Number(o.durationMs) || 900));
    boostAmount = amount;
    boostUntil = performance.now() + durationMs;
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      if (!s) continue;
      s.vx += (Math.random() - 0.5) * speed * amount * 0.9;
      s.vy += (Math.random() - 0.5) * speed * amount * 0.9;
    }
  };
  addEventListener('resize', () => { resize(); lastRenderedReduced = false; });
  addEventListener('errl:a11y-changed', () => { lastRenderedReduced = false; });
  resize();
  if (!document.hidden) rafId = requestAnimationFrame(step);
})();
