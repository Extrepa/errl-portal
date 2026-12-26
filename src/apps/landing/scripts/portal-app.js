/**
 * Landing portal orchestrator (see docs/PORTAL_MAP.md).
 * Extracted modules:
 *   - ./portal-constants.js              (storage keys, events, layout version, canonical defaults)
 *   - ./phone/state-bundle.js            (unified settings bundle + Forum errl_fx_v1 cookie sync)
 *   - ./phone/history.js                 (Undo/Redo stack, bundle updater, external history hooks)
 *   - ./phone/phone-ui.js                (Errl Phone shell, tabs, drag, resize, dock)
 *   - ./phone/presets.js                 (quick presets, custom slots, pin banner, GL mood buttons)
 *   - ./phone/debug-harness.js           (debug layer toggles & dev panel bootstrap)
 *   - ./phone/tab-resets.js              (per-tab resets, custom base underlay, preset gates)
 *   - ./landing/nav-audio.js             (WebAudio hover ping & bubble pop synth)
 *   - ./landing/nav-orbit.js             (DOM nav bubble orbit, dead-zone avoidance, keyboard nav)
 *   - ./landing/classic-goo.js           (classic SVG goo controls & slow nav gradient)
 *   - ./landing/rising-bubbles-controls.js (Rising Bubbles Three.js Phone tab controls)
 *   - ./landing/nav-skins.js             (procedural/custom nav bubble skins & skin pack strip)
 *   - ./landing/zen-mode.js              (Zen Mode & Idle Auto Zen controller)
 *   - ./landing/comfort-a11y.js          (Comfort popover, OS reduced-motion, Alt+M)
 */
import {
  DEFAULTS_URL,
  PORTAL_LAYOUT_VERSION,
  PHONE_PANEL_SIZE_MIN,
  PHONE_PANEL_SIZE_MAX,
  BUILTIN_REPO_DEFAULTS,
} from './portal-constants.js';
import { createNavAudioEngine } from './landing/nav-audio.js';
import { initNavOrbit } from './landing/nav-orbit.js';
import { initClassicGoo } from './landing/classic-goo.js';
import { initRisingBubblesControls } from './landing/rising-bubbles-controls.js';
import { initBubbleLabControls } from './landing/bubble-lab-controls.js';
import { initNavLabControls } from './landing/nav-lab-controls.js';
import { initNavSkins } from './landing/nav-skins.js';
import { initZenMode } from './landing/zen-mode.js';
import { initComfortA11y } from './landing/comfort-a11y.js';
import {
  SETTINGS_KEY,
  normalizeBundle,
  readJson,
  writeJson,
  syncCompactFxCookie,
  getBundle,
  setBundle,
  commitBundleToStorage,
  clearStoredUserBundle,
  isBundleDirty,
  markBundleClean,
  setDefaultBundle,
  hasStoredUserBundle,
} from './phone/state-bundle.js';
import {
  clearPortalSiteDefault,
  fetchPortalSiteDefault,
  getCachedSessionSnapshot,
  savePortalSiteDefault,
  savePortalState,
} from '../../../shared/scripts/errl-session.mjs';
import { createSettingsHistory } from './phone/history.js';
import { initPhoneUI } from './phone/phone-ui.js';
import { initPhonePresets } from './phone/presets.js';
import { initDebugHarness } from './phone/debug-harness.js';
import { initTabResets } from './phone/tab-resets.js';
import { createSliderAnimator } from './phone/slider-anim.js';
import { mountPhoneAnimBar } from './phone/phone-reveal-ui.js';

// Minimal app glue for portal panel → effects wiring
(function(){
  function $(id){ return document.getElementById(id); }

  function on(el, ev, fn){ if (el) el.addEventListener(ev, fn); }
  function clamp(value, min, max){
    if (typeof value !== 'number' || Number.isNaN(value)) return min;
    if (min > max) return value;
    return Math.min(max, Math.max(min, value));
  }

  const {
    updateBundle,
    syncHistoryButtons,
    flushPendingHistory,
    markHistoryBaseline,
    scheduleHistorySnapshot,
    recordExternalHistory,
    settingsUndo,
    settingsRedo,
    isHistoryReady,
    getLastCommittedJson,
    setLastCommittedJson,
    hasPendingPreState,
    setFlushAutoSyncNow,
  } = createSettingsHistory({ getBundle, setBundle, applyUiSnapshot, on });
  function deepMerge(base, override){
    if (!override || typeof override !== 'object') return base;
    if (!base || typeof base !== 'object') base = Array.isArray(override) ? [] : {};
    const out = Array.isArray(base) ? base.slice() : { ...base };
    Object.keys(override).forEach((k) => {
      const bv = out[k];
      const ov = override[k];
      if (ov && typeof ov === 'object' && !Array.isArray(ov) && bv && typeof bv === 'object' && !Array.isArray(bv)) {
        out[k] = deepMerge(bv, ov);
      } else {
        out[k] = ov;
      }
    });
    return out;
  }

  function snapshotUiControls(){
    const ui = {};
    const root = document.getElementById('errlPanel') || document;
    const inputs = root.querySelectorAll('input[id], select[id], textarea[id]');
    inputs.forEach((el) => {
      if (!el || !el.id) return;
      if (el.tagName === 'INPUT' && el.type === 'button') return;
      if (el.id.startsWith('scene')) return;
      if (el.id.startsWith('dev')) return;
      if (el.id.startsWith('phoneProfile') || el.id.startsWith('phoneHome')) return;
      if (el.id === 'phoneLoginId' || el.id === 'phoneLoginPw' || el.id === 'autoZenToggle' || el.id === 'errlPhoneMobileSliderLock') return;
      if (el.id === 'errlPhonePanelSize') {
        let hasUserScale = el.dataset.userSet === '1';
        if (!hasUserScale) {
          try { hasUserScale = localStorage.getItem('errl_phone_size_v1') != null; } catch (_) {}
        }
        if (!hasUserScale) return;
      }
      if (el.type === 'checkbox') ui[el.id] = !!el.checked;
      else ui[el.id] = el.value;
    });
    return ui;
  }

  function buildBundleFromLegacy(){
    // If any legacy key exists, bundle it.
    const legacy = {
      hue_layers: readJson('errl_hue_layers'),
      gl_overlay: readJson('errl_gl_overlay'),
      gl_bubbles: readJson('errl_gl_bubbles'),
      nav_goo_cfg: readJson('errl_nav_goo_cfg'),
      rb_settings: readJson('errl_rb_settings'),
      goo_cfg: readJson('errl_goo_cfg'),
      ui: readJson('errl_ui_defaults')
    };
    const hasAny =
      legacy.hue_layers || legacy.gl_overlay || legacy.gl_bubbles || legacy.nav_goo_cfg ||
      legacy.rb_settings || legacy.goo_cfg || legacy.ui;
    if (!hasAny) return null;
    return {
      version: 1,
      ui: legacy.ui || {},
      hue: { layers: legacy.hue_layers || {} },
      gl: { overlay: legacy.gl_overlay || {}, bubbles: legacy.gl_bubbles || {} },
      nav: { goo: legacy.nav_goo_cfg || {} },
      rb: legacy.rb_settings || {},
      goo: legacy.goo_cfg || {}
    };
  }

  async function loadRepoDefaults(){
    try{
      const res = await fetch(DEFAULTS_URL, { cache: 'no-cache' });
      if (res.ok) return await res.json();
    }catch(_){}
    return JSON.parse(JSON.stringify(BUILTIN_REPO_DEFAULTS));
  }

  function bundleFromRepoDefaults(repo){
    if (!repo || typeof repo !== 'object') return null;
    const ui = (repo.ui && typeof repo.ui === 'object') ? repo.ui : {};
    return {
      version: PORTAL_LAYOUT_VERSION,
      ui,
      hue: (repo.hue && typeof repo.hue === 'object') ? repo.hue : { layers: {} },
      gl: (repo.gl && typeof repo.gl === 'object') ? repo.gl : { overlay: {}, bubbles: {} },
      nav: (repo.nav && typeof repo.nav === 'object') ? repo.nav : { goo: {} },
      rb: (repo.rb && typeof repo.rb === 'object') ? repo.rb : {},
      goo: (repo.goo && typeof repo.goo === 'object') ? repo.goo : {},
      scene: (repo.scene && typeof repo.scene === 'object') ? repo.scene : undefined
    };
  }

  function applyUiSnapshot(ui){
    if (!ui || typeof ui !== 'object') return;
    let urlForcesZen = false;
    try {
      urlForcesZen = new URLSearchParams(window.location.search).get('zen') === '1';
    } catch (_) {}
    let comfort = null;
    let osReduce = false;
    let vibeInvert = false;
    if (window.__errlHistorySkip) {
      try {
        const rawC = localStorage.getItem('errl_a11y_comfort_v1');
        comfort = rawC ? JSON.parse(rawC) : null;
      } catch (_) {}
      try {
        osReduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      } catch (_) {}
      try {
        const rawU = localStorage.getItem('errl_ui_prefs_v1');
        const parsedU = rawU ? JSON.parse(rawU) : null;
        vibeInvert = !!(parsedU && parsedU.invertColors);
      } catch (_) {}
    }
    Object.keys(ui).forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      let v = ui[id];
      if (id === 'zenModeToggle' && urlForcesZen && window.__errlHistorySkip) {
        v = true;
      }
      if (window.__errlHistorySkip) {
        if (id === 'prefReduce') {
          v = comfort && typeof comfort.reduce === 'boolean' ? comfort.reduce : (osReduce || !!v);
        } else if (id === 'prefContrast' && comfort && typeof comfort.contrast === 'boolean') {
          v = comfort.contrast;
        } else if (id === 'prefInvert') {
          v = comfort && typeof comfort.invert === 'boolean' ? comfort.invert : (vibeInvert || !!v);
        }
      }
      if (el.type === 'checkbox') {
        el.checked = !!v;
        el.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        el.value = String(v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        if (el.tagName === 'SELECT') {
          el.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
    });
  }

  // Bootstrap: ensure we have a unified bundle, and keep legacy keys in sync so the rest of the code continues working.
  // This runs early (before most bindings) so existing per-feature loaders still pick up values.
  const SITE_DEFAULT_CACHE_KEY = 'errl_site_default_cache_v1';
  window.__errlSiteDefaultState = { active: false, updatedAt: null };
  // Seed shipped defaults synchronously so getBundle() never returns an empty { ui: {} } shell during boot
  if (!hasStoredUserBundle()) {
    const syncDef = bundleFromRepoDefaults(BUILTIN_REPO_DEFAULTS);
    if (syncDef) setDefaultBundle(syncDef);
  }

  function applyGlobalSiteDefaultIfUnused(siteDefault) {
    if (!siteDefault || !siteDefault.payload || typeof siteDefault.payload !== 'object') return false;
    window.__errlSiteDefaultState = { active: true, updatedAt: siteDefault.updatedAt || null };
    try { window.dispatchEvent(new CustomEvent('errl:site-default-changed')); } catch (_) {}
    if (hasStoredUserBundle() || isBundleDirty()) return false;
    const normalized = setDefaultBundle(siteDefault.payload);
    const prevSkip = window.__errlHistorySkip;
    window.__errlHistorySkip = true;
    try {
      applyUiSnapshot(normalized.ui || {});
      if (normalized.rb && window.__errlApplyRbBundle) window.__errlApplyRbBundle(normalized.rb);
      if (window.__errlApplyBubbleLabBundle) window.__errlApplyBubbleLabBundle(normalized.bubbleLab || null);
      if (window.__errlApplyNavLabBundle) window.__errlApplyNavLabBundle(normalized.nav?.lab || null);
      if (normalized.hue && normalized.hue.layers && window.__errlApplyHueLayers) window.__errlApplyHueLayers(normalized.hue.layers);
      if (window.__errlRefreshNavSkins) window.__errlRefreshNavSkins();
      if (window.__errlApplyCustomBase) window.__errlApplyCustomBase();
      if (window.__errlSyncGlMoodFromBundle) window.__errlSyncGlMoodFromBundle();
      if (window.__errlSyncZenFromBundle) window.__errlSyncZenFromBundle();
    } catch (_) {} finally {
      if (prevSkip) window.__errlHistorySkip = prevSkip;
      else delete window.__errlHistorySkip;
    }
    markBundleClean();
    markHistoryBaseline();
    return true;
  }

  // Wire sceneControls draft patcher so unsaved Scene edits never leak to localStorage
  window.__errlPatchSceneDraft = (sceneSettings) => {
    updateBundle((b) => {
      b.scene = JSON.parse(JSON.stringify(sceneSettings));
    });
  };

  // Update bundle in memory on load (no automatic persistence until Save is clicked)
  const settingsReady = (async function bootstrapSettingsBundle(){
    try{
      let bundle = readJson(SETTINGS_KEY);
      if (!bundle) {
        bundle = buildBundleFromLegacy();
        if (bundle) {
          commitBundleToStorage(bundle);
          // Now that we've migrated into the unified key, clear legacy keys so we don't drift.
          [
            'errl_hue_layers','errl_gl_overlay','errl_gl_bubbles','errl_nav_goo_cfg','errl_rb_settings',
            'errl_goo_cfg','errl_ui_defaults','errl_a11y'
          ].forEach((k)=>{ try{ localStorage.removeItem(k); }catch(_){} });
        } else {
          // Load shipped defaults in memory WITHOUT marking user as having customized localStorage
          const repo = await loadRepoDefaults();
          const defBundle = bundleFromRepoDefaults(repo);
          if (defBundle) setDefaultBundle(defBundle);

          // Apply cached admin site default immediately if available
          try {
            const rawCache = sessionStorage.getItem(SITE_DEFAULT_CACHE_KEY);
            const cached = rawCache ? JSON.parse(rawCache) : null;
            if (cached && cached.payload) {
              setDefaultBundle(cached.payload);
              window.__errlSiteDefaultState = { active: true, updatedAt: cached.updatedAt || null };
            }
          } catch (_) {}

          // Refresh global admin default in background (non-blocking)
          fetchPortalSiteDefault()
            .then((res) => {
              if (!res || !res.ok) return;
              if (res.siteDefault && res.siteDefault.payload) {
                try { sessionStorage.setItem(SITE_DEFAULT_CACHE_KEY, JSON.stringify(res.siteDefault)); } catch (_) {}
                applyGlobalSiteDefaultIfUnused(res.siteDefault);
              } else {
                try { sessionStorage.removeItem(SITE_DEFAULT_CACHE_KEY); } catch (_) {}
                window.__errlSiteDefaultState = { active: false, updatedAt: null };
                try { window.dispatchEvent(new CustomEvent('errl:site-default-changed')); } catch (_) {}
              }
            })
            .catch(() => {});
        }
      } else {
        const before = JSON.stringify(bundle);
        normalizeBundle(bundle);
        if (JSON.stringify(bundle) !== before) {
          commitBundleToStorage(bundle);
        }
      }
    }catch(_){}
  })();

  const SHOW_DESIGN_NAV_KEY = 'errl_portal_show_design_nav';
  function readShowDesignNav(){
    try { return localStorage.getItem(SHOW_DESIGN_NAV_KEY) === 'true'; } catch (_) { return false; }
  }
  function writeShowDesignNav(on){
    try {
      if (on) localStorage.setItem(SHOW_DESIGN_NAV_KEY, 'true');
      else localStorage.removeItem(SHOW_DESIGN_NAV_KEY);
    } catch (_){}
  }
  function isErrlNavBubbleVisible(b){
    if (!b) return false;
    try {
      if (b.getAttribute('hidden') != null) return false;
      const st = window.getComputedStyle(b);
      if (st.display === 'none' || st.visibility === 'hidden') return false;
    } catch (_) { return false; }
    return true;
  }
  function getVisibleNavBubblesList(){
    return Array.from(document.querySelectorAll('.nav-orbit .bubble')).filter(isErrlNavBubbleVisible);
  }
  if (typeof window !== 'undefined') {
    window.__errlGetVisibleNavBubbles = getVisibleNavBubblesList;
  }
  function syncDesignNavFromStorage(){
    const show = readShowDesignNav();
    if (show) document.documentElement.removeAttribute('data-errl-hide-design-nav');
    else document.documentElement.setAttribute('data-errl-hide-design-nav', '');
    const syncChk = $('portalShowDesignNav');
    if (syncChk) syncChk.checked = show;
    const designOpt = document.querySelector('#navSkinTarget option[value="design"]');
    const navST = $('navSkinTarget');
    if (designOpt) designOpt.disabled = !show;
    if (navST && !show && navST.value === 'design') navST.value = '__all__';
    if (typeof window.errlGLRebuildNavOrbs === 'function') window.errlGLRebuildNavOrbs();
    if (typeof window.__errlRefreshNavSkins === 'function') window.__errlRefreshNavSkins();
    try {
      window.dispatchEvent(new CustomEvent('errl-design-nav-visibility', { detail: { show } }));
    } catch (_){}
  }
  on($('portalShowDesignNav'), 'change', (e) => {
    const el = e && e.target;
    writeShowDesignNav(!!(el && el.checked));
    syncDesignNavFromStorage();
  });
  window.addEventListener('storage', (ev) => {
    if (ev.key === SHOW_DESIGN_NAV_KEY) syncDesignNavFromStorage();
  });

  // Lightweight audio engine for nav bubble hover pings & bubble pops
  const audioEngine = createNavAudioEngine({
    enabled: !!$("audioEnabled")?.checked,
    master: parseFloat($("audioMaster")?.value || '0.4'),
    bass: parseFloat($("audioBass")?.value || '0.2'),
  });

  const MOTION = { base: 1.35, reduced: 4 };
  function setMotionMultiplier(mult){
    document.documentElement.style.setProperty('--motionMultiplier', String(mult));
  }
  setMotionMultiplier(MOTION.base);

  const audioEnabledToggle = $("audioEnabled");
  const audioMasterSlider = $("audioMaster");
  const audioBassSlider = $("audioBass");
  on(audioEnabledToggle, 'change', ()=> audioEngine.setEnabled(!!audioEnabledToggle.checked));
  on(audioMasterSlider, 'input', ()=> audioEngine.setMaster(parseFloat(audioMasterSlider.value || '0')));
  on(audioBassSlider, 'input', ()=> audioEngine.setBass(parseFloat(audioBassSlider.value || '0')));
  const rbPopShardCanvas = document.createElement('canvas');
  rbPopShardCanvas.id = 'rbPopShardCanvas';
  rbPopShardCanvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(rbPopShardCanvas);
  let rbShardRaf = null;

  function isReducedMotionUi(){
    try {
      if (document.body.classList.contains('reduced-motion')) return true;
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch(_) { return false; }
  }

  function paintRbPopShards(clientX, clientY){
    if (document.body.classList.contains('perf-safe')) return;
    if (document.body.classList.contains('rb-touch-active')) return;
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return;
    const cvs = rbPopShardCanvas;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    if (cvs.width !== (w | 0)) cvs.width = w | 0;
    if (cvs.height !== (h | 0)) cvs.height = h | 0;
    const start = performance.now();
    const shards = [];
    for (let i = 0; i < 14; i++) {
      const ang = (Math.PI * 2 * i) / 14 + Math.random() * 0.4;
      const spd = 40 + Math.random() * 90;
      shards.push({ ang, spd, w: 2 + Math.random() * 2.5 });
    }
    if (rbShardRaf) cancelAnimationFrame(rbShardRaf);
    function frame(now){
      const elapsed = now - start;
      ctx.clearRect(0, 0, cvs.width, cvs.height);
      ctx.globalCompositeOperation = 'lighter';
      const uAll = Math.min(1, elapsed / 200);
      shards.forEach((s)=>{
        const u = uAll;
        if (u >= 1) return;
        const len = s.spd * u;
        const x1 = clientX + Math.cos(s.ang) * len * 0.35;
        const y1 = clientY + Math.sin(s.ang) * len * 0.35;
        ctx.strokeStyle = `rgba(200,240,255,${0.45 * (1 - u)})`;
        ctx.lineWidth = s.w * (1 - u * 0.6);
        ctx.beginPath();
        ctx.moveTo(clientX, clientY);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      });
      ctx.globalCompositeOperation = 'source-over';
      if (elapsed < 200) rbShardRaf = requestAnimationFrame(frame);
      else {
        rbShardRaf = null;
        ctx.clearRect(0, 0, cvs.width, cvs.height);
      }
    }
    rbShardRaf = requestAnimationFrame(frame);
  }

  window.addEventListener('errl:rb-pop', (e)=>{
    const detail = e && e.detail ? e.detail : {};
    const intensity = Number.isFinite(detail && detail.popCount) ? Math.min(3, detail.popCount % 4) : 1;
    try {
      const p = new URLSearchParams(window.location.search);
      if (p.get('debug') === '1' && detail.popCount != null) console.info('[errl:rb-pop] popCount', detail.popCount);
    } catch(_) {}
    audioEngine.playPop(intensity);
    const rm = isReducedMotionUi();
    if (!rm) paintRbPopShards(detail.clientX, detail.clientY);
  });

  // Shimmer toggle control (BG tab)
  (function shimmerControl(){
    const toggle = $("shimmerToggle");
    if (!toggle) return;

    function ensureBackgroundMounted(){
      if (document.querySelector('.errl-bg')) return true;
      if (window.ErrlBG && typeof window.ErrlBG.mount === 'function') {
        try{
          // Mount with shimmer present so we can hide/show it.
          window.ErrlBG.mount({ headerVariant: 2, shimmer: true, parallax: true, hud: false, basePath: '.' });
          return true;
        }catch(e){
          console.warn('Shimmer mount failed:', e);
          return false;
        }
      }
      return false;
    }

    function apply(){
      // Only mount when enabling (avoid creating background just to disable).
      if (toggle.checked) ensureBackgroundMounted();
      const shimmer = document.querySelector('.errl-bg .shimmer');
      if (shimmer && shimmer.style) shimmer.style.display = toggle.checked ? '' : 'none';
    }

    on(toggle, 'change', apply);
    // Apply once on load (covers default checked state even before persistence runs).
    apply();
  })();

  // Vignette toggle control (BG tab)
  (function vignetteControl(){
    const toggle = $("vignetteToggle");
    if (!toggle) return;

    function ensureBackgroundMounted(){
      if (document.querySelector('.errl-bg')) return true;
      if (window.ErrlBG && typeof window.ErrlBG.mount === 'function') {
        try{
          // Mount with shimmer present so controls can hide/show layers independently.
          window.ErrlBG.mount({ headerVariant: 2, shimmer: true, parallax: true, hud: false, basePath: '.' });
          // Respect current shimmer toggle if present.
          const shimmerToggle = document.getElementById('shimmerToggle');
          if (shimmerToggle && shimmerToggle.type === 'checkbox' && !shimmerToggle.checked) {
            const shimmer = document.querySelector('.errl-bg .shimmer');
            if (shimmer && shimmer.style) shimmer.style.display = 'none';
          }
          return true;
        }catch(e){
          console.warn('Vignette mount failed:', e);
          return false;
        }
      }
      return false;
    }

    function apply(){
      if (toggle.checked) ensureBackgroundMounted();
      const bgVig = document.querySelector('.errl-bg .vignette');
      if (bgVig && bgVig.style) bgVig.style.display = toggle.checked ? '' : 'none';
      document.querySelectorAll('.vignette-frame').forEach((el) => {
        if (el && el.style) el.style.display = toggle.checked ? '' : 'none';
      });
    }

    on(toggle, 'change', apply);
    apply();
  })();

  // GL Overlay controls (BG tab)
  (function glOverlayControls(){
    const alpha = $("glOverlayAlpha");
    const dx = $("glOverlayDX");
    const dy = $("glOverlayDY");
    if (!alpha || !dx || !dy) return;

    function withOverlay(fn, attempt = 0){
      if (typeof window.errlGLSetOverlay === 'function') {
        try{ fn(); }catch(_){}
        return;
      }
      if (attempt > 40) return;
      setTimeout(() => withOverlay(fn, attempt + 1), 250);
    }

    function apply(fromUser = false){
      if (!fromUser && !window.errlGLLoaded) return;
      const a = parseFloat(alpha.value || '0.28');
      const x = parseFloat(dx.value || '24');
      const y = parseFloat(dy.value || '18');
      if (fromUser && window.enableErrlGL) window.enableErrlGL();
      withOverlay(() => {
        window.errlGLSetOverlay({ alpha: a, dx: x, dy: y });
      });
    }

    ;[alpha, dx, dy].forEach((el) => on(el, 'input', (ev) => {
      if (window.__errlHistorySkip) return;
      apply(!!ev);
    }));
  })();

  // GL background bubbles + persist minimal defaults
  function setBubs(p){
    window.enableErrlGL && window.enableErrlGL();
    window.errlGLSetBubbles && window.errlGLSetBubbles(p);
  }
  function persistBubs(){
    const obj = { speed: parseFloat($("bgSpeed")?.value||'1'), density: parseFloat($("bgDensity")?.value||'1'), alpha: parseFloat($("glAlpha")?.value||'0.9') };
    updateBundle((b)=> {
      b.gl = b.gl || {};
      b.gl.bubbles = obj;
    });
  }
  on($("bgSpeed"), 'input', ()=> { if (window.__errlHistorySkip) return; setBubs({ speed: parseFloat($("bgSpeed").value) }); persistBubs(); });
  on($("bgDensity"), 'input', ()=> { if (window.__errlHistorySkip) return; setBubs({ density: parseFloat($("bgDensity").value) }); persistBubs(); });
  on($("glAlpha"), 'input', ()=> { if (window.__errlHistorySkip) return; setBubs({ alpha: parseFloat($("glAlpha").value) }); persistBubs(); });


  const { syncGLNavOrbsIfDom } = initNavOrbit({
    audioEngine,
    clamp,
    getVisibleNavBubblesList,
    isErrlNavBubbleVisible,
    isReducedMotionUi,
    on,
  });

  // GL Orbs toggle (strictly opt-in: never auto-boot WebGL on default landing load)
  on($("glOrbsToggle"), 'change', ()=>{
    const el = $("glOrbsToggle");
    if (!el) return;
    if (window.__errlHistorySkip && !window.errlGLLoaded) return;
    if (el.checked && window.enableErrlGL) window.enableErrlGL();
    if (el.checked || window.errlGLLoaded) {
      window.errlGLShowOrbs && window.errlGLShowOrbs(!!el.checked);
    }
  });

  // Burst button - stop propagation so it doesn't trigger canvas click
  (function errlGlUserHints(){
    const HINT_MS = 5200;
    let hintTimer = null;
    const el = () => document.getElementById('errlGlHint');
    function showMsg(text) {
      const n = el();
      if (!n) return;
      n.textContent = text;
      n.hidden = false;
      if (hintTimer) clearTimeout(hintTimer);
      hintTimer = setTimeout(()=>{
        n.hidden = true;
        n.textContent = '';
        hintTimer = null;
      }, HINT_MS);
    }
    function onUnavail() {
      showMsg('WebGL is not available. Burst needs the canvas and Pixi (check the page loaded fully).');
    }
    function onErr() {
      showMsg('WebGL texture failed to load, so effects may be limited. Try a refresh.');
    }
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('errl:webgl-unavailable', onUnavail);
      window.addEventListener('errl:webgl-error', onErr);
    }
  })();
  on($("burstBtn"), 'click', (e)=>{
    e.stopPropagation();
    e.preventDefault();
    e.stopImmediatePropagation();
    window.enableErrlGL && window.enableErrlGL();
    if (window.errlGLBurst) {
      // Get center of viewport for burst (queued until texture ready; see webgl.js)
      const x = window.innerWidth / 2;
      const y = window.innerHeight / 2;
      window.errlGLBurst(x, y);
    } else {
      console.warn('errlGLBurst not available');
    }
  });

  // Errl size slider - use CSS zoom for crisp scaling (with Firefox fallback)
  on($("errlSize"), 'input', ()=>{
    const wrap = $("errl");
    if(!wrap) return;
    const v = parseFloat($("errlSize").value||'1');
    // Use zoom for crisp scaling (Chrome/Safari/Edge) or transform scale for Firefox
    if (CSS.supports('zoom', '1')) {
      wrap.style.zoom = v.toString();
      wrap.style.setProperty('--errlScale', '1');
    } else {
      // Firefox fallback: use transform scale with better rendering
      wrap.style.zoom = '';
      wrap.style.setProperty('--errlScale', v.toString());
    }
    syncGLNavOrbsIfDom();
  });

  // Nav Goo (UI filter)
  (function navGoo(){
    const roots = Array.from(document.querySelectorAll('.nav-orbit'));
    const blur = document.getElementById('navGooBlur');
    const mult = document.getElementById('navGooMult');
    const thresh = document.getElementById('navGooThresh');
    const enabled = document.getElementById('navGooEnabled');
    const blurNode = document.getElementById('navGooBlurNode');
    const matNode = document.getElementById('navGooMatrixNode');
    if (!blur && !mult && !thresh && !enabled) {
      roots.forEach((root) => {
        if (root) root.classList.remove('goo-on');
      });
      return;
    }
    function apply(){
      if (blurNode && blur) blurNode.setAttribute('stdDeviation', String(parseFloat(blur.value||'6')));
      if (matNode){
        const m = Math.max(1, parseFloat(mult?.value||'24'));
        const t = parseFloat(thresh?.value||'-14');
        // 4x5 matrix; only bottom-right row affects alpha mapping
        matNode.setAttribute('values', `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${m} ${t}`);
      }
      roots.forEach((root) => {
        if (root) root.classList.toggle('goo-on', !!(enabled && enabled.checked));
      });
    }
    ;[blur,mult,thresh,enabled].forEach(el=> el && el.addEventListener('input', apply));
    apply();
  })();

  // WebGL goo (Errl body texture), ids navWiggle…navVisc — live in Errl tab; not menu orbit physics
  (function navGooPlus(){
    const w = document.getElementById('navWiggle');
    const f = document.getElementById('navFlow');
    const g = document.getElementById('navGrip');
    const d = document.getElementById('navDrip');
    const v = document.getElementById('navVisc');
    function gradientAnimating(){
      return !!window.__errlNavGradientAnimating;
    }
    function apply(fromUser = false){
      if (fromUser && window.enableErrlGL) window.enableErrlGL();
      if (!window.errlGLSetGoo) return;
      const params = {};
      if (w) params.wiggle = parseFloat(w.value);
      if (f) params.speed = parseFloat(f.value);
      if (g) params.intensity = parseFloat(g.value);
      if (v) params.viscosity = parseFloat(v.value);
      if (d) params.drip = (parseFloat(d.value) + 1) / 2; // convert -1..1 to 0..1
      window.errlGLSetGoo(params);
    }
    ;[w,f,g,d,v].forEach(el=> el && el.addEventListener('input', () => {
      if (window.__errlHistorySkip) return;
      apply(true);
    }));
    // No delayed auto-apply; wait for user to enable/adjust WebGL goo explicitly
  })();


  initClassicGoo({
    applyUiSnapshot,
    isReducedMotionUi,
    settingsReady,
    syncDesignNavFromStorage,
    writeShowDesignNav,
    updateBundle,
    on,
    clamp,
  });

  initNavSkins({ on, updateBundle, syncDesignNavFromStorage, writeShowDesignNav });


  initRisingBubblesControls({ clamp, on, updateBundle });

  initPhonePresets({
    applyUiSnapshot,
    deepMerge,
    settingsReady,
    snapshotUiControls,
    updateBundle,
    isHistoryReady,
    markHistoryBaseline,
    on,
  });

  initZenMode({ on, updateBundle, markHistoryBaseline, isHistoryReady });


  // Pin guidance hint updates for action clarity
  (function pinActionGuidance(){
    const hint = $("pinActionHint");
    if (!hint) return;
    const labels = {
      inject: 'Injected live to home. Save if you want to keep this look.',
      save: 'Saved locally. This style loads again when you return.',
      reset: 'Reset to default Errl. Inject or Save to customize again.'
    };
    document.querySelectorAll('[data-colorizer-action]').forEach((btn)=>{
      on(btn, 'click', ()=>{
        const action = btn && btn.getAttribute ? btn.getAttribute('data-colorizer-action') : '';
        if (action && labels[action]) hint.textContent = labels[action];
      });
    });
  })();

  function applyDefaultsFromBundleOrRepo(){
    // Try bundle first. If empty, try repo defaults JSON. If that fails, no-op.
    try{
      const bundle = getBundle();
      if (bundle && bundle.ui && Object.keys(bundle.ui).length) {
        applyUiSnapshot(bundle.ui);
        return;
      }
    }catch(_){}
    // If bundle had nothing, fall back to repo defaults (async) and apply.
    loadRepoDefaults().then((repo)=>{
      const prevSkip = window.__errlHistorySkip;
      window.__errlHistorySkip = true;
      try{
        if (repo && repo.ui) applyUiSnapshot(repo.ui);
      }catch(_){} finally {
        if (prevSkip) window.__errlHistorySkip = prevSkip;
        else delete window.__errlHistorySkip;
      }
      if (!isHistoryReady()) {
        markBundleClean();
        markHistoryBaseline();
      }
    }).catch(()=>{});
  }

  // Apply persisted defaults on load (prefer unified bundle UI snapshot)
  (function loadPersisted(){
    const finishBoot = () => {
      window.__errlHistorySkip = true;
      try {
        applyDefaultsFromBundleOrRepo();
        // Preserve URL ?zen=1 override over stored bundle state
        try {
          const zenParam = new URLSearchParams(window.location.search).get('zen');
          if (zenParam === '1' && window.__errlBootShell && window.__errlBootShell.zenMode) {
            const zt = $('zenModeToggle');
            if (zt && !zt.checked) {
              zt.checked = true;
              zt.dispatchEvent(new Event('change', { bubbles: true }));
            }
          }
        } catch (_) {}
      } finally {
        delete window.__errlHistorySkip;
      }
      if (!isHistoryReady()) markBundleClean();
      setTimeout(() => {
        if (!isHistoryReady()) {
          markBundleClean();
          markHistoryBaseline();
        }
      }, 650);
    };
    settingsReady.then(finishBoot).catch(finishBoot);
  })();

  // Hue Controller bindings
  (function hueBindings(){
    function withHue(cb){
      const H = window.ErrlHueController; if (H) return cb(H);
      setTimeout(()=> withHue(cb), 80);
    }
    const target = $("hueTarget"), onEl=$("hueEnabled"), h=$("hueShift"), s=$("hueSat"), i=$("hueInt"),
          timeline=$("hueTimeline"), playBtn=$("huePlayPause");
    const ensureTimelineInit = (() => {
      let done = false;
      return (H) => {
        if (done) return;
        H.pauseTimeline();
        done = true;
      };
    })();
    const syncPlayButton = (H) => {
      if (!playBtn || !H || !H.master) return;
      const playing = !!H.master.playing;
      playBtn.textContent = playing ? 'Pause' : 'Play';
      playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      playBtn.title = playing ? 'Pause hue animation' : 'Play hue animation';
    };
    // late WebGL registration bridge
    withHue(H=>{
      const refs = window.__ErrlWebGL;
      if (refs){
        try{ H.registerWebGLLayer('glOverlay', refs.overlay); }catch(e){}
        try{ H.registerWebGLLayer('bgBubbles', refs.bubbles); }catch(e){}
      }
      const prevSkip = window.__errlHistorySkip;
      window.__errlHistorySkip = true;
      try {
        // apply current UI values once on load - ensure enabled state is properly initialized
        if (target) H.setTarget(target.value);
        // Force initialization by toggling enabled state if needed
        if (onEl) {
          const wasChecked = onEl.checked;
          // Temporarily uncheck to ensure proper initialization
          onEl.checked = false;
          H.setEnabled(false, target?.value||H.currentTarget);
          // Then set to desired state
          onEl.checked = wasChecked;
          H.setEnabled(wasChecked, target?.value||H.currentTarget);
        }
        if (h) H.setHue(+h.value, target?.value||H.currentTarget);
        if (s) H.setSaturation(+s.value, target?.value||H.currentTarget);
        if (i) H.setIntensity(+i.value, target?.value||H.currentTarget);
        ensureTimelineInit(H);
      } finally {
        if (prevSkip) window.__errlHistorySkip = prevSkip;
        else delete window.__errlHistorySkip;
      }
      syncPlayButton(H);
    });

    function syncHueInputsFromTarget(H, layer){
      if (!H || !layer) return;
      const st = typeof H.getSettings === 'function' ? H.getSettings(layer) : (H.layers && H.layers[layer]);
      if (!st) return;
      const prevSkip = window.__errlHistorySkip;
      window.__errlHistorySkip = true;
      try {
        if (onEl) onEl.checked = !!st.enabled;
        if (h) h.value = String(Math.round(Number(st.hue) || 0));
        if (s) s.value = String(Number.isFinite(Number(st.saturation)) ? Number(st.saturation) : 1);
        if (i) i.value = String(Number.isFinite(Number(st.intensity)) ? Number(st.intensity) : 1);
      } finally {
        if (prevSkip) window.__errlHistorySkip = prevSkip;
        else delete window.__errlHistorySkip;
      }
    }
    function ensureHueWebGLIfNeeded(layer){
      if (window.__errlHistorySkip) return;
      if (layer === 'bgBubbles' || layer === 'glOverlay') {
        if (window.enableErrlGL) window.enableErrlGL();
        const H = window.ErrlHueController;
        const refs = window.__ErrlWebGL;
        if (H && refs) {
          try { H.registerWebGLLayer('glOverlay', refs.overlay); } catch (_) {}
          try { H.registerWebGLLayer('bgBubbles', refs.bubbles); } catch (_) {}
        }
      }
    }
    on(target,'change', ()=> withHue(H=> {
      H.setTarget(target.value);
      syncHueInputsFromTarget(H, target.value);
      H.applyLayerCSS(target.value);
    }));
    on(onEl,'change', ()=> withHue(H=> { 
      const layer = target?.value || H.currentTarget;
      if (onEl.checked) ensureHueWebGLIfNeeded(layer);
      H.setEnabled(!!onEl.checked, layer);
      H.applyLayerCSS(layer);
    }));
    on(h,'input', ()=> withHue(H=> { 
      const layer = target?.value || H.currentTarget;
      ensureHueWebGLIfNeeded(layer);
      H.setHue(+h.value, layer);
      H.applyLayerCSS(layer);
    }));
    on(s,'input', ()=> withHue(H=> { 
      const layer = target?.value || H.currentTarget;
      ensureHueWebGLIfNeeded(layer);
      H.setSaturation(+s.value, layer);
      H.applyLayerCSS(layer);
    }));
    on(i,'input', ()=> withHue(H=> { 
      const layer = target?.value || H.currentTarget;
      ensureHueWebGLIfNeeded(layer);
      H.setIntensity(+i.value, layer);
      H.applyLayerCSS(layer);
    }));
    // Global timeline controls (fixed speed)
    on(timeline,'input', ()=> withHue(H=> { H.setTimeline(+timeline.value); H.applyAllCSS(); }));
    on(playBtn,'click', ()=> withHue(H=> { H.toggleTimeline(); syncPlayButton(H); H.applyAllCSS(); }));
  })();

  // Background vignette, shimmer removed

  initComfortA11y({ MOTION, setMotionMultiplier });

  
  // Random buttons
  // Overlay randomizer removed
  
  on($("glbRandom"), 'click', ()=>{
    window.enableErrlGL && window.enableErrlGL();
    const speed = Math.random() * 3;
    const density = Math.random() * 1.5;
    const alpha = Math.random();
    const s = $("bgSpeed"); if(s) { s.value = speed.toFixed(2); s.dispatchEvent(new Event('input', { bubbles: true })); }
    const d = $("bgDensity"); if(d) { d.value = density.toFixed(2); d.dispatchEvent(new Event('input', { bubbles: true })); }
    const a = $("glAlpha"); if(a) { a.value = alpha.toFixed(2); a.dispatchEvent(new Event('input', { bubbles: true })); }
  });
  
  on($("navRandom"), 'click', ()=>{
    window.enableErrlGL && window.enableErrlGL();
    const wiggle = Math.random();
    const flow = Math.random() * 2;
    const grip = Math.random();
    const drip = (Math.random() - 0.5) * 2;
    const visc = Math.random();
    const w = $("navWiggle"); if(w) { w.value = wiggle.toFixed(2); w.dispatchEvent(new Event('input', { bubbles: true })); }
    const f = $("navFlow"); if(f) { f.value = flow.toFixed(2); f.dispatchEvent(new Event('input', { bubbles: true })); }
    const g = $("navGrip"); if(g) { g.value = grip.toFixed(2); g.dispatchEvent(new Event('input', { bubbles: true })); }
    const d = $("navDrip"); if(d) { d.value = drip.toFixed(2); d.dispatchEvent(new Event('input', { bubbles: true })); }
    const v = $("navVisc"); if(v) { v.value = visc.toFixed(2); v.dispatchEvent(new Event('input', { bubbles: true })); }
  });
  
  on($("classicGooRandom"), 'click', ()=>{
    const mult = Math.random();
    const wobble = Math.random();
    const speed = Math.random();
    const m = $("classicGooStrength"); if(m) { m.value = mult.toFixed(2); m.dispatchEvent(new Event('input', { bubbles: true })); }
    const w = $("classicGooWobble"); if(w) { w.value = wobble.toFixed(2); w.dispatchEvent(new Event('input', { bubbles: true })); }
    const s = $("classicGooSpeed"); if(s) { s.value = speed.toFixed(2); s.dispatchEvent(new Event('input', { bubbles: true })); }
  });
  
  let html2CanvasLoader = null;
  async function ensureHtml2Canvas(){
    if (typeof html2canvas !== 'undefined') return html2canvas;
    if (!html2CanvasLoader){
      html2CanvasLoader = new Promise((resolve, reject)=>{
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
        script.crossOrigin = 'anonymous';
        script.referrerPolicy = 'no-referrer';
        const timeout = setTimeout(()=> reject(new Error('Timed out loading html2canvas')), 12000);
        script.onload = ()=>{ clearTimeout(timeout); resolve(window.html2canvas); };
        script.onerror = (err)=>{ clearTimeout(timeout); reject(err); };
        document.head.appendChild(script);
      }).catch(err=>{
        console.warn('html2canvas failed to load', err);
        return null;
      });
    }
    return html2CanvasLoader;
  }

  async function renderLocalPortalPngDataUrl() {
    const w = Math.max(320, Math.round(window.innerWidth || 1280));
    const h = Math.max(240, Math.round(window.innerHeight || 720));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const out = document.createElement('canvas');
    out.width = Math.round(w * dpr);
    out.height = Math.round(h * dpr);
    const ctx = out.getContext('2d');
    if (!ctx) return null;
    ctx.scale(dpr, dpr);

    // 1. Base backdrop gradient
    const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    bgGrad.addColorStop(0, '#0a1628');
    bgGrad.addColorStop(0.55, '#050a14');
    bgGrad.addColorStop(1, '#020409');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Helper to draw a visible canvas element at its viewport rect
    const drawCanvasLayer = (id) => {
      const c = document.getElementById(id);
      if (!c || !(c instanceof HTMLCanvasElement) || c.width === 0 || c.height === 0) return;
      const cs = window.getComputedStyle(c);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') <= 0.01) return;
      const r = c.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, parseFloat(cs.opacity || '1')));
      try { ctx.drawImage(c, r.left, r.top, r.width, r.height); } catch (_) {}
      ctx.restore();
    };

    drawCanvasLayer('bgParticles');
    drawCanvasLayer('riseBubbles');
    if (window.errlGLLoaded) drawCanvasLayer('errlWebGL');

    // 3. Draw Errl center image
    const errlImg = document.getElementById('errlCenter');
    if (errlImg && errlImg instanceof HTMLImageElement && errlImg.complete && errlImg.naturalWidth > 0) {
      const r = errlImg.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        try { ctx.drawImage(errlImg, r.left, r.top, r.width, r.height); } catch (_) {}
      }
    }

    // 4. Draw orbiting nav bubbles & labels
    const bubbles = Array.from(document.querySelectorAll('#navOrbitBehind .bubble, #navOrbit .bubble'));
    bubbles.forEach((b) => {
      const cs = window.getComputedStyle(b);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') <= 0.01) return;
      const r = b.getBoundingClientRect();
      if (r.width <= 4 || r.height <= 4) return;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const rad = Math.min(r.width, r.height) / 2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      const og = ctx.createRadialGradient(cx - rad * 0.28, cy - rad * 0.28, rad * 0.08, cx, cy, rad);
      og.addColorStop(0, 'rgba(255,255,255,0.42)');
      og.addColorStop(0.55, cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' ? cs.backgroundColor : 'rgba(52,225,255,0.22)');
      og.addColorStop(1, 'rgba(255,52,245,0.22)');
      ctx.fillStyle = og;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = cs.borderColor && cs.borderColor !== 'rgba(0, 0, 0, 0)' ? cs.borderColor : 'rgba(52,225,255,0.65)';
      ctx.stroke();
      const label = (b.querySelector('.label')?.textContent || b.textContent || '').trim();
      if (label) {
        ctx.font = '600 13px Inter, system-ui, sans-serif';
        ctx.fillStyle = '#ecf9ff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, cx, cy);
      }
      ctx.restore();
    });

    return out.toDataURL('image/png', 0.96);
  }

  on($("snapshotPngBtn"), 'click', async ()=>{
    const btn = $("snapshotPngBtn");
    if (!btn) return;
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Rendering…';
    try {
      let dataUrl = null;
      if (window.errlGLLoaded && window.errlGLScreenshot) {
        try { dataUrl = window.errlGLScreenshot(); } catch (_) {}
      }
      if (!dataUrl) {
        dataUrl = await renderLocalPortalPngDataUrl();
      }
      if (!dataUrl) {
        const html2canvas = await ensureHtml2Canvas();
        if (!html2canvas) throw new Error('Unable to capture screenshot in this browser');
        const phone = document.querySelector('.errl-panel');
        const prevDisplay = phone?.style.display;
        if (phone) phone.style.display = 'none';
        try{
          const canvas = await html2canvas(document.body, {
            useCORS: true,
            logging: false,
            backgroundColor: '#05070d',
            scale: window.devicePixelRatio || 1
          });
          dataUrl = canvas.toDataURL('image/png', 0.98);
        } finally {
          if (phone) phone.style.display = prevDisplay || '';
        }
      }
      if (!dataUrl) throw new Error('No pixels captured');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `errl-portal_${new Date().toISOString().replace(/[:.]/g, '-')}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch(e) {
      console.warn('PNG snapshot failed', e);
      alert('Screenshot failed: ' + (e.message || 'Unknown error'));
    } finally {
      btn.disabled = false;
      btn.textContent = label || '📷 PNG';
    }
  });
  
  // Developer tools: HTML snapshot
  on($("exportHtmlBtn"), 'click', ()=>{
    try {
      // Export current state as HTML with embedded settings
      const settings = {
        hue: {},
        overlay: {},
        bubbles: {},
        nav: {},
        rb: {},
        goo: {},
        bundle: {},
        timestamp: new Date().toISOString()
      };
      
      // Collect all settings
      try {
        const H = window.ErrlHueController;
        if (H && H.layers) {
          settings.hue = H.layers;
        } else {
          // Fallback: use unified bundle hue layers if controller isn't ready
          settings.hue = (getBundle().hue && getBundle().hue.layers) ? getBundle().hue.layers : {};
        }
      } catch(e) {}
      
      try {
        // Keep a raw bundle of the keys that map to "defaults" easiest.
        settings._storage = {
          errl_portal_settings_v1: localStorage.getItem(SETTINGS_KEY),
          errlCustomizedSvg: localStorage.getItem('errlCustomizedSvg'),
          errl_ui_prefs_v1: localStorage.getItem('errl_ui_prefs_v1'),
          errl_a11y_comfort_v1: localStorage.getItem('errl_a11y_comfort_v1'),
          errl_auto_zen_v1: localStorage.getItem('errl_auto_zen_v1'),
          errl_rb_score_state_v3: localStorage.getItem('errl_rb_score_state_v3'),
        };
        const snapBundle = buildBundleFromCurrent();
        settings.bundle = snapBundle;
        settings.bubbleLab = snapBundle.bubbleLab || null;
        settings.navLab = (snapBundle.nav && snapBundle.nav.lab) || null;
        settings.scene = snapBundle.scene || null;
      } catch(e) {}
      
      const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Errl Portal Snapshot</title>
  <style>
    body { margin: 0; padding: 20px; font-family: system-ui; background: #0a0f18; color: #e5eaf1; }
    pre { background: #151a2e; padding: 1rem; border-radius: 8px; overflow: auto; }
  </style>
</head>
<body>
  <h1>Errl Portal Snapshot</h1>
  <p>Generated: ${settings.timestamp}</p>
  <h2>Settings</h2>
  <pre>${JSON.stringify(settings, null, 2)}</pre>
  <p>To restore these settings, copy the JSON above and use the "Apply Settings" feature (if available).</p>
</body>
</html>`;
      
      const blob = new Blob([html], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `errl-portal-snapshot_${new Date().toISOString().replace(/[:.]/g, '-')}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      // Also export a JSON bundle (easier to paste into defaults in code).
      try {
        const jblob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
        const jurl = URL.createObjectURL(jblob);
        const ja = document.createElement('a');
        ja.href = jurl;
        ja.download = `errl-portal-snapshot_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
        document.body.appendChild(ja);
        ja.click();
        document.body.removeChild(ja);
        URL.revokeObjectURL(jurl);
      } catch(_) {}
    } catch(e) {
      console.warn('HTML snapshot failed', e);
      alert('Export failed. Please check console for details.');
    }
  });
  

  // Export/Import settings bundle (local browser storage)
  const exportBtn = document.getElementById('exportSettingsBtn');
  const importBtn = document.getElementById('importSettingsBtn');
  const importFile = document.getElementById('importSettingsFile');

  function buildBundleFromCurrent(){
    const existing = getBundle();
    const ui = snapshotUiControls();
    const H = window.ErrlHueController;
    const hueLayers = (H && H.layers) ? H.layers : (existing.hue && existing.hue.layers ? existing.hue.layers : {});
    existing.version = Math.max(typeof existing.version === 'number' ? existing.version : 0, PORTAL_LAYOUT_VERSION);
    existing.ui = ui;
    existing.hue = existing.hue || {};
    existing.hue.layers = hueLayers || {};
    // Keep best-effort semantic copies for export/import readability.
    existing.gl = existing.gl || {};
    existing.gl.bubbles = existing.gl.bubbles || {};
    existing.rb = existing.rb || {};
    existing.goo = existing.goo || {};
    existing.nav = existing.nav || {};
    existing.nav.goo = existing.nav.goo || {};
    if (window.errlBubbleLab && typeof window.errlBubbleLab.getConfig === 'function') {
      existing.bubbleLab = window.errlBubbleLab.getConfig();
    }
    if (window.errlNavLab && typeof window.errlNavLab.getConfig === 'function') {
      existing.nav.lab = window.errlNavLab.getConfig();
    }
    if (window.errlSceneControls && typeof window.errlSceneControls.getSceneSettings === 'function') {
      existing.scene = window.errlSceneControls.getSceneSettings();
    }
    return existing;
  }

  function applyBundle(bundle){
    if (!bundle || typeof bundle !== 'object') return;
    // Persist imported bundle explicitly as the user's saved state
    commitBundleToStorage(bundle);
    const b = getBundle();
    // Apply UI immediately
    if (b.ui) applyUiSnapshot(b.ui);
    if (b.rb && window.__errlApplyRbBundle) window.__errlApplyRbBundle(b.rb);
    if (window.__errlApplyBubbleLabBundle) window.__errlApplyBubbleLabBundle(b.bubbleLab || null);
    if (window.__errlApplyNavLabBundle) window.__errlApplyNavLabBundle((b.nav && b.nav.lab) || null);
    if (b.hue && b.hue.layers && window.__errlApplyHueLayers) window.__errlApplyHueLayers(b.hue.layers);
    // Re-apply derived effects from current inputs (import/undo can set many sliders; kicks sync WebGL + nav layout)
    const kick = (id) => { const el = document.getElementById(id); if (el) el.dispatchEvent(new Event('input')); };
    const kickCh = (id) => { const el = document.getElementById(id); if (el) el.dispatchEvent(new Event('change', { bubbles: true })); };
    kick('bgSpeed'); kick('bgDensity'); kick('glAlpha');
    kick('navOrbitSpeed');
    kick('navRadius');
    kick('navOrbSize');
    kick('errlSize');
    kickCh('glOrbsToggle');
    if (window.__errlRefreshNavSkins) window.__errlRefreshNavSkins();
    if (window.__errlApplyCustomBase) window.__errlApplyCustomBase();
    if (window.__errlSyncGlMoodFromBundle) window.__errlSyncGlMoodFromBundle();
    if (window.__errlSyncZenFromBundle) window.__errlSyncZenFromBundle();
    if (window.errlSceneControls && typeof window.errlSceneControls.reloadFromStorage === 'function') {
      window.errlSceneControls.reloadFromStorage();
    }
  }

  function exportSettings(){
    try{
      const bundle = buildBundleFromCurrent();
      const payload = {
        ...bundle,
        meta: {
          exportedAt: new Date().toISOString(),
          uiPrefs: readJson('errl_ui_prefs_v1'),
          comfort: readJson('errl_a11y_comfort_v1'),
          autoZen: localStorage.getItem('errl_auto_zen_v1'),
        }
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `errl-portal-settings_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }catch(e){
      console.warn('Export settings failed', e);
      alert('Export failed. Please check console for details.');
    }
  }

  function requestImport(){
    if (importFile) importFile.click();
  }

  async function handleImportFile(){
    if (!importFile || !importFile.files || !importFile.files[0]) return;
    const file = importFile.files[0];
    try{
      const text = await file.text();
      const obj = JSON.parse(text);
      if (!obj || typeof obj !== 'object') throw new Error('Invalid JSON');
      const v = (typeof obj.version === 'number') ? obj.version : 1;
      if (v < 1 || v > PORTAL_LAYOUT_VERSION) throw new Error('Unsupported settings version: ' + v);
      const rawSlots = Array.isArray(obj.customPresets) ? obj.customPresets.slice(0, 3) : [null, null, null];
      while (rawSlots.length < 3) rawSlots.push(null);
      const bundle = normalizeBundle({
        version: PORTAL_LAYOUT_VERSION,
        ui: (obj.ui && typeof obj.ui === 'object') ? obj.ui : {},
        hue: (obj.hue && typeof obj.hue === 'object') ? obj.hue : { layers: {} },
        gl: (obj.gl && typeof obj.gl === 'object') ? obj.gl : { overlay: {}, bubbles: {} },
        nav: (obj.nav && typeof obj.nav === 'object') ? deepMerge({ goo: {} }, obj.nav) : { goo: {} },
        rb: (obj.rb && typeof obj.rb === 'object') ? obj.rb : {},
        bubbleLab: (obj.bubbleLab && typeof obj.bubbleLab === 'object') ? obj.bubbleLab : undefined,
        goo: (obj.goo && typeof obj.goo === 'object') ? obj.goo : {},
        scene: (obj.scene && typeof obj.scene === 'object') ? obj.scene : undefined,
        customPresets: rawSlots
      });
      applyBundle(bundle);
      try {
        if (obj.meta && obj.meta.uiPrefs && typeof obj.meta.uiPrefs === 'object') {
          localStorage.setItem('errl_ui_prefs_v1', JSON.stringify(obj.meta.uiPrefs));
          window.dispatchEvent(new CustomEvent('errl:ui-prefs-changed', { detail: obj.meta.uiPrefs }));
        }
        if (obj.meta && obj.meta.comfort && typeof obj.meta.comfort === 'object') {
          localStorage.setItem('errl_a11y_comfort_v1', JSON.stringify(obj.meta.comfort));
        }
        if (obj.meta && (obj.meta.autoZen === '0' || obj.meta.autoZen === '1')) {
          localStorage.setItem('errl_auto_zen_v1', obj.meta.autoZen);
          const az = document.getElementById('autoZenToggle');
          if (az) {
            az.checked = obj.meta.autoZen === '1';
            az.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
      } catch (_) {}
      alert('Settings imported.');
    }catch(e){
      console.warn('Import settings failed', e);
      alert('Import failed: ' + (e.message || 'Unknown error'));
    } finally {
      try { importFile.value = ''; } catch(_) {}
    }
  }

  if (exportBtn) exportBtn.addEventListener('click', exportSettings);
  if (importBtn) importBtn.addEventListener('click', requestImport);
  if (importFile) importFile.addEventListener('change', handleImportFile);

  function flashBtn(btn, text, ms = 1600) {
    if (!btn) return;
    const prev = btn.dataset.origLabel || btn.textContent;
    if (!btn.dataset.origLabel) btn.dataset.origLabel = prev;
    btn.textContent = text;
    btn.classList.add('is-flash-ok');
    setTimeout(() => {
      btn.textContent = prev;
      btn.classList.remove('is-flash-ok');
    }, ms);
  }

  function buildShareableDefaultPayload() {
    const raw = JSON.parse(JSON.stringify(buildBundleFromCurrent()));
    if (raw.ui && typeof raw.ui === 'object') {
      delete raw.ui.customBaseDataUrl;
      delete raw.ui.errlPhonePanelSize;
      delete raw.ui.errlPhoneMobileLarge;
      delete raw.ui.portalShowDesignNav;
    }
    delete raw.userCustomized;
    if (raw.nav && raw.nav.skin && typeof raw.nav.skin.url === 'string' && raw.nav.skin.url.length > 8000) {
      raw.nav.skin = { kind: 'proc', url: null, preset: 'proc' };
    }
    if (raw.nav && raw.nav.bubbleSkins && typeof raw.nav.bubbleSkins === 'object') {
      Object.keys(raw.nav.bubbleSkins).forEach((k) => {
        const s = raw.nav.bubbleSkins[k];
        if (s && typeof s.url === 'string' && s.url.length > 8000) delete raw.nav.bubbleSkins[k];
      });
    }
    return raw;
  }

  async function publishCurrentAsSiteDefault(triggerBtn) {
    if (!window.confirm("Publish your current Errl Phone settings as the new global default for visitors who haven't customized their own settings?")) return;
    if (triggerBtn) triggerBtn.disabled = true;
    try {
      const payload = buildShareableDefaultPayload();
      const res = await savePortalSiteDefault(payload);
      if (res.ok) {
        const rec = { id: res.id || 'site_default', payload, updatedAt: res.updatedAt || Date.now() };
        try { sessionStorage.setItem(SITE_DEFAULT_CACHE_KEY, JSON.stringify(rec)); } catch (_) {}
        window.__errlSiteDefaultState = { active: true, updatedAt: rec.updatedAt };
        try { window.dispatchEvent(new CustomEvent('errl:site-default-changed')); } catch (_) {}
        if (defaultsStatusMsg) {
          defaultsStatusMsg.textContent = 'Published global site default.';
          setTimeout(() => { defaultsStatusMsg.textContent = ''; }, 3000);
        }
        flashBtn(triggerBtn, 'Default ✓', 1800);
      } else {
        const msg = res.error || 'Failed to publish site default.';
        if (defaultsStatusMsg) defaultsStatusMsg.textContent = msg;
        try { alert(msg); } catch (_) {}
      }
    } finally {
      if (triggerBtn) triggerBtn.disabled = false;
    }
  }

  const saveDefaultsBtn = document.getElementById('saveDefaultsBtn');
  const resetDefaultsBtn = document.getElementById('resetDefaultsBtn');
  const defaultsStatusMsg = document.getElementById('defaultsStatusMsg');
  const phoneQuickSaveBtn = document.getElementById('phoneQuickSaveBtn');
  const phoneAdminDefaultBtn = document.getElementById('phoneAdminDefaultBtn');
  const devPublishSiteDefaultBtn = document.getElementById('devPublishSiteDefaultBtn');
  const devClearSiteDefaultBtn = document.getElementById('devClearSiteDefaultBtn');
  const devCopyDefaultsJsonBtn = document.getElementById('devCopyDefaultsJsonBtn');

  async function clearGlobalSiteDefault(triggerBtn) {
    if (!window.confirm('Clear the global admin default and revert new visitors to shipped defaults?')) return;
    if (triggerBtn) triggerBtn.disabled = true;
    try {
      const res = await clearPortalSiteDefault();
      if (res.ok) {
        try { sessionStorage.removeItem(SITE_DEFAULT_CACHE_KEY); } catch (_) {}
        window.__errlSiteDefaultState = { active: false, updatedAt: null };
        try { window.dispatchEvent(new CustomEvent('errl:site-default-changed')); } catch (_) {}
        if (defaultsStatusMsg) {
          defaultsStatusMsg.textContent = 'Reverted global default to shipped.';
          setTimeout(() => { defaultsStatusMsg.textContent = ''; }, 3000);
        }
        flashBtn(triggerBtn, 'Cleared ✓', 1600);
      } else if (defaultsStatusMsg) {
        defaultsStatusMsg.textContent = res.error || 'Could not clear global default.';
      }
    } finally {
      if (triggerBtn) triggerBtn.disabled = false;
    }
  }
  window.__errlPublishSiteDefault = publishCurrentAsSiteDefault;
  window.__errlClearSiteDefault = clearGlobalSiteDefault;

  async function saveCurrentSettingsWithOptionalCloud(triggerBtn) {
    try {
      const built = buildBundleFromCurrent();
      built.userCustomized = true;
      commitBundleToStorage(built);
      const snap = getCachedSessionSnapshot();
      if (snap && snap.user && snap.user.username) {
        savePortalState({ settings: getBundle() }).catch(() => {});
      }
      if (defaultsStatusMsg) {
        defaultsStatusMsg.textContent = snap?.user?.username ? 'Saved locally & to cloud.' : 'Saved locally.';
        setTimeout(() => { defaultsStatusMsg.textContent = ''; }, 2400);
      }
      flashBtn(triggerBtn, 'Saved ✓', 1400);
      if (typeof window.__errlRefreshDevStatus === 'function') window.__errlRefreshDevStatus();
    } catch (e) {
      console.warn('Save settings failed', e);
    }
  }

  function syncQuickSaveDirtyUi(dirty) {
    if (!phoneQuickSaveBtn) return;
    const isDirty = Boolean(dirty);
    phoneQuickSaveBtn.classList.toggle('is-dirty', isDirty);
    phoneQuickSaveBtn.title = isDirty
      ? 'Unsaved changes — click Save to keep, or leave page to revert'
      : 'Save settings';
  }
  window.addEventListener('errl:draft-dirty-changed', (ev) => {
    syncQuickSaveDirtyUi(Boolean(ev?.detail?.dirty));
  });
  syncQuickSaveDirtyUi(isBundleDirty());

  if (saveDefaultsBtn) {
    saveDefaultsBtn.addEventListener('click', () => saveCurrentSettingsWithOptionalCloud(saveDefaultsBtn));
  }
  if (phoneQuickSaveBtn) {
    phoneQuickSaveBtn.addEventListener('click', () => saveCurrentSettingsWithOptionalCloud(phoneQuickSaveBtn));
  }
  if (phoneAdminDefaultBtn) {
    phoneAdminDefaultBtn.addEventListener('click', () => publishCurrentAsSiteDefault(phoneAdminDefaultBtn));
  }
  if (devPublishSiteDefaultBtn) {
    devPublishSiteDefaultBtn.addEventListener('click', () => publishCurrentAsSiteDefault(devPublishSiteDefaultBtn));
  }
  if (devClearSiteDefaultBtn) {
    devClearSiteDefaultBtn.addEventListener('click', () => clearGlobalSiteDefault(devClearSiteDefaultBtn));
  }
  if (devCopyDefaultsJsonBtn) {
    devCopyDefaultsJsonBtn.addEventListener('click', async () => {
      try {
        const txt = JSON.stringify(buildShareableDefaultPayload(), null, 2);
        await navigator.clipboard.writeText(txt);
        flashBtn(devCopyDefaultsJsonBtn, 'Copied ✓', 1500);
      } catch (_) {
        if (defaultsStatusMsg) defaultsStatusMsg.textContent = 'Clipboard unavailable.';
      }
    });
  }
  function performFullDefaultsReset() {
    if (!window.confirm('Reset all Errl Phone settings to the shipped Atmospheric default?')) return;
    try { window.__errlPauseAllSliderAnims && window.__errlPauseAllSliderAnims(); } catch (_) {}
    try {
      [
        SETTINGS_KEY,
        'errl_phone_expanded_v1',
        'errl_phone_expanded_pos_v1',
        'errl_phone_size_v1',
        'errl_phone_mobile_large_v1',
        'errl_phone_min',
        'errl_scene_last_preset_v1',
        'errl_nav_skin_pref_v1',
        'errl_portal_last_preset_v1',
        'errl_portal_show_design_nav',
        'errl_ui_prefs_v1',
        'errl_a11y_comfort_v1',
        'errl_auto_zen_v1',
        'errl_debug_flags_v1',
        'errl_debug_dpr',
        'errl_devpanel_snapshot',
        'errl_devpanel_auto',
        'errl_phone_border_fx_v2',
      ].forEach((k) => { try { localStorage.removeItem(k); } catch (_) {} });
      clearStoredUserBundle();
    } catch (_) {}
    try {
      const url = new URL(window.location.href);
      const keepDev = url.searchParams.get('dev');
      url.search = keepDev ? `?dev=${encodeURIComponent(keepDev)}` : '';
      window.location.assign(url.toString());
    } catch (_) {
      window.location.reload();
    }
  }
  window.__errlResetAllToAtmospheric = performFullDefaultsReset;
  if (resetDefaultsBtn) {
    resetDefaultsBtn.addEventListener('click', performFullDefaultsReset);
  }
  const hudResetAllBtn = document.getElementById('hudResetAllDefaultsBtn');
  if (hudResetAllBtn) {
    hudResetAllBtn.addEventListener('click', performFullDefaultsReset);
  }

  // Keep the unified bundle "fresh" as you tweak sliders and record real user changes into Undo/Redo.
  (function autoSyncBundle(){
    const panel = document.getElementById('errlPanel');
    if (!panel) return;
    let t = null;
    const IGNORED_HISTORY_IDS = new Set([
      'hueTarget',
      'navSkinTarget',
      'devLogAutoScroll',
      'customPresetSlot1Name',
      'customPresetSlot2Name',
      'customPresetSlot3Name',
      'phoneLoginId',
      'phoneLoginPw',
      'autoZenToggle',
    ]);
    function commitSync(recordHistory){
      try{
        const before = getLastCommittedJson() || JSON.stringify(getBundle());
        const existing = getBundle();
        existing.ui = { ...(existing.ui || {}), ...snapshotUiControls() };
        try{
          const H = window.ErrlHueController;
          if (H && H.layers){
            existing.hue = existing.hue || {};
            existing.hue.layers = H.layers;
          }
        }catch(_){}
        setBundle(existing);
        const after = JSON.stringify(getBundle());
        if (recordHistory && isHistoryReady() && !window.__errlHistorySkip && !window.__errlAutoTick && after !== before) {
          scheduleHistorySnapshot(before);
        } else if (!recordHistory && isHistoryReady()) {
          setLastCommittedJson(after);
        }
      }catch(_){}
    }
    let pendingRecord = false;
    setFlushAutoSyncNow(() => {
      if (t) {
        clearTimeout(t);
        t = null;
        commitSync(pendingRecord);
        pendingRecord = false;
      }
    });
    function schedule(ev){
      if (window.__errlHistorySkip || window.__errlAutoTick) return;
      const targetId = ev && ev.target && ev.target.id ? String(ev.target.id) : '';
      // File inputs and non-setting view selectors do not push UI snapshot history directly.
      if (ev && ev.target && ev.target.type === 'file') return;
      if (targetId.startsWith('scene')) return;
      if (targetId.startsWith('dev')) return;
      const isUserEvent = !!(ev && ev.isTrusted);
      const shouldRecord = !IGNORED_HISTORY_IDS.has(targetId) && (isHistoryReady() || isUserEvent);
      if (shouldRecord && !isHistoryReady()) {
        markHistoryBaseline();
      }
      if (shouldRecord && !hasPendingPreState()) {
        // Capture pre-change snapshot synchronously so rapid Undo sees the exact prior state.
        const before = getLastCommittedJson() || JSON.stringify(getBundle());
        scheduleHistorySnapshot(before);
      }
      if (t) clearTimeout(t);
      if (ev && ev.type === 'change') {
        t = null;
        pendingRecord = false;
        commitSync(shouldRecord);
        syncHistoryButtons();
        return;
      }
      pendingRecord = pendingRecord || shouldRecord;
      t = setTimeout(() => {
        t = null;
        const rec = pendingRecord;
        pendingRecord = false;
        commitSync(rec);
      }, 120);
    }
    panel.addEventListener('input', schedule, true);
    panel.addEventListener('change', schedule, true);
  })();

  // Global key commands: ignore editable contexts.
  (function globalPhoneKeyCommands(){
    function isEditableTarget(target){
      if (!target || !target.tagName) return false;
      const tag = String(target.tagName).toUpperCase();
      if (target.isContentEditable) return true;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    }
    window.addEventListener('keydown', (e)=>{
      if (e.isComposing || isEditableTarget(e.target)) return;
      // Reserved for non-destructive shortcuts.
    });
  })();
  // ===== Errl Phone UI (tabs, minimize, drag, scroll-to-top) =====
  initPhoneUI({ settingsReady, applyUiSnapshot, getBundle, setBundle, updateBundle, on, clamp });
  const sliderAnimator = createSliderAnimator();
  window.errlSliderAnimator = sliderAnimator;
  window.__errlPauseAllSliderAnims = () => sliderAnimator.pauseAll();
  mountPhoneAnimBar(sliderAnimator, document.getElementById('phoneAnimBar'));
  initBubbleLabControls({ getBundle, updateBundle, animator: sliderAnimator });
  initNavLabControls({ getBundle, updateBundle, animator: sliderAnimator });
  settingsReady.then(() => {
    try {
      const b = getBundle();
      if (b && b.bubbleLab && window.__errlApplyBubbleLabBundle) {
        window.__errlApplyBubbleLabBundle(b.bubbleLab);
      }
      if (b && b.nav && b.nav.lab && window.__errlApplyNavLabBundle) {
        window.__errlApplyNavLabBundle(b.nav.lab);
      }
    } catch (_) {}
  }).catch(() => {});
  initDebugHarness({ on, clamp });
  initTabResets({ settingsReady, applyUiSnapshot, getBundle, setBundle, updateBundle, on, clamp, loadRepoDefaults });

  (function errlIdleStreakLayer(){
    const el = document.getElementById('errlIdleStreak');
    if (!el) return;
    function isReduced(){
      if (document.body && document.body.classList.contains('reduced-motion')) return true;
      try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_){ return false; }
    }
    function playOnce(){
      if (isReduced() || (typeof document.hidden === 'boolean' && document.hidden)) return;
      el.classList.remove('errl-idle-streak--on');
      void el.offsetWidth;
      el.classList.add('errl-idle-streak--on');
    }
    const baseMs = 26000;
    let streakStarted = false;
    function scheduleNext(){
      setTimeout(()=>{
        if (isReduced() || (typeof document.hidden === 'boolean' && document.hidden)) {
          scheduleNext();
          return;
        }
        playOnce();
        scheduleNext();
      }, baseMs + Math.random() * 14000);
    }
    function startIdleStreak(){
      if (streakStarted) return;
      streakStarted = true;
      setTimeout(scheduleNext, 12000 + Math.random() * 8000);
    }
    window.addEventListener('errl:rb-play-engaged', startIdleStreak);
  })();
})();