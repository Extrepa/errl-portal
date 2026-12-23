// Minimal app glue for portal panel → effects wiring
(function(){
  function $(id){ return document.getElementById(id); }

  function on(el, ev, fn){ if (el) el.addEventListener(ev, fn); }
  function clamp(value, min, max){
    if (typeof value !== 'number' || Number.isNaN(value)) return min;
    if (min > max) return value;
    return Math.min(max, Math.max(min, value));
  }

  // ===== Unified settings bundle (single JSON) =====
  // Source of truth key (everything in one place)
  const SETTINGS_KEY = 'errl_portal_settings_v1';
  // Repo defaults (served from public/)
  const DEFAULTS_URL = './apps/landing/config/errl-defaults.json';

  const PHONE_PANEL_SIZE_MIN = 1.1;
  const PHONE_PANEL_SIZE_MAX = 1.65;
  /** Keep in sync with scene/portalVersion.ts and boot-shell.js */
  const PORTAL_LAYOUT_VERSION = 3;

  function normalizeBundle(bundle){
    const b = (bundle && typeof bundle === 'object') ? bundle : {};
    if (typeof b.version !== 'number') b.version = PORTAL_LAYOUT_VERSION;
    if (!b.ui || typeof b.ui !== 'object') b.ui = {};
    if (!b.hue || typeof b.hue !== 'object') b.hue = {};
    if (!b.hue.layers || typeof b.hue.layers !== 'object') b.hue.layers = {};
    if (!b.nav || typeof b.nav !== 'object') b.nav = {};
    if (!b.nav.goo || typeof b.nav.goo !== 'object') b.nav.goo = {};
    if (!b.scene || typeof b.scene !== 'object') {
      b.scene = {
        navRenderMode: 'dom',
        preset: 'atmospheric',
        sculpture: { scrollInfluence: 0.85 },
      };
    } else {
      b.scene.navRenderMode = 'dom';
      if (b.scene.preset === 'metaball') b.scene.preset = 'atmospheric';
      delete b.scene.metaball;
      if (!b.scene.sculpture || typeof b.scene.sculpture !== 'object') {
        b.scene.sculpture = { scrollInfluence: 0.85 };
      } else if (typeof b.scene.sculpture.scrollInfluence !== 'number') {
        b.scene.sculpture.scrollInfluence = 0.85;
      }
    }
    if (!b.customPresets || !Array.isArray(b.customPresets)) b.customPresets = [null, null, null];
    while (b.customPresets.length < 3) b.customPresets.push(null);
    if (b.customPresets.length > 3) b.customPresets = b.customPresets.slice(0, 3);
    if (b.ui.errlPhonePanelSize !== undefined && b.ui.errlPhonePanelSize !== '') {
      const n = parseFloat(String(b.ui.errlPhonePanelSize));
      if (!Number.isFinite(n)) {
        delete b.ui.errlPhonePanelSize;
      } else {
        const c = Math.min(PHONE_PANEL_SIZE_MAX, Math.max(PHONE_PANEL_SIZE_MIN, n));
        b.ui.errlPhonePanelSize = String(c);
      }
    }
    return b;
  }

  function readJson(key){
    try{
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw);
    }catch(_){
      return null;
    }
  }
  function writeJson(key, value){
    try{
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    }catch(_){
      return false;
    }
  }

  function syncCompactFxCookie(bundle){
    try{
      if (typeof document === 'undefined' || !bundle || typeof bundle !== 'object') return;
      const bgHue = bundle.hue && bundle.hue.layers ? bundle.hue.layers.background : null;
      const rbHue = bundle.hue && bundle.hue.layers ? bundle.hue.layers.riseBubbles : null;
      const rb = bundle.rb || {};
      const ui = bundle.ui || {};
      const hueDeg = bgHue && Number.isFinite(Number(bgHue.hue)) ? Math.round(((Number(bgHue.hue) % 360) + 360) % 360) : 0;
      const sat = bgHue && Number.isFinite(Number(bgHue.saturation)) ? Number(bgHue.saturation) : 1;
      const intensity = bgHue && Number.isFinite(Number(bgHue.intensity)) ? Number(bgHue.intensity) : 1;
      const compact = {
        h: hueDeg,
        s: Math.round(Math.max(0, Math.min(2.6, sat)) * 100),
        b: Math.round(100 + (0.05 + 0.25 * intensity) * 10),
        he: bgHue && bgHue.enabled ? 1 : 0,
        vg: ui.bgVignette === '0' || ui.bgVignette === false ? 0 : 1,
        st: ui.bgStars === '0' || ui.bgStars === false ? 0 : 1,
        rb: bundle.flags && bundle.flags.risingBubbles === false ? 0 : 1,
        rbm: typeof rb.interactionMode === 'string' ? rb.interactionMode : 'ambient',
        rbs: Number.isFinite(Number(rb.speed)) ? Number(rb.speed) : 1,
        rbd: Number.isFinite(Number(rb.density)) ? Number(rb.density) : 1,
        rba: Number.isFinite(Number(rb.alpha)) ? Number(rb.alpha) : 0.95,
        rbw: Number.isFinite(Number(rb.wobble)) ? Number(rb.wobble) : 1,
        rbat: rb.attract === false ? 0 : 1,
        rbrip: rb.ripples === false ? 0 : 1,
        rbh: rbHue && rbHue.enabled && Number.isFinite(Number(rbHue.hue)) ? Math.round(((Number(rbHue.hue) % 360) + 360) % 360) : null,
        pr: (bundle.scene && typeof bundle.scene.preset === 'string') ? bundle.scene.preset : 'atmospheric',
      };
      const host = (window.location && window.location.hostname ? window.location.hostname : '').toLowerCase();
      const domainAttr = host === 'errl.wtf' || host.endsWith('.errl.wtf') ? '; Domain=.errl.wtf' : '';
      const secureAttr = window.location && window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = 'errl_fx_v1=' + encodeURIComponent(JSON.stringify(compact)) + '; Path=/; Max-Age=31536000; SameSite=Lax' + domainAttr + secureAttr;
    }catch(_){}
  }

  function getBundle(){
    return normalizeBundle(readJson(SETTINGS_KEY));
  }
  function setBundle(bundle){
    const normalized = normalizeBundle(bundle);
    const ok = writeJson(SETTINGS_KEY, normalized);
    syncCompactFxCookie(normalized);
    try {
      const api = window.errlSceneControls;
      if (api && typeof api.reloadFromStorage === 'function') api.reloadFromStorage();
    } catch (_) {}
    return ok;
  }
  const HISTORY_MAX = 25;
  const historyUndo = [];
  const historyRedo = [];
  let historyDebounce = null;
  let historyPreState = null;
  let historyReady = false;
  let lastCommittedJson = null;
  let flushAutoSyncNow = null;

  function syncHistoryButtons(){
    const undoBtn = $('settingsUndoBtn');
    const redoBtn = $('settingsRedoBtn');
    let hasPending = false;
    if (historyPreState !== null) {
      try {
        hasPending = JSON.stringify(getBundle()) !== historyPreState;
      } catch (_) {
        hasPending = false;
      }
    }
    const canUndo = historyUndo.length > 0 || hasPending;
    const canRedo = historyRedo.length > 0;
    if (undoBtn) {
      undoBtn.disabled = !canUndo;
      undoBtn.setAttribute('aria-disabled', canUndo ? 'false' : 'true');
      undoBtn.title = canUndo ? 'Undo last settings change' : 'Nothing to undo';
    }
    if (redoBtn) {
      redoBtn.disabled = !canRedo;
      redoBtn.setAttribute('aria-disabled', canRedo ? 'false' : 'true');
      redoBtn.title = canRedo ? 'Redo settings change' : 'Nothing to redo';
    }
  }

  function flushPendingHistory(){
    if (typeof flushAutoSyncNow === 'function') {
      try { flushAutoSyncNow(); } catch (_) {}
    }
    if (historyDebounce) {
      clearTimeout(historyDebounce);
      historyDebounce = null;
    }
    if (historyPreState !== null) {
      const cur = JSON.stringify(getBundle());
      if (cur !== historyPreState) {
        historyUndo.push(historyPreState);
        if (historyUndo.length > HISTORY_MAX) historyUndo.shift();
        historyRedo.length = 0;
      }
      lastCommittedJson = cur;
      historyPreState = null;
    }
    syncHistoryButtons();
  }

  function markHistoryBaseline(){
    if (historyDebounce) {
      clearTimeout(historyDebounce);
      historyDebounce = null;
    }
    historyPreState = null;
    lastCommittedJson = JSON.stringify(getBundle());
    historyReady = true;
    syncHistoryButtons();
  }

  function scheduleHistorySnapshot(beforeJson){
    if (window.__errlHistorySkip || window.__errlAutoTick || !historyReady) return;
    if (historyPreState === null) historyPreState = beforeJson;
    historyRedo.length = 0;
    syncHistoryButtons();
    clearTimeout(historyDebounce);
    historyDebounce = setTimeout(() => {
      historyDebounce = null;
      if (historyPreState !== null) {
        const cur = JSON.stringify(getBundle());
        if (cur !== historyPreState) {
          historyUndo.push(historyPreState);
          if (historyUndo.length > HISTORY_MAX) historyUndo.shift();
          historyRedo.length = 0;
        }
        lastCommittedJson = cur;
      }
      historyPreState = null;
      syncHistoryButtons();
    }, 420);
  }

  function recordExternalHistory(beforeJson, afterJson){
    if (window.__errlHistorySkip || window.__errlAutoTick) return;
    if (!historyReady) {
      lastCommittedJson = beforeJson || JSON.stringify(getBundle());
      historyReady = true;
    }
    if (beforeJson && afterJson && beforeJson !== afterJson) {
      scheduleHistorySnapshot(beforeJson);
    }
  }
  window.__errlRecordExternalHistory = recordExternalHistory;

  function updateBundle(mutator){
    const skip = !!window.__errlHistorySkip || !!window.__errlAutoTick || !historyReady;
    const before = skip ? null : (lastCommittedJson || JSON.stringify(getBundle()));
    const bundle = getBundle();
    try{ mutator && mutator(bundle); }catch(_){}
    bundle.version = Math.max(typeof bundle.version === 'number' ? bundle.version : 0, PORTAL_LAYOUT_VERSION);
    setBundle(bundle);
    const after = JSON.stringify(getBundle());
    if (!skip && before != null && after !== before) {
      scheduleHistorySnapshot(before);
    } else if (skip && historyReady) {
      lastCommittedJson = after;
    }
    return bundle;
  }

  function applyRestoredBundle(parsed){
    setBundle(parsed);
    const b = getBundle();
    applyUiSnapshot(b.ui || {});
    if (b.rb && window.__errlApplyRbBundle) window.__errlApplyRbBundle(b.rb);
    if (b.hue && b.hue.layers && window.__errlApplyHueLayers) window.__errlApplyHueLayers(b.hue.layers);
    if (window.__errlRefreshNavSkins) window.__errlRefreshNavSkins();
    if (window.__errlApplyCustomBase) window.__errlApplyCustomBase();
    if (window.__errlSyncGlMoodFromBundle) window.__errlSyncGlMoodFromBundle();
    if (window.__errlSyncZenFromBundle) window.__errlSyncZenFromBundle();
  }

  function settingsUndo(){
    flushPendingHistory();
    if (!historyUndo.length) {
      syncHistoryButtons();
      return false;
    }
    const cur = JSON.stringify(getBundle());
    const prev = historyUndo.pop();
    historyRedo.push(cur);
    try {
      window.__errlHistorySkip = true;
      applyRestoredBundle(JSON.parse(prev));
    } catch (_) {}
    delete window.__errlHistorySkip;
    lastCommittedJson = JSON.stringify(getBundle());
    syncHistoryButtons();
    return true;
  }
  function settingsRedo(){
    flushPendingHistory();
    if (!historyRedo.length) {
      syncHistoryButtons();
      return false;
    }
    const cur = JSON.stringify(getBundle());
    const next = historyRedo.pop();
    historyUndo.push(cur);
    try {
      window.__errlHistorySkip = true;
      applyRestoredBundle(JSON.parse(next));
    } catch (_) {}
    delete window.__errlHistorySkip;
    lastCommittedJson = JSON.stringify(getBundle());
    syncHistoryButtons();
    return true;
  }
  window.__errlSettingsUndo = settingsUndo;
  window.__errlSettingsRedo = settingsRedo;
  on($('settingsUndoBtn'), 'click', () => { settingsUndo(); });
  on($('settingsRedoBtn'), 'click', () => { settingsRedo(); });
  syncHistoryButtons();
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
      if (el.id === 'phoneLoginId' || el.id === 'phoneLoginPw' || el.id === 'autoZenToggle') return;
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

  const BUILTIN_REPO_DEFAULTS = {
    version: 3,
    ui: {
      rbSpeed: '1.03', rbDensity: '1.2', rbScale: '1', rbAlpha: '0.52',
      rbWobble: '0.28', rbFreq: '0.42', rbMin: '14', rbMax: '36',
      rbSizeHz: '0.42', rbJumboPct: '0.33', rbJumboScale: '1.95',
      rbAttract: false, rbAttractIntensity: '0.4', rbRipples: false,
      rbRippleIntensity: '0.8', rbInteractionMode: 'ambient', rbAdvAnimSpeed: '0.10',
      classicGooEnabled: true, classicGooStrength: '0.187', classicGooWobble: '0.432',
      classicGooSpeed: '0.201', classicGooStrengthAuto: true, classicGooWobbleAuto: true,
      classicGooSpeedAuto: true, classicGooAutoSpeed: '0.16', classicGooMouseReact: true,
      navOrbitSpeed: '0.55', navRadius: '1.05', navOrbSize: '1.22',
      navWiggle: '0.57', navFlow: '1.07', navGrip: '0.35', navDrip: '-0.02', navVisc: '0.26',
      glOrbsToggle: false,
      bgSpeed: '0.72', bgDensity: '0.95', glAlpha: '0.85',
      shimmerToggle: false, vignetteToggle: true, glOverlayAlpha: '0.18', glOverlayDX: '24', glOverlayDY: '18',
      errlSize: '1', errlOutlineThickness: '2.5',
      hueTarget: 'nav', hueEnabled: false, hueShift: '0', hueSat: '1', hueInt: '1', hueTimeline: '0',
      audioEnabled: true, audioMaster: '0.4', audioBass: '0.2',
      prefReduce: false, prefContrast: false, prefInvert: false,
      zenModeToggle: false, glMood: 'off', errlPhoneMobileLarge: false, portalShowDesignNav: false
    },
    hue: {
      layers: {
        background: { hue: 0, saturation: 1, intensity: 1, enabled: false },
        riseBubbles: { hue: 0, saturation: 1, intensity: 1, enabled: false },
        nav: { hue: 0, saturation: 1, intensity: 1, enabled: false },
        glOverlay: { hue: 0, saturation: 1, intensity: 1, enabled: false },
        bgBubbles: { hue: 0, saturation: 1, intensity: 1, enabled: false }
      }
    },
    rb: {
      speed: 1.03, density: 1.2, scale: 1, alpha: 0.52, wobble: 0.28, freq: 0.42,
      min: 14, max: 36, sizeHz: 0.42, jumboPct: 0.33, jumboScale: 1.95,
      attract: false, attractIntensity: 0.4, ripples: false, rippleIntensity: 0.8,
      interactionMode: 'ambient'
    },
    gl: { bubbles: { speed: 0.72, density: 0.95, alpha: 0.85 } },
    goo: { auto: { rate: 0.16, strength: true, wobble: true, speed: true }, mouseReactive: true },
    nav: { goo: {}, skin: { kind: 'proc' }, skinMode: 'all', bubbleSkins: {} },
    scene: { navRenderMode: 'dom', preset: 'atmospheric', sculpture: { scrollInfluence: 0.85 } }
  };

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
  const settingsReady = (async function bootstrapSettingsBundle(){
    try{
      let bundle = readJson(SETTINGS_KEY);
      if (!bundle) {
        bundle = buildBundleFromLegacy();
        if (!bundle) {
          const repo = await loadRepoDefaults();
          bundle = bundleFromRepoDefaults(repo);
        }
        if (bundle) setBundle(bundle);

        // Now that we've migrated into the unified key, clear legacy keys so we don't drift.
        [
          'errl_hue_layers','errl_gl_overlay','errl_gl_bubbles','errl_nav_goo_cfg','errl_rb_settings',
          'errl_goo_cfg','errl_ui_defaults','errl_a11y'
        ].forEach((k)=>{ try{ localStorage.removeItem(k); }catch(_){} });
      } else {
        const before = JSON.stringify(bundle);
        normalizeBundle(bundle);
        if (JSON.stringify(bundle) !== before) {
          setBundle(bundle);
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

  // Lightweight audio engine for nav bubble hover pings
  const audioEngine = (function(){
    const Ctor = window.AudioContext || window.webkitAudioContext;
    let ctx = null;
    let masterGain = null;
    let bassFilter = null;
    let enabled = !!$("audioEnabled")?.checked;
    let master = parseFloat($("audioMaster")?.value || '0.4');
    let bass = parseFloat($("audioBass")?.value || '0.2');

    function ensure(){
      if (!enabled || !Ctor) return null;
      if (!ctx){
        try{
          ctx = new Ctor();
          masterGain = ctx.createGain();
          masterGain.gain.value = master;
          bassFilter = ctx.createBiquadFilter();
          bassFilter.type = 'lowshelf';
          bassFilter.frequency.value = 160;
          bassFilter.gain.value = (bass * 24) - 12;
          bassFilter.connect(masterGain);
          masterGain.connect(ctx.destination);
        }catch(e){
          console.warn('AudioContext unavailable', e);
          enabled = false;
          return null;
        }
      }
      if (ctx.state === 'suspended') ctx.resume().catch(()=>{});
      return { ctx, destination: bassFilter || masterGain || ctx.destination };
    }

    return {
      playHover(index){
        const chain = ensure();
        if (!chain) return;
        const { ctx, destination } = chain;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const now = ctx.currentTime;
        osc.type = 'sine';
        osc.frequency.value = 320 + index * 28;
        osc.connect(gain);
        gain.connect(destination);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.05, master * 0.25), now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        osc.start(now);
        osc.stop(now + 0.5);
      },
      playPop(intensity){
        const chain = ensure();
        if (!chain) return;
        const { ctx, destination } = chain;
        const now = ctx.currentTime;
        const gain = ctx.createGain();
        const oscA = ctx.createOscillator();
        const oscB = ctx.createOscillator();
        const level = Math.max(0.03, Math.min(0.2, (master * 0.18) + (Number(intensity) || 0) * 0.02));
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
      setEnabled(on){
        enabled = !!on;
        if (!enabled && ctx && ctx.state !== 'closed'){
          ctx.suspend().catch(()=>{});
        } else if (enabled && ctx){
          ctx.resume().catch(()=>{});
        }
      },
      setMaster(value){
        master = value;
        if (masterGain) masterGain.gain.value = value;
      },
      setBass(value){
        bass = value;
        if (bassFilter) bassFilter.gain.value = (value * 24) - 12;
      }
    };
  })();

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
      if (isReducedMotionUi()) {
        lastTs = timestamp;
        raf = requestAnimationFrame(step);
        return;
      }
      if (!lastTs) {
        lastTs = timestamp;
        raf = requestAnimationFrame(step);
        return;
      }
      // Use fixed timestep for smoother animation (cap at 60fps equivalent)
      const deltaSeconds = Math.min((timestamp - lastTs) / 1000, 1/60);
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

  // Rotate Skins - procedural iridescent SVG orb skins (plus globbed user overrides)
  const userSkinGlob = import.meta.glob('../../../shared/assets/shared/orb-skins/**/*.{png,jpg,jpeg,webp,avif,gif,svg}', {
    eager: true,
    import: 'default',
    query: '?url'
  });
  const userSkins = Object.values(userSkinGlob);
  function makeOrbSkinSvgDataUrl(c1, c2, c3, ringColor){
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><defs><radialGradient id="g" cx="35%" cy="30%" r="72%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.92"/><stop offset="22%" stop-color="${c1}" stop-opacity="0.88"/><stop offset="62%" stop-color="${c2}" stop-opacity="0.72"/><stop offset="100%" stop-color="${c3}" stop-opacity="0.94"/></radialGradient></defs><circle cx="128" cy="128" r="122" fill="url(#g)" stroke="${ringColor}" stroke-width="8"/><ellipse cx="86" cy="76" rx="34" ry="20" transform="rotate(-24 86 76)" fill="#ffffff" fill-opacity="0.48"/><circle cx="176" cy="176" r="18" fill="${c1}" fill-opacity="0.38"/></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }
  const BUILTIN_SKIN_URLS = {
    orb: makeOrbSkinSvgDataUrl('#34e1ff', '#7c4dff', '#0b1024', '#ff34f5'),
    sheetRainbow: makeOrbSkinSvgDataUrl('#00f5ff', '#ff2ef5', '#fbbf24', '#00ff9d'),
    sheetPink: makeOrbSkinSvgDataUrl('#ff7ae5', '#ff2ef5', '#3b0764', '#ffd166'),
    prismMint: makeOrbSkinSvgDataUrl('#00ff9d', '#00f5ff', '#072a38', '#a855f7'),
    solarDrip: makeOrbSkinSvgDataUrl('#fbbf24', '#ff4d94', '#1f0b2e', '#00f5ff'),
    violetGoo: makeOrbSkinSvgDataUrl('#a855f7', '#6366f1', '#090d24', '#34e1ff'),
  };
  const defaultSkins = Object.values(BUILTIN_SKIN_URLS);
  const skinFiles = [...new Set([...userSkins, ...defaultSkins])];
  skinFiles.push(null); // null = procedural fallback
  const NAV_SKIN_KEY = 'errl_nav_skin_pref_v1';
  const NAV_MAX_UPLOAD_BYTES = 1_500_000;
  const NAV_MAX_IMAGE_DIM = 2048;
  const navSkinTarget = $("navSkinTarget");
  const navSkinPreset = $("navSkinPreset");
  const navSkinApply = $("navSkinApply");
  const navSkinUpload = $("navSkinUpload");
  const navSkinReset = $("navSkinReset");
  const navPresetMap = {
    orb: BUILTIN_SKIN_URLS.orb,
    sheetRainbow: BUILTIN_SKIN_URLS.sheetRainbow,
    sheetPink: BUILTIN_SKIN_URLS.sheetPink,
    proc: null
  };

  function resolveLandingAssetUrl(relPath){
    if (!relPath || typeof relPath !== 'string') return null;
    if (/^(data:|https?:|blob:)/i.test(relPath)) return relPath;
    try { return new URL(relPath, import.meta.url).href; }
    catch(_) { return relPath; }
  }

  function clampDataUrlForStorage(url){
    return url && url.length <= 120000 ? url : null;
  }

  function displayUrlForRecord(rec){
    if (!rec || rec.kind === 'proc' || !rec.url) return null;
    const u = String(rec.url);
    return /^(https?:|data:|blob:)/i.test(u) ? u : resolveLandingAssetUrl(u);
  }

  function applySkinToBubbleEl(bubble, displayUrl){
    if (!bubble) return;
    if (!displayUrl) {
      bubble.classList.remove('has-custom-media');
      bubble.style.removeProperty('--navBubbleMedia');
      return;
    }
    bubble.classList.add('has-custom-media');
    bubble.style.setProperty('--navBubbleMedia', `url("${displayUrl}")`);
  }

  function glOrbArgsForRecord(rec){
    if (!rec || rec.kind === 'proc' || !rec.url) return { kind: 'proc', url: null };
    return { kind: 'custom', url: displayUrlForRecord(rec) };
  }

  function syncBackgroundBubbleLayersFromGlobal(displayUrl){
    if (!window.errlGLLoaded || !window.errlGLSetBubblesLayerTexture) return;
    const mode = displayUrl ? 'custom' : 'proc';
    for (let i = 0; i < 6; i++) {
      window.errlGLSetBubblesLayerTexture(i, mode, displayUrl || null);
    }
  }

  function paintNavSkins(){
    const bundle = getBundle();
    const nav = bundle.nav || {};
    const mode = nav.skinMode === 'perBubble' ? 'perBubble' : 'global';
    const domBubbles = Array.from(document.querySelectorAll('.nav-orbit .bubble'));
    const globalSkin = nav.skin && typeof nav.skin === 'object' ? nav.skin : { kind: 'proc', url: null, preset: null };
    const per = (nav.bubbleSkins && typeof nav.bubbleSkins === 'object') ? nav.bubbleSkins : {};

    if (mode === 'global') {
      const disp = displayUrlForRecord(globalSkin);
      syncBackgroundBubbleLayersFromGlobal(disp);
      const orbArgs = glOrbArgsForRecord(globalSkin);
      domBubbles.forEach((bubble) => {
        applySkinToBubbleEl(bubble, disp);
      });
      if (window.errlGLLoaded && window.errlGLSetOrbTexture) {
        const vis = (typeof window.__errlGetVisibleNavBubbles === 'function') ? window.__errlGetVisibleNavBubbles() : domBubbles;
        vis.forEach((bubble, i) => {
          window.errlGLSetOrbTexture(i, orbArgs.kind, orbArgs.url);
        });
      }
    } else {
      syncBackgroundBubbleLayersFromGlobal(null);
      domBubbles.forEach((bubble) => {
        const key = (bubble.getAttribute && bubble.getAttribute('data-nav-bubble-key')) || '';
        const rec = (key && per[key] && typeof per[key] === 'object') ? per[key] : { kind: 'proc', url: null };
        const disp = displayUrlForRecord(rec);
        applySkinToBubbleEl(bubble, disp);
      });
      if (window.errlGLLoaded && window.errlGLSetOrbTexture) {
        const vis = (typeof window.__errlGetVisibleNavBubbles === 'function') ? window.__errlGetVisibleNavBubbles() : domBubbles;
        vis.forEach((bubble, i) => {
          const key = (bubble.getAttribute && bubble.getAttribute('data-nav-bubble-key')) || '';
          const rec = (key && per[key] && typeof per[key] === 'object') ? per[key] : { kind: 'proc', url: null };
          const orbArgs = glOrbArgsForRecord(rec);
          window.errlGLSetOrbTexture(i, orbArgs.kind, orbArgs.url);
        });
      }
    }
  }

  window.__errlRefreshNavSkins = paintNavSkins;
  try {
    window.errlSetDesignNavVisibility = function(visible) {
      writeShowDesignNav(!!visible);
      syncDesignNavFromStorage();
    };
    window.__errlSyncDesignNavFromStorage = syncDesignNavFromStorage;
    syncDesignNavFromStorage();
  } catch (_) {}

  function persistLegacyNavJson(){
    const nav = getBundle().nav || {};
    if (nav.skinMode === 'perBubble') return;
    try { writeJson(NAV_SKIN_KEY, nav.skin || { kind: 'proc', url: null, preset: 'proc' }); } catch(_) {}
  }

  function getNavApplyTargetKey(){
    const v = navSkinTarget && navSkinTarget.value;
    if (!v || v === '__all__') return null;
    return v;
  }

  function skinRecordFromPresetKey(presetKey){
    if (presetKey === 'random') {
      const randomSkin = skinFiles[Math.floor(Math.random() * skinFiles.length)];
      if (!randomSkin) return { kind: 'proc', url: null, preset: 'proc' };
      return { kind: 'custom', url: randomSkin, preset: 'random' };
    }
    const raw = Object.prototype.hasOwnProperty.call(navPresetMap, presetKey) ? navPresetMap[presetKey] : null;
    if (!raw) return { kind: 'proc', url: null, preset: 'proc' };
    return { kind: 'custom', url: raw, preset: presetKey };
  }

  function applyNavPresetOrRandom(presetKey){
    const rec = skinRecordFromPresetKey(presetKey);
    const targetKey = getNavApplyTargetKey();
    if (!targetKey) {
      updateBundle((b)=>{
        b.nav = b.nav || {};
        b.nav.skinMode = 'global';
        b.nav.bubbleSkins = {};
        b.nav.skin = {
          kind: rec.kind,
          url: clampDataUrlForStorage(rec.url),
          preset: rec.preset
        };
      });
    } else {
      updateBundle((b)=>{
        b.nav = b.nav || {};
        b.nav.skinMode = 'perBubble';
        b.nav.bubbleSkins = { ...(b.nav.bubbleSkins || {}) };
        b.nav.bubbleSkins[targetKey] = {
          kind: rec.kind,
          url: clampDataUrlForStorage(rec.url),
          preset: rec.preset
        };
      });
    }
    paintNavSkins();
    persistLegacyNavJson();
  }

  function validateDecodedImageSize(dataUrl, cb){
    const img = new Image();
    img.onload = ()=>{
      const ok = img.naturalWidth <= NAV_MAX_IMAGE_DIM && img.naturalHeight <= NAV_MAX_IMAGE_DIM;
      cb(ok ? null : `Image is too large (${img.naturalWidth}x${img.naturalHeight}). Max side ${NAV_MAX_IMAGE_DIM}px.`);
    };
    img.onerror = ()=>{ cb('Could not read image.'); };
    img.src = dataUrl;
  }

  on($("rotateSkins"), 'click', ()=>{
    window.enableErrlGL && window.enableErrlGL();
    if (skinFiles.length === 0) return;
    if (navSkinPreset) navSkinPreset.value = 'random';
    applyNavPresetOrRandom('random');
  });

  on(navSkinApply, 'click', ()=>{
    if (!navSkinPreset) return;
    const preset = navSkinPreset.value || 'random';
    applyNavPresetOrRandom(preset === 'random' ? 'random' : preset);
  });

  on(navSkinReset, 'click', ()=>{
    const targetKey = getNavApplyTargetKey();
    if (!targetKey) {
      updateBundle((b)=>{
        b.nav = b.nav || {};
        b.nav.skinMode = 'global';
        b.nav.skin = { kind: 'proc', url: null, preset: 'proc' };
        b.nav.bubbleSkins = {};
      });
      try { localStorage.removeItem(NAV_SKIN_KEY); } catch(_) {}
    } else {
      updateBundle((b)=>{
        b.nav = b.nav || {};
        b.nav.skinMode = 'perBubble';
        b.nav.bubbleSkins = { ...(b.nav.bubbleSkins || {}) };
        delete b.nav.bubbleSkins[targetKey];
        if (!Object.keys(b.nav.bubbleSkins).length) {
          b.nav.skinMode = 'global';
          b.nav.skin = { kind: 'proc', url: null, preset: 'proc' };
          b.nav.bubbleSkins = {};
        }
      });
    }
    paintNavSkins();
    persistLegacyNavJson();
    if (navSkinPreset) navSkinPreset.value = 'proc';
    if (navSkinUpload) navSkinUpload.value = '';
  });

  on(navSkinUpload, 'change', ()=>{
    const file = navSkinUpload && navSkinUpload.files && navSkinUpload.files[0];
    if (!file) return;
    if (file.size > NAV_MAX_UPLOAD_BYTES) {
      alert('Image is too large. Please use a file under 1.5MB.');
      navSkinUpload.value = '';
      return;
    }
    if (!/^image\//.test(file.type || '')) {
      alert('Unsupported file type. Please upload an image or GIF.');
      navSkinUpload.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      validateDecodedImageSize(dataUrl, (errMsg)=>{
        if (errMsg) {
          alert(errMsg);
          navSkinUpload.value = '';
          return;
        }
        const targetKey = getNavApplyTargetKey();
        const slot = { kind: 'custom', url: clampDataUrlForStorage(dataUrl), preset: 'upload' };
        if (!targetKey) {
          updateBundle((b)=>{
            b.nav = b.nav || {};
            b.nav.skinMode = 'global';
            b.nav.bubbleSkins = {};
            b.nav.skin = slot;
          });
        } else {
          updateBundle((b)=>{
            b.nav = b.nav || {};
            b.nav.skinMode = 'perBubble';
            b.nav.bubbleSkins = { ...(b.nav.bubbleSkins || {}) };
            b.nav.bubbleSkins[targetKey] = slot;
          });
        }
        paintNavSkins();
        persistLegacyNavJson();
        if (navSkinPreset) navSkinPreset.value = 'random';
      });
    };
    reader.readAsDataURL(file);
  });

  (function loadSavedNavSkin(){
    const bundle = getBundle();
    const nav = bundle.nav || {};
    if (nav.skinMode === 'perBubble' && nav.bubbleSkins && Object.keys(nav.bubbleSkins).length) {
      paintNavSkins();
      return;
    }
    const saved = readJson(NAV_SKIN_KEY);
    const bundled = nav.skin && typeof nav.skin === 'object' ? nav.skin : null;
    const src = bundled && typeof bundled === 'object' ? bundled : saved;
    if (!src || typeof src !== 'object') {
      paintNavSkins();
      return;
    }
    const kind = src.kind === 'proc' ? 'proc' : 'custom';
    const url = (kind === 'custom' && src.url) ? src.url : null;
    updateBundle((b)=>{
      b.nav = b.nav || {};
      b.nav.skinMode = 'global';
      b.nav.bubbleSkins = {};
      b.nav.skin = { kind, url: clampDataUrlForStorage(url), preset: src.preset || null };
    });
    paintNavSkins();
    if (navSkinPreset && src.preset && navSkinPreset.querySelector(`option[value="${src.preset}"]`)) {
      navSkinPreset.value = src.preset;
    }
  })();

  (function mountNavSkinPacks(){
    const strip = document.getElementById('navSkinPackStrip');
    if (!strip) return;
    fetch('./apps/landing/config/nav-skin-packs.json', { cache: 'no-cache' })
      .then((r)=> (r.ok ? r.json() : []))
      .then((list)=>{
        if (!Array.isArray(list)) return;
        strip.innerHTML = '';
        list.forEach((pack)=>{
          if (!pack || !pack.preset) return;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'nav-skin-pack-btn';
          btn.title = pack.label || pack.preset;
          btn.dataset.pack = pack.preset;
          const rel = pack.thumb && String(pack.thumb);
          const thumbSrc = rel ? resolveLandingAssetUrl(rel) : null;
          if (thumbSrc) {
            const img = document.createElement('img');
            img.className = 'nav-skin-pack-thumb';
            img.alt = '';
            img.loading = 'lazy';
            img.src = thumbSrc;
            btn.appendChild(img);
          }
          const lab = document.createElement('span');
          lab.className = 'nav-skin-pack-label';
          lab.textContent = pack.label || pack.preset;
          btn.appendChild(lab);
          btn.addEventListener('click', ()=>{
            if (navSkinPreset) navSkinPreset.value = pack.preset === 'random' ? 'random' : pack.preset;
            applyNavPresetOrRandom(pack.preset === 'random' ? 'random' : pack.preset);
          });
          strip.appendChild(btn);
        });
      })
      .catch(()=>{ try { strip.innerHTML = ''; } catch(_) {} });
  })();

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

  // Quick style presets (clean/epic/trippy)
  (function presets(){
    const PRESET_KEY = 'errl_portal_last_preset_v1';
    const statusEl = $("presetStatus");
    const cleanBtn = $("presetClean");
    const epicBtn = $("presetEpic");
    const trippyBtn = $("presetTrippy");
    const btnMap = { clean: cleanBtn, epic: epicBtn, trippy: trippyBtn };

    function setControlValue(id, value){
      const el = document.getElementById(id);
      if (!el) return;
      if (el.type === 'checkbox') {
        el.checked = !!value;
        el.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        el.value = String(value);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    function markActive(name){
      Object.keys(btnMap).forEach((k)=>{
        const btn = btnMap[k];
        if (!btn) return;
        btn.classList.toggle('active', k === name);
      });
    }
    function setStatus(text){
      if (statusEl) statusEl.textContent = text;
    }
    function applyPreset(name){
      if (!window.confirm('Apply scene preset? This changes multiple systems (Rising Bubbles, Nav, Hue). Use Undo in the panel footer to revert.')) return;
      if (name === 'clean') {
        setControlValue('rbWobble', '0.40');
        setControlValue('rbFreq', '0.55');
        setControlValue('rbAlpha', '0.65');
        setControlValue('navFlow', '0.45');
        setControlValue('navWiggle', '0.30');
        setControlValue('hueEnabled', false);
      } else if (name === 'epic') {
        setControlValue('rbWobble', '1.10');
        setControlValue('rbFreq', '1.05');
        setControlValue('rbAlpha', '0.90');
        setControlValue('navFlow', '1.35');
        setControlValue('navWiggle', '0.72');
        setControlValue('hueEnabled', true);
        setControlValue('hueTarget', 'nav');
        setControlValue('hueInt', '0.75');
      } else if (name === 'trippy') {
        setControlValue('rbWobble', '1.55');
        setControlValue('rbFreq', '1.40');
        setControlValue('rbAlpha', '0.94');
        setControlValue('navFlow', '1.70');
        setControlValue('navWiggle', '0.88');
        setControlValue('hueEnabled', true);
        setControlValue('hueTarget', 'riseBubbles');
        setControlValue('hueInt', '1.00');
        setControlValue('hueSat', '1.60');
      }
      markActive(name);
      setStatus(`Preset applied: ${name[0].toUpperCase()}${name.slice(1)}`);
      try { localStorage.setItem(PRESET_KEY, name); } catch(_) {}
    }

    on(cleanBtn, 'click', ()=> applyPreset('clean'));
    on(epicBtn, 'click', ()=> applyPreset('epic'));
    on(trippyBtn, 'click', ()=> applyPreset('trippy'));
    const last = (() => { try { return localStorage.getItem(PRESET_KEY) || ''; } catch(_) { return ''; } })();
    if (last && btnMap[last]) {
      markActive(last);
      setStatus(`Last preset: ${last[0].toUpperCase()}${last.slice(1)} (tap to re-apply).`);
    }
  })();

  (function customPresetSlots(){
    function captureSnapshot(){
      const H = window.ErrlHueController;
      const hueLayers = (H && H.layers)
        ? JSON.parse(JSON.stringify(H.layers))
        : JSON.parse(JSON.stringify((getBundle().hue && getBundle().hue.layers) || {}));
      const nav = getBundle().nav || {};
      return {
        ui: snapshotUiControls(),
        rb: { ...(getBundle().rb || {}) },
        hue: { layers: hueLayers },
        nav: {
          skinMode: nav.skinMode,
          skin: nav.skin ? { ...nav.skin } : { kind: 'proc', url: null, preset: 'proc' },
          bubbleSkins: JSON.parse(JSON.stringify(nav.bubbleSkins || {})),
          goo: JSON.parse(JSON.stringify(nav.goo || {}))
        }
      };
    }
    function applyHueLayers(layers){
      const H = window.ErrlHueController;
      if (!H || !layers || typeof layers !== 'object') return;
      Object.keys(H.layers).forEach((k)=>{
        const L = layers[k];
        if (!L || typeof L !== 'object') return;
        if (typeof H.setEnabled === 'function') H.setEnabled(!!L.enabled, k);
        if (typeof H.setHue === 'function') H.setHue(+L.hue, k);
        if (typeof H.setSaturation === 'function') H.setSaturation(+L.saturation, k);
        if (typeof H.setIntensity === 'function') H.setIntensity(+L.intensity, k);
      });
      if (typeof H.applyAllCSS === 'function') H.applyAllCSS();
      if (typeof H.persist === 'function') H.persist();
    }
    try { window.__errlApplyHueLayers = applyHueLayers; } catch (_) {}
    function applySnapshot(snap){
      if (!snap) return;
      updateBundle((b)=>{
        if (snap.rb) b.rb = { ...snap.rb };
        if (snap.hue && snap.hue.layers) {
          b.hue = b.hue || {};
          b.hue.layers = JSON.parse(JSON.stringify(snap.hue.layers));
        }
        if (snap.nav) b.nav = deepMerge(b.nav || { goo: {} }, snap.nav);
      });
      if (snap.ui) applyUiSnapshot(snap.ui);
      if (window.__errlApplyRbBundle && snap.rb) window.__errlApplyRbBundle(snap.rb);
      applyHueLayers(snap.hue && snap.hue.layers);
      if (window.__errlRefreshNavSkins) window.__errlRefreshNavSkins();
    }
    function wireSlot(zero){
      const idx = zero + 1;
      const nameEl = document.getElementById(`customPresetSlot${idx}Name`);
      const saveEl = document.getElementById(`customPresetSlot${idx}Save`);
      const applyEl = document.getElementById(`customPresetSlot${idx}Apply`);
      const clearEl = document.getElementById(`customPresetSlot${idx}Clear`);
      if (!saveEl || !applyEl || !clearEl) return;
      on(saveEl, 'click', ()=>{
        const snap = captureSnapshot();
        const label = (nameEl && nameEl.value && String(nameEl.value).trim()) || `Slot ${idx}`;
        updateBundle((b)=>{
          b.customPresets = b.customPresets || [null, null, null];
          b.customPresets[zero] = { name: label, snap };
        });
        if (nameEl) nameEl.value = label;
        const st = document.getElementById('presetStatus');
        if (st) st.textContent = `Saved custom preset: ${label}`;
      });
      on(applyEl, 'click', ()=>{
        if (!window.confirm('Apply custom preset from this slot? This overwrites many panel and effect settings. Use Undo to revert.')) return;
        const b = getBundle();
        const slot = b.customPresets && b.customPresets[zero];
        if (!slot || !slot.snap) {
          const st = document.getElementById('presetStatus');
          if (st) st.textContent = `Slot ${idx} is empty.`;
          return;
        }
        applySnapshot(slot.snap);
        const st = document.getElementById('presetStatus');
        if (st) st.textContent = `Applied custom preset: ${slot.name || ('Slot ' + idx)}`;
      });
      on(clearEl, 'click', ()=>{
        updateBundle((b)=>{
          b.customPresets = b.customPresets || [null, null, null];
          b.customPresets[zero] = null;
        });
        if (nameEl) nameEl.value = '';
        const st = document.getElementById('presetStatus');
        if (st) st.textContent = `Cleared slot ${idx}.`;
      });
    }
    function hydrateNames(){
      const b = getBundle();
      if (!b.customPresets) return;
      for (let i = 0; i < 3; i++) {
        const slot = b.customPresets[i];
        const nameEl = document.getElementById(`customPresetSlot${i + 1}Name`);
        if (nameEl && slot && slot.name) nameEl.value = slot.name;
      }
    }
    wireSlot(0); wireSlot(1); wireSlot(2);
    hydrateNames();
  })();

  (function pinTourBanner(){
    const banner = document.getElementById('pinTourBanner');
    const dismiss = document.getElementById('pinTourDismiss');
    const showBtn = document.getElementById('pinTourShow');
    if (!banner) return;
    banner.hidden = true;
    on(dismiss, 'click', ()=>{ banner.hidden = true; });
    on(showBtn, 'click', ()=>{ banner.hidden = !banner.hidden; });
  })();

  (function glMoodButtons(){
    const buttons = Array.from(document.querySelectorAll('[data-gl-mood]'));
    function setActiveVisual(name){
      buttons.forEach((btn)=>{
        const on = (btn.getAttribute('data-gl-mood') || 'off') === name;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    function applyMood(name, { persist = true, activateGL = true } = {}){
      const mood = ['off', 'calm', 'neon', 'alert'].includes(name) ? name : 'off';
      setActiveVisual(mood);
      if (activateGL && mood !== 'off' && window.enableErrlGL) {
        window.enableErrlGL();
      }
      const tryGL = (attempt)=>{
        if (typeof window.errlGLSetMood === 'function') {
          window.errlGLSetMood(mood);
          return;
        }
        if (attempt > 30) return;
        setTimeout(()=> tryGL(attempt + 1), 120);
      };
      if (mood !== 'off' || window.errlGLLoaded) tryGL(0);
      if (persist) {
        updateBundle((b)=>{
          b.ui = b.ui || {};
          b.ui.glMood = mood;
        });
      }
    }
    buttons.forEach((btn)=>{
      on(btn, 'click', ()=>{
        if (!historyReady) markHistoryBaseline();
        const name = btn.getAttribute('data-gl-mood') || 'off';
        applyMood(name, { persist: true, activateGL: true });
      });
    });
    function syncFromBundle(){
      const saved = (getBundle().ui && getBundle().ui.glMood) || 'off';
      applyMood(String(saved), { persist: false, activateGL: saved !== 'off' });
    }
    window.__errlSyncGlMoodFromBundle = syncFromBundle;
    settingsReady.then(() => syncFromBundle()).catch(() => setActiveVisual('off'));
  })();

  // Zen Mode: hide navigation bubbles to watch Errl and rising bubbles cleanly
  // Plus Idle Auto Zen: on errl.wtf, gently fades the nav & chrome after ~60s of inactivity
  // and brings everything right back on any mouse move, touch, scroll, or keypress.
  (function zenModeControls(){
    const toggle = $("zenModeToggle");
    const autoToggle = $("autoZenToggle");
    const exitBtn = $("errlZenExitBtn");
    const copyBtn = $("zenCopyLinkBtn");
    const statusEl = $("zenModeStatus");
    const AUTO_ZEN_PREF_KEY = 'errl_auto_zen_v1';
    const DEFAULT_AUTO_ZEN_MS = 60000;
    let statusTimer = null;
    let idleTimer = null;
    let lastActivityResetTs = 0;
    let manualZenActive = false;
    let autoZenActive = false;

    function getAutoZenDelayMs(){
      try {
        if (typeof window.__errlAutoZenMs === 'number' && window.__errlAutoZenMs >= 100) {
          return window.__errlAutoZenMs;
        }
        const param = new URLSearchParams(window.location.search).get('autoZenMs');
        if (param) {
          const parsed = Number(param);
          if (Number.isFinite(parsed) && parsed >= 100) return parsed;
        }
      } catch (_) {}
      return DEFAULT_AUTO_ZEN_MS;
    }

    function readAutoZenEnabled(){
      try {
        const raw = localStorage.getItem(AUTO_ZEN_PREF_KEY);
        if (raw === '0' || raw === 'false') return false;
        if (raw === '1' || raw === 'true') return true;
      } catch (_) {}
      return true;
    }

    function isAutoZenEnabled(){
      return autoToggle ? !!autoToggle.checked : readAutoZenEnabled();
    }

    function setZenStatus(msg){
      if (!statusEl) return;
      statusEl.textContent = msg;
      if (statusTimer) clearTimeout(statusTimer);
      if (msg) {
        statusTimer = setTimeout(() => { statusEl.textContent = ''; }, 2800);
      }
    }

    function clearIdleTimer(){
      if (idleTimer) {
        clearTimeout(idleTimer);
        idleTimer = null;
      }
    }

    function canEnterAutoZen(){
      if (!isAutoZenEnabled() || manualZenActive || autoZenActive) return false;
      if (document.hidden) return false;
      const body = document.body;
      if (!body || body.classList.contains('errl-arrival-active')) return false;
      const panel = document.getElementById('errlPanel');
      if (panel && !panel.classList.contains('minimized') && panel.style.display !== 'none') return false;
      const colorizer = document.getElementById('colorizerPhone');
      if (colorizer && colorizer.style.display !== 'none') return false;
      const comfortPanel = document.getElementById('errlComfortPanel');
      try {
        if (comfortPanel && comfortPanel.matches(':popover-open')) return false;
      } catch (_) {}
      return true;
    }

    function scheduleAutoZen(){
      clearIdleTimer();
      if (!isAutoZenEnabled() || manualZenActive || autoZenActive) return;
      idleTimer = setTimeout(() => {
        idleTimer = null;
        if (!canEnterAutoZen()) {
          // User has a panel/overlay open or tab hidden; check again on next idle window.
          scheduleAutoZen();
          return;
        }
        autoZenActive = true;
        applyZenMode(true, { syncUrl: false, isAuto: true });
      }, getAutoZenDelayMs());
    }

    function wakeFromAutoZen(){
      if (!autoZenActive) return;
      autoZenActive = false;
      if (!manualZenActive) {
        applyZenMode(false, { syncUrl: false, isAuto: false });
      } else if (document.body) {
        document.body.classList.remove('errl-zen-auto');
      }
    }

    function applyZenMode(enabled, { syncUrl = false, isAuto = false } = {}){
      const on = !!enabled;
      if (!isAuto) {
        manualZenActive = on;
        if (on) autoZenActive = false;
      }
      if (document.body) {
        document.body.classList.toggle('errl-zen-mode', on);
        document.body.classList.toggle('errl-zen-auto', on && isAuto);
      }
      const orbitFront = document.getElementById('navOrbit');
      const orbitBehind = document.getElementById('navOrbitBehind');
      if (orbitFront) orbitFront.setAttribute('aria-hidden', on ? 'true' : 'false');
      if (orbitBehind) orbitBehind.setAttribute('aria-hidden', on ? 'true' : 'false');
      // Only show the manual exit pill for explicit Zen Mode; Auto Zen wakes on any mouse/key input.
      if (exitBtn) exitBtn.hidden = !(on && !isAuto);
      if (!isAuto && toggle && toggle.checked !== on) toggle.checked = on;

      if (on) {
        clearIdleTimer();
        if (window.errlGLLoaded && typeof window.errlGLShowOrbs === 'function') {
          window.errlGLShowOrbs(false);
        }
      } else {
        const glToggle = $("glOrbsToggle");
        if (glToggle && glToggle.checked && window.errlGLLoaded && typeof window.errlGLShowOrbs === 'function') {
          window.errlGLShowOrbs(true);
        }
        scheduleAutoZen();
      }

      if (syncUrl && !on) {
        try {
          const u = new URL(window.location.href);
          if (u.searchParams.has('zen')) {
            u.searchParams.delete('zen');
            window.history.replaceState({}, '', u.pathname + u.search + u.hash);
          }
        } catch (_) {}
      }
    }

    if (autoToggle) {
      autoToggle.checked = readAutoZenEnabled();
      on(autoToggle, 'change', () => {
        const enabled = !!autoToggle.checked;
        try { localStorage.setItem(AUTO_ZEN_PREF_KEY, enabled ? '1' : '0'); } catch (_) {}
        if (!enabled) {
          clearIdleTimer();
          wakeFromAutoZen();
          setZenStatus('Auto Zen paused.');
        } else {
          scheduleAutoZen();
          setZenStatus('Auto Zen on (~60s idle).');
        }
      });
    }

    function handleUserActivity(){
      if (autoZenActive) {
        wakeFromAutoZen();
        lastActivityResetTs = Date.now();
        return;
      }
      const now = Date.now();
      if (now - lastActivityResetTs < 250) return;
      lastActivityResetTs = now;
      scheduleAutoZen();
    }

    ['pointermove', 'mousemove', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((evt) => {
      window.addEventListener(evt, handleUserActivity, { passive: true });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        clearIdleTimer();
      } else if (!manualZenActive && !autoZenActive) {
        scheduleAutoZen();
      }
    });

    window.errlSetZenMode = (enabled) => {
      applyZenMode(!!enabled, { syncUrl: !enabled });
      updateBundle((b) => {
        b.ui = b.ui || {};
        b.ui.zenModeToggle = !!enabled;
      });
    };
    window.__errlSyncZenFromBundle = () => {
      const saved = !!(getBundle().ui && getBundle().ui.zenModeToggle);
      applyZenMode(saved, { syncUrl: !saved });
    };

    on(toggle, 'change', () => {
      const syncUrl = !window.__errlHistorySkip && !toggle.checked;
      applyZenMode(!!toggle.checked, { syncUrl });
    });

    on(exitBtn, 'click', () => {
      if (!historyReady) markHistoryBaseline();
      if (toggle) {
        toggle.checked = false;
        toggle.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        applyZenMode(false, { syncUrl: true });
      }
      updateBundle((b) => {
        b.ui = b.ui || {};
        b.ui.zenModeToggle = false;
      });
    });

    on(copyBtn, 'click', async () => {
      const url = `${window.location.origin}${window.location.pathname}?zen=1`;
      try {
        await navigator.clipboard.writeText(url);
        setZenStatus('Copied ?zen=1 link.');
      } catch (_) {
        setZenStatus('Add ?zen=1 to the page URL.');
      }
    });

    window.addEventListener('keydown', (e) => {
      if (!e || e.key !== 'Escape') return;
      if (!document.body || !document.body.classList.contains('errl-zen-mode')) return;
      const colorizer = document.getElementById('colorizerPhone');
      if (colorizer && colorizer.style.display !== 'none') return;
      const tag = e.target && e.target.tagName ? String(e.target.tagName).toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      if (autoZenActive) {
        wakeFromAutoZen();
      } else if (exitBtn) {
        exitBtn.click();
      } else {
        applyZenMode(false, { syncUrl: true });
      }
    });

    const bootZen = !!(window.__errlBootShell && window.__errlBootShell.zenMode);
    applyZenMode(bootZen, { syncUrl: false });
  })();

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
      if (!historyReady) markHistoryBaseline();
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
      setTimeout(() => {
        if (!historyReady) markHistoryBaseline();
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

  // Accessibility toggles (synced between Errl Phone HUD, always-visible Comfort popover, OS prefers-reduced-motion, and Forum Vibe Invert)
  (function a11y(){
    const COMFORT_KEY = 'errl_a11y_comfort_v1';
    const UI_PREFS_KEY = 'errl_ui_prefs_v1';
    const body = document.body;
    const root = document.documentElement;
    const reduce = document.getElementById('prefReduce');
    const contrast = document.getElementById('prefContrast');
    const invert = document.getElementById('prefInvert');
    const comfortTrigger = document.getElementById('errlComfortTrigger');
    const comfortPanel = document.getElementById('errlComfortPanel');
    const comfortClose = document.getElementById('errlComfortClose');
    const comfortReduce = document.getElementById('comfortReduce');
    const comfortContrast = document.getElementById('comfortContrast');
    const comfortInvert = document.getElementById('comfortInvert');
    const comfortReset = document.getElementById('comfortResetDefaults');
    const comfortStatus = document.getElementById('comfortLiveStatus');

    const mqReduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

    function readComfort(){
      try {
        const raw = localStorage.getItem(COMFORT_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        return parsed && typeof parsed === 'object' ? parsed : {};
      } catch (_) { return {}; }
    }
    function writeComfort(patch){
      try {
        const next = { ...readComfort(), ...patch };
        localStorage.setItem(COMFORT_KEY, JSON.stringify(next));
      } catch (_) {}
    }
    function readVibeInvert(){
      try {
        const raw = localStorage.getItem(UI_PREFS_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        return !!(parsed && parsed.invertColors);
      } catch (_) { return false; }
    }
    function syncVibeInvert(inv){
      try {
        const raw = localStorage.getItem(UI_PREFS_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        if (!!parsed.invertColors !== !!inv) {
          parsed.invertColors = !!inv;
          localStorage.setItem(UI_PREFS_KEY, JSON.stringify(parsed));
          window.dispatchEvent(new CustomEvent('errl:ui-prefs-changed', { detail: parsed }));
        }
      } catch (_) {}
    }

    let comfortStatusTimer = null;
    function announce(msg){
      if (!comfortStatus || !msg) return;
      comfortStatus.textContent = msg;
      comfortStatus.hidden = false;
      if (comfortStatusTimer) clearTimeout(comfortStatusTimer);
      comfortStatusTimer = setTimeout(() => {
        comfortStatus.textContent = '';
        comfortStatus.hidden = true;
      }, 2600);
    }

    function applyState({ rm, hc, inv, persist = false, announcement = '' }){
      body.classList.toggle('reduced-motion', !!rm);
      setMotionMultiplier(rm ? MOTION.reduced : MOTION.base);
      body.classList.toggle('high-contrast', !!hc);
      root.setAttribute('data-errl-contrast', hc ? 'true' : 'false');
      // Use unified data-ui-invert on <html> so Phone HUD, Comfort popover, and Vibe Invert never double-invert.
      body.classList.remove('invert-colors');
      root.setAttribute('data-ui-invert', inv ? 'true' : 'false');

      if (reduce) reduce.checked = !!rm;
      if (comfortReduce) comfortReduce.checked = !!rm;
      if (contrast) contrast.checked = !!hc;
      if (comfortContrast) comfortContrast.checked = !!hc;
      if (invert) invert.checked = !!inv;
      if (comfortInvert) comfortInvert.checked = !!inv;
      if (comfortTrigger) {
        comfortTrigger.classList.toggle('is-active', !!(rm || hc || inv));
      }

      if (persist) {
        writeComfort({ reduce: !!rm, contrast: !!hc, invert: !!inv });
        syncVibeInvert(!!inv);
      }
      if (announcement) announce(announcement);
      try {
        window.dispatchEvent(new CustomEvent('errl:a11y-changed', { detail: { reduce: !!rm, contrast: !!hc, invert: !!inv } }));
      } catch (_) {}
    }

    const stored = readComfort();
    const initialRm = typeof stored.reduce === 'boolean' ? stored.reduce : !!(mqReduce && mqReduce.matches);
    const initialHc = typeof stored.contrast === 'boolean' ? stored.contrast : !!contrast?.checked;
    const initialInv = typeof stored.invert === 'boolean' ? stored.invert : (readVibeInvert() || !!invert?.checked);
    applyState({ rm: initialRm, hc: initialHc, inv: initialInv, persist: false });

    function onChangeFrom(src){
      const rm = src === comfortReduce ? !!comfortReduce.checked : !!reduce?.checked;
      const hc = src === comfortContrast ? !!comfortContrast.checked : !!contrast?.checked;
      const inv = src === comfortInvert ? !!comfortInvert.checked : !!invert?.checked;
      // Never announce during programmatic boot/snapshot hydration (avoids stray "Normal colors restored." on load).
      const silent = !!window.__errlHistorySkip;
      const msg = silent ? '' : (
        (src === reduce || src === comfortReduce) ? (rm ? 'Motion paused / reduced.' : 'Motion resumed.') :
        (src === contrast || src === comfortContrast) ? (hc ? 'High contrast enabled.' : 'High contrast disabled.') :
        (inv ? 'Colors inverted.' : 'Normal colors restored.')
      );
      applyState({ rm, hc, inv, persist: !silent, announcement: msg });
    }

    [reduce, contrast, invert, comfortReduce, comfortContrast, comfortInvert].forEach((el) => {
      if (el) el.addEventListener('change', () => onChangeFrom(el));
    });

    // Sync when Vibe Invert changes from Errl Phone Profile Strip or Browse Drawer
    window.addEventListener('errl:ui-prefs-changed', () => {
      const inv = readVibeInvert();
      const currentInv = root.getAttribute('data-ui-invert') === 'true';
      if (inv !== currentInv || (invert && invert.checked !== inv) || (comfortInvert && comfortInvert.checked !== inv)) {
        applyState({
          rm: !!reduce?.checked,
          hc: !!contrast?.checked,
          inv,
          persist: false,
        });
        writeComfort({ invert: inv });
      }
    });

    // Follow OS prefers-reduced-motion changes unless the user explicitly saved a preference
    if (mqReduce && typeof mqReduce.addEventListener === 'function') {
      mqReduce.addEventListener('change', (ev) => {
        const cur = readComfort();
        if (typeof cur.reduce === 'boolean') return;
        applyState({
          rm: !!ev.matches,
          hc: !!contrast?.checked,
          inv: !!invert?.checked,
          persist: false,
          announcement: ev.matches ? 'Reduced motion enabled from system setting.' : 'System reduced motion disabled.',
        });
      });
    }

    // Native Popover state sync + progressive fallback when browser lacks Popover API
    if (comfortTrigger && comfortPanel) {
      const hasNativePopover = Object.hasOwn(HTMLElement.prototype, 'popover');
      if (hasNativePopover) {
        comfortPanel.addEventListener('toggle', (ev) => {
          const isOpen = ev.newState === 'open';
          comfortTrigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });
      } else {
        comfortTrigger.addEventListener('click', () => {
          const next = !comfortPanel.classList.contains('is-open');
          comfortPanel.classList.toggle('is-open', next);
          comfortTrigger.setAttribute('aria-expanded', next ? 'true' : 'false');
        });
        if (comfortClose) {
          comfortClose.addEventListener('click', () => {
            comfortPanel.classList.remove('is-open');
            comfortTrigger.setAttribute('aria-expanded', 'false');
            comfortTrigger.focus();
          });
        }
        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape' && comfortPanel.classList.contains('is-open')) {
            comfortPanel.classList.remove('is-open');
            comfortTrigger.setAttribute('aria-expanded', 'false');
            comfortTrigger.focus();
          }
        });
      }
    }

    if (comfortReset) {
      comfortReset.addEventListener('click', () => {
        if (typeof window.__errlResetAllToAtmospheric === 'function') {
          window.__errlResetAllToAtmospheric();
        }
      });
    }

    const comfortOpenPhoneBtn = document.getElementById('comfortOpenPhoneSettings');
    if (comfortOpenPhoneBtn) {
      comfortOpenPhoneBtn.addEventListener('click', () => {
        try {
          if (comfortPanel && typeof comfortPanel.hidePopover === 'function' && comfortPanel.matches(':popover-open')) {
            comfortPanel.hidePopover();
          } else if (comfortPanel) {
            comfortPanel.classList.remove('is-open');
            comfortTrigger?.setAttribute('aria-expanded', 'false');
          }
        } catch (_) {}
        try {
          if (typeof window.__errlOpenPhoneToHudA11y === 'function') {
            window.__errlOpenPhoneToHudA11y();
          }
        } catch (_) {}
      });
    }

    // Global keyboard shortcut: Alt+M toggles Pause / Reduce Motion from anywhere
    window.addEventListener('keydown', (e) => {
      if (e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey && (e.key === 'm' || e.key === 'M')) {
        const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        e.preventDefault();
        const nextRm = !(reduce ? reduce.checked : body.classList.contains('reduced-motion'));
        applyState({
          rm: nextRm,
          hc: !!contrast?.checked,
          inv: !!invert?.checked,
          persist: true,
          announcement: nextRm ? 'Motion paused / reduced (Alt+M).' : 'Motion resumed (Alt+M).',
        });
      }
    });
  })();
  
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

  on($("snapshotPngBtn"), 'click', async ()=>{
    const btn = $("snapshotPngBtn");
    if (!btn) return;
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Rendering…';
    try {
      window.enableErrlGL && window.enableErrlGL();
      let dataUrl = window.errlGLScreenshot ? window.errlGLScreenshot() : null;
      if (!dataUrl){
        const html2canvas = await ensureHtml2Canvas();
        if (!html2canvas) throw new Error('html2canvas unavailable (offline?)');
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
        settings.bundle = getBundle();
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
    return existing;
  }

  function applyBundle(bundle){
    if (!bundle || typeof bundle !== 'object') return;
    // Persist unified bundle
    setBundle(bundle);
    // Apply UI immediately
    if (bundle.ui) applyUiSnapshot(bundle.ui);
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

  const saveDefaultsBtn = document.getElementById('saveDefaultsBtn');
  const resetDefaultsBtn = document.getElementById('resetDefaultsBtn');
  const defaultsStatusMsg = document.getElementById('defaultsStatusMsg');
  if (saveDefaultsBtn) {
    saveDefaultsBtn.addEventListener('click', () => {
      try {
        setBundle(buildBundleFromCurrent());
        if (defaultsStatusMsg) {
          defaultsStatusMsg.textContent = 'Saved.';
          setTimeout(() => { defaultsStatusMsg.textContent = ''; }, 2400);
        }
      } catch (e) {
        console.warn('Save defaults failed', e);
      }
    });
  }
  function performFullDefaultsReset() {
    if (!window.confirm('Reset all Errl Phone settings to the shipped Atmospheric default?')) return;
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
      ].forEach((k) => { try { localStorage.removeItem(k); } catch (_) {} });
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
        const before = lastCommittedJson || JSON.stringify(getBundle());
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
        if (recordHistory && historyReady && !window.__errlHistorySkip && !window.__errlAutoTick && after !== before) {
          scheduleHistorySnapshot(before);
        } else if (!recordHistory && historyReady) {
          lastCommittedJson = after;
        }
      }catch(_){}
    }
    let pendingRecord = false;
    flushAutoSyncNow = () => {
      if (t) {
        clearTimeout(t);
        t = null;
        commitSync(pendingRecord);
        pendingRecord = false;
      }
    };
    function schedule(ev){
      if (window.__errlHistorySkip || window.__errlAutoTick) return;
      const targetId = ev && ev.target && ev.target.id ? String(ev.target.id) : '';
      // File inputs and non-setting view selectors do not push UI snapshot history directly.
      if (ev && ev.target && ev.target.type === 'file') return;
      if (targetId.startsWith('scene')) return;
      const isUserEvent = !!(ev && ev.isTrusted);
      const shouldRecord = !IGNORED_HISTORY_IDS.has(targetId) && (historyReady || isUserEvent);
      if (shouldRecord && !historyReady) {
        markHistoryBaseline();
      }
      if (shouldRecord && historyPreState === null) {
        // Capture pre-change snapshot synchronously so rapid Undo sees the exact prior state.
        const before = lastCommittedJson || JSON.stringify(getBundle());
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
  (function phoneUI(){
    const panel = document.getElementById('errlPanel');
    if (!panel) return;
    // Initialize: ALWAYS start minimized and docked in the bottom-right corner.
    // Clear stale inline position/scale from previous sessions before first paint.
    try { localStorage.removeItem('errl_phone_min'); } catch(_) {}
    panel.classList.remove('expanded');
    panel.classList.add('minimized');
    panel.setAttribute('aria-expanded', 'false');
    panel.setAttribute('role', 'button');
    panel.setAttribute('tabindex', '0');
    panel.style.removeProperty('--phone-user-scale');
    panel.style.left = 'auto';
    panel.style.top = 'auto';
    panel.style.right = 'calc(10px + env(safe-area-inset-right, 0px))';
    panel.style.bottom = 'calc(10px + env(safe-area-inset-bottom, 0px))';
    
    const tabsWrap = document.getElementById('panelTabs');
    const minBtn = null;
    const closeBtn = document.getElementById('phone-close-button');
    const expandBtn = document.getElementById('phone-expand-button');
    const vibeBar = document.getElementById('phone-vibe-bar');
    const sections = Array.from(panel.querySelectorAll('.panel-section'));
    const toTop = document.getElementById('panelScrollTop');
    const contentWrapper = panel.querySelector('.panel-content-wrapper');
    const TAB_DISPLAY_LABELS = {
      home: 'Home',
      hud: 'HUD',
      errl: 'Errl',
      pin: 'Pin',
      nav: 'Navigation',
      scene: 'Scene',
      rb: 'Bubbles',
      glb: 'GL Particles',
      bg: 'Background',
      dev: 'Developer',
      hue: 'Color',
    };
    const TAB_HELP_SUMMARIES = {
      home: 'Welcome guide and quick portal controls.',
      hud: 'Zen mode, panel size, audio, accessibility, and site style.',
      errl: 'Character scale, goo wobble, and WebGL body effects.',
      pin: 'Pin widget editor and home SVG tools.',
      nav: 'Orbiting menu bubbles, spacing, and bubble skins.',
      scene: 'One-click presets, intro preview, and scroll orbit.',
      rb: 'Floating bubbles, interaction modes, and motion.',
      glb: 'Background WebGL particle layer behind the scene.',
      bg: 'Starfield, shimmer, vignette, and custom backdrop.',
      dev: 'Admin tools, saved defaults, and session logs.',
      hue: 'Per-layer hue, saturation, and color animation.',
    };
    const PHONE_SIZE_KEY = 'errl_phone_size_v1';
    const PHONE_SCALE_MIN = 1.1;
    const PHONE_SCALE_MAX = 1.65;
    const MOBILE_LARGE_KEY = 'errl_phone_mobile_large_v1';
    const sizeInput = $('errlPhonePanelSize');
    const mobileLargeCb = $('errlPhoneMobileLarge');

    function formatPhoneSizeLabel(scaleNum, isCustom = false) {
      if (isCustom) return 'Custom';
      if (scaleNum < 1.24) return 'Compact';
      if (scaleNum <= 1.44) return 'Default';
      return 'Large';
    }

    function normalizeStoredPhoneSize(raw) {
      const t = String(raw ?? '').trim();
      if (t === '0') return '1.15';
      if (t === '2') return '1.5';
      const n = parseFloat(t);
      if (!Number.isFinite(n)) return '1.35';
      return String(clamp(n, PHONE_SCALE_MIN, PHONE_SCALE_MAX));
    }

    function computeDefaultPhoneScale() {
      const vw = window.innerWidth || document.documentElement.clientWidth || 1200;
      const vh = window.innerHeight || document.documentElement.clientHeight || 800;
      const baseW = 200;
      const baseH = 320;
      const byW = (vw * 0.42) / baseW;
      const byH = (vh * 0.52) / baseH;
      let s = Math.min(byW, byH);
      s = clamp(s, 1, 1.35);
      if (vw < 768) s = Math.min(s, 1.15);
      return String(clamp(s, PHONE_SCALE_MIN, PHONE_SCALE_MAX));
    }

    function applyDefaultPhoneScaleIfNeeded() {
      if (!sizeInput || !panel || panel.classList.contains('minimized')) return;
      try {
        const b = getBundle();
        if (b && b.ui && b.ui.errlPhonePanelSize !== undefined && b.ui.errlPhonePanelSize !== '') return;
        if (localStorage.getItem(PHONE_SIZE_KEY) != null) return;
      } catch (_) {}
      const def = computeDefaultPhoneScale();
      sizeInput.value = def;
      syncPhoneUserScale(false);
    }

    function syncPhoneUserScale(persist = true) {
      if (!sizeInput || !panel) return;
      const normalizedStr = normalizeStoredPhoneSize(sizeInput.value);
      if (sizeInput.value !== normalizedStr) sizeInput.value = normalizedStr;
      let s = parseFloat(normalizedStr);
      if (!Number.isFinite(s)) s = 1;
      s = clamp(s, PHONE_SCALE_MIN, PHONE_SCALE_MAX);
      const normalized = String(s);
      if (sizeInput.value !== normalized) sizeInput.value = normalized;
      if (panel.classList.contains('minimized')) {
        try { panel.style.removeProperty('--phone-user-scale'); } catch (_) {}
      } else {
        panel.style.setProperty('--phone-user-scale', normalized);
      }
      const lab = $('errlPhonePanelSizeLabel');
      if (lab) lab.textContent = formatPhoneSizeLabel(s, panel.classList.contains('is-custom-sized'));
      sizeInput.setAttribute('aria-valuenow', normalized);
      if (persist) {
        sizeInput.dataset.userSet = '1';
        try { localStorage.setItem(PHONE_SIZE_KEY, normalized); } catch (_) {}
      }
    }
    on(sizeInput, 'input', () => syncPhoneUserScale(true));
    on(sizeInput, 'change', () => syncPhoneUserScale(true));
    syncPhoneUserScale(false);

    function syncMobileLargePanel() {
      if (!panel || !mobileLargeCb) return;
      panel.classList.toggle('errl-panel--mobile-sheet', !!mobileLargeCb.checked);
      try { localStorage.setItem(MOBILE_LARGE_KEY, mobileLargeCb.checked ? '1' : '0'); } catch (_) {}
    }
    if (mobileLargeCb) {
      on(mobileLargeCb, 'change', syncMobileLargePanel);
      on(mobileLargeCb, 'input', syncMobileLargePanel);
      syncMobileLargePanel();
    }

    settingsReady
      .then(() => {
        try {
          const b = getBundle();
          if (b && b.ui && b.ui.errlPhonePanelSize !== undefined && b.ui.errlPhonePanelSize !== '') {
            /* bundle owns phone size */
          } else {
            const leg = localStorage.getItem(PHONE_SIZE_KEY);
            if (leg != null && sizeInput) {
              sizeInput.value = normalizeStoredPhoneSize(leg);
              sizeInput.dispatchEvent(new Event('input', { bubbles: true }));
            }
          }
          if (!(b && b.ui && b.ui.errlPhoneMobileLarge !== undefined && String(b.ui.errlPhoneMobileLarge) !== '')) {
            const legM = localStorage.getItem(MOBILE_LARGE_KEY);
            if (legM != null && mobileLargeCb) {
              mobileLargeCb.checked = legM === '1';
              syncMobileLargePanel();
            }
          }
        } catch (_) {}
        requestAnimationFrame(() => recoverCorruptedPanelSize(true));
      })
      .catch(() => {});

    const EXPANDED_KEY = 'errl_phone_expanded_v1';
    const POS_KEY = 'errl_phone_expanded_pos_v1';
    let expanded = false;
    let dragging = false;
    let dragPid = null;
    let dragSX = 0, dragSY = 0, startLeft = 0, startTop = 0;

    // This panel should never restore to a floating position on new page loads.
    try {
      localStorage.setItem(EXPANDED_KEY, '0');
      localStorage.removeItem(POS_KEY);
    } catch (_) {}

    function lockPanelToBottomRight() {
      panel.classList.remove('expanded');
      panel.style.left = 'auto';
      panel.style.top = 'auto';
      panel.style.right = 'calc(10px + env(safe-area-inset-right, 0px))';
      panel.style.bottom = 'calc(10px + env(safe-area-inset-bottom, 0px))';
    }

    function enforcePanelInViewport(margin){
      const m = (typeof margin === 'number') ? margin : 10;
      const vw = window.innerWidth || document.documentElement.clientWidth || 1200;
      const vh = window.innerHeight || document.documentElement.clientHeight || 800;
      const r = panel.getBoundingClientRect();
      if (!r || !Number.isFinite(r.width) || !Number.isFinite(r.height)) return;
      const left = Math.max(m, Math.min(r.left, vw - r.width - m));
      const top = Math.max(m, Math.min(r.top, vh - r.height - m));
      panel.style.left = Math.round(left) + 'px';
      panel.style.top = Math.round(top) + 'px';
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
    }

    function undockFromCorner(){
      // Convert current corner-locked position into explicit left/top so dragging works.
      const r = panel.getBoundingClientRect();
      panel.style.left = Math.round(r.left) + 'px';
      panel.style.top = Math.round(r.top) + 'px';
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
    }

    const PHONE_ICON_UNDOCK =
      '<svg class="phone-expand-icon" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">' +
      '<path d="M8 2v12M2 8h12M6 4L8 2l2 2M6 12l2 2 2-2M4 6L2 8l2 2M12 6l2 2-2 2" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';
    const PHONE_ICON_MOVE =
      '<svg class="phone-expand-icon" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">' +
      '<path d="M8 1.8v12.4M1.8 8h12.4M6 3.8L8 1.8l2 2M6 12.2L8 14.2l2-2M3.8 6L1.8 8l2 2M12.2 6L14.2 8l-2 2" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';

    function applyExpandedState(){
      panel.classList.toggle('expanded', expanded);
      if (expandBtn) {
        expandBtn.innerHTML = expanded ? PHONE_ICON_MOVE : PHONE_ICON_UNDOCK;
        expandBtn.title = expanded
          ? 'Drag to move anywhere · Click to dock back in corner'
          : 'Undock & move phone freely';
        expandBtn.setAttribute(
          'aria-label',
          expanded
            ? 'Move Errl Phone freely (drag) or click to dock back in corner'
            : 'Undock Errl Phone to move freely'
        );
      }
      if (!expanded) {
        // Back to docked behavior.
        try { localStorage.setItem(EXPANDED_KEY, '0'); } catch(_) {}
        lockPanelToBottomRight();
        return;
      }
      try { localStorage.setItem(EXPANDED_KEY, '1'); } catch(_) {}
      undockFromCorner();
      enforcePanelInViewport(10);
    }

    function refreshDevEcosystemStatus() {
      const el = document.getElementById('devEcosystemStatus');
      if (!el) return;
      const modeNames = { '0': 'Rainbow', '1': 'Mono', '2': 'Neon' };
      const colorMode = document.documentElement.getAttribute('data-ui-color-mode') || '0';
      const invertOn = document.documentElement.getAttribute('data-ui-invert') === 'true';
      const autoZenOn = !!document.getElementById('autoZenToggle')?.checked;
      const glLoaded = !!window.errlGLLoaded;
      let sessionLabel = 'Guest';
      try {
        const cached = sessionStorage.getItem('errl_forum_session_cache_v1');
        const parsed = cached ? JSON.parse(cached) : null;
        if (parsed && parsed.user && parsed.user.username) {
          sessionLabel = '@' + parsed.user.username + ' (' + (parsed.user.role || 'member') + ')';
        }
      } catch (_) {}
      const hasLocalBundle = !!localStorage.getItem(SETTINGS_KEY);
      const rows = [
        ['Account', sessionLabel],
        ['Site style', (modeNames[colorMode] || 'Rainbow') + (invertOn ? ' · Inverted' : '')],
        ['WebGL layer', glLoaded ? 'Active' : 'Dormant (DOM)'],
        ['Auto Zen', autoZenOn ? 'On (~60s idle)' : 'Off'],
        ['Local bundle', hasLocalBundle ? ('v' + PORTAL_LAYOUT_VERSION + ' saved') : 'Shipped default'],
      ];
      el.innerHTML = rows
        .map(([k, v]) => `<div style="display:flex;justify-content:space-between;gap:8px;"><span style="opacity:.7">${k}</span><span>${String(v).replace(/</g, '&lt;')}</span></div>`)
        .join('');
    }
    window.addEventListener('errl:session-changed', refreshDevEcosystemStatus);
    window.addEventListener('errl:ui-prefs-changed', refreshDevEcosystemStatus);
    refreshDevEcosystemStatus();

    const moreTabsToggle = document.getElementById('panelTabsMoreToggle');
    const moreTabsDrawer = document.getElementById('panelTabsMore');
    const phoneTabsPill = document.getElementById('phoneTabsPill');
    const phoneDockTrack = document.getElementById('phoneDockTrack');
    const phoneDockIndicator = document.getElementById('phoneDockIndicator');
    const phoneResizeHandle = document.getElementById('phoneResizeHandle');
    const ADVANCED_TABS = new Set(['hud', 'bg', 'hue', 'nav', 'glb', 'dev']);
    const CUSTOM_RECT_KEY = 'errl_phone_custom_rect_v1';
    const TAB_ACCENT_COLORS = {
      home: '#34e1ff',
      errl: '#a855ff',
      rb: '#ff4fd8',
      scene: '#ffe95c',
      pin: '#00f5a0',
      adv: '#ff9f43',
      hud: '#c084fc',
      bg: '#38bdf8',
      hue: '#ff6b9d',
      nav: '#fb7185',
      glb: '#2dd4bf',
      dev: '#a3e635',
    };

    function applySavedCustomRect() {
      if (panel.classList.contains('minimized')) return;
      try {
        const raw = localStorage.getItem(CUSTOM_RECT_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        const maxW = Math.max(240, Math.min(window.innerWidth - 20, 720));
        const maxH = Math.max(320, Math.min(window.innerHeight - 20, 880));
        if (parsed && Number.isFinite(parsed.w) && Number.isFinite(parsed.h)) {
          panel.style.width = `${Math.round(clamp(parsed.w, 220, maxW))}px`;
          panel.style.height = `${Math.round(clamp(parsed.h, 300, maxH))}px`;
          panel.classList.add('is-custom-sized');
        }
      } catch (_) {}
    }

    function clearCustomRect() {
      try { localStorage.removeItem(CUSTOM_RECT_KEY); } catch (_) {}
      panel.classList.remove('is-custom-sized');
      panel.style.removeProperty('width');
      panel.style.removeProperty('height');
      requestAnimationFrame(syncPhoneDockIndicator);
    }

    // Drag top-left corner handle to stretch Errl Phone in the exact direction the pointer pulls (docked OR floating)
    if (phoneResizeHandle) {
      let resizing = false;
      let startX = 0;
      let startY = 0;
      let startW = 0;
      let startH = 0;
      let anchorRight = 0;
      let anchorBottom = 0;
      let resizeUndocked = false;
      phoneResizeHandle.addEventListener('pointerdown', (e) => {
        if (panel.classList.contains('minimized')) return;
        e.preventDefault();
        e.stopPropagation();
        resizing = true;
        const r = panel.getBoundingClientRect();
        startX = e.clientX;
        startY = e.clientY;
        startW = r.width;
        startH = r.height;
        anchorRight = r.right;
        anchorBottom = r.bottom;
        resizeUndocked = expanded || (Boolean(panel.style.left) && panel.style.left !== 'auto');
        panel.classList.add('is-resizing', 'is-custom-sized');
        try { phoneResizeHandle.setPointerCapture(e.pointerId); } catch (_) {}
      });
      phoneResizeHandle.addEventListener('pointermove', (e) => {
        if (!resizing) return;
        const maxW = Math.max(240, Math.min(window.innerWidth - 20, 540));
        const maxH = Math.max(330, Math.min(window.innerHeight - 20, 720));
        // Pulling top-left outward (up/left) grows width/height in that exact direction
        let nextW = Math.round(clamp(startW + (startX - e.clientX), 230, maxW));
        let nextH = Math.round(clamp(startH + (startY - e.clientY), 330, maxH));
        if (resizeUndocked) {
          const maxLeftW = Math.max(230, Math.round(anchorRight - 8));
          const maxTopH = Math.max(330, Math.round(anchorBottom - 8));
          nextW = Math.min(nextW, maxLeftW);
          nextH = Math.min(nextH, maxTopH);
          panel.style.left = `${Math.round(anchorRight - nextW)}px`;
          panel.style.top = `${Math.round(anchorBottom - nextH)}px`;
          panel.style.right = 'auto';
          panel.style.bottom = 'auto';
        }
        panel.style.width = `${nextW}px`;
        panel.style.height = `${nextH}px`;
        const lab = $('errlPhonePanelSizeLabel');
        if (lab) lab.textContent = 'Custom';
        syncPhoneDockIndicator();
      });
      const finishResize = (e) => {
        if (!resizing) return;
        resizing = false;
        panel.classList.remove('is-resizing');
        try { phoneResizeHandle.releasePointerCapture(e.pointerId); } catch (_) {}
        const r = panel.getBoundingClientRect();
        try {
          localStorage.setItem(CUSTOM_RECT_KEY, JSON.stringify({ w: Math.round(r.width), h: Math.round(r.height) }));
        } catch (_) {}
        requestAnimationFrame(syncPhoneDockIndicator);
      };
      phoneResizeHandle.addEventListener('pointerup', finishResize);
      phoneResizeHandle.addEventListener('pointercancel', finishResize);
      phoneResizeHandle.addEventListener('dblclick', (e) => {
        e.preventDefault();
        e.stopPropagation();
        clearCustomRect();
      });
    }

    // Home tab "?" quick guide toggle
    const phoneHomeHelpBtn = document.getElementById('phoneHomeHelpBtn');
    const phoneHomeGuide = document.getElementById('phoneHomeGuide');
    if (phoneHomeHelpBtn && phoneHomeGuide) {
      phoneHomeHelpBtn.addEventListener('click', () => {
        const nextOpen = phoneHomeGuide.hidden;
        phoneHomeGuide.hidden = !nextOpen;
        phoneHomeHelpBtn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
      });
    }

    let hoveredDockTab = null;

    function moveDockIndicatorTo(targetEl, accentKey) {
      const pillHost = phoneTabsPill || phoneDockTrack;
      if (!pillHost || !phoneDockIndicator) return;
      if (panel.classList.contains('minimized')) return;
      if (!targetEl || targetEl.offsetWidth <= 0) {
        phoneDockIndicator.style.opacity = '0';
        return;
      }
      const hostRect = pillHost.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();
      if (!hostRect.width || !targetRect.width) {
        phoneDockIndicator.style.opacity = '0';
        return;
      }
      const color = TAB_ACCENT_COLORS[accentKey] || '#34e1ff';
      phoneDockIndicator.style.setProperty('--indicator-color', color);
      phoneDockIndicator.style.left = `${Math.round(targetRect.left - hostRect.left)}px`;
      phoneDockIndicator.style.top = `${Math.round(targetRect.top - hostRect.top)}px`;
      phoneDockIndicator.style.width = `${Math.round(targetRect.width)}px`;
      phoneDockIndicator.style.height = `${Math.round(targetRect.height)}px`;
      phoneDockIndicator.style.opacity = '1';
    }

    function syncPhoneDockIndicator() {
      const pillHost = phoneTabsPill || phoneDockTrack;
      if (!pillHost || !phoneDockIndicator) return;
      if (panel.classList.contains('minimized')) return;
      if (hoveredDockTab && hoveredDockTab.offsetParent !== null) {
        const hoverKey = hoveredDockTab.getAttribute('data-tab') || (hoveredDockTab.classList.contains('tab-more-toggle') ? 'adv' : (panel.getAttribute('data-active-tab') || 'home'));
        moveDockIndicatorTo(hoveredDockTab, hoverKey);
        return;
      }
      const curKey = panel.getAttribute('data-active-tab') || 'home';
      let target = pillHost.querySelector(`.tab[data-tab="${curKey}"]`);
      if (target && target.offsetParent === null && moreTabsToggle) {
        target = moreTabsToggle;
      }
      moveDockIndicatorTo(target, curKey);
    }

    // Smooth hover-glide animation across the neon switcher (returns to active tab on leave)
    if (phoneTabsPill) {
      const clearHoverDockTab = () => {
        if (!hoveredDockTab) return;
        hoveredDockTab = null;
        syncPhoneDockIndicator();
      };
      phoneTabsPill.addEventListener('pointermove', (e) => {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        const btn = e.target && e.target.closest ? e.target.closest('.tab, .tab-more-toggle') : null;
        if (!btn || !phoneTabsPill.contains(btn)) return;
        if (hoveredDockTab === btn) return;
        hoveredDockTab = btn;
        const key = btn.getAttribute('data-tab') || (btn.classList.contains('tab-more-toggle') ? 'adv' : (panel.getAttribute('data-active-tab') || 'home'));
        moveDockIndicatorTo(btn, key);
      });
      phoneTabsPill.addEventListener('pointerleave', clearHoverDockTab);
      phoneTabsPill.addEventListener('mouseleave', clearHoverDockTab);
      phoneTabsPill.addEventListener('pointerout', (e) => {
        if (!e.relatedTarget || !phoneTabsPill.contains(e.relatedTarget)) {
          clearHoverDockTab();
        }
      });
    }

    window.addEventListener('resize', () => requestAnimationFrame(syncPhoneDockIndicator));
    if (sizeInput) {
      sizeInput.addEventListener('input', () => {
        clearCustomRect();
        requestAnimationFrame(syncPhoneDockIndicator);
      });
    }
    if (typeof ResizeObserver === 'function' && (phoneTabsPill || phoneDockTrack)) {
      const ro = new ResizeObserver(() => requestAnimationFrame(syncPhoneDockIndicator));
      ro.observe(phoneTabsPill || phoneDockTrack);
    }

    function setMoreTabsOpen(open) {
      if (!moreTabsToggle || !moreTabsDrawer) return;
      moreTabsDrawer.hidden = !open;
      moreTabsToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      moreTabsToggle.classList.toggle('is-open', open);
      if (phoneTabsPill) phoneTabsPill.classList.toggle('is-expanded', open);
      const lbl = moreTabsToggle.querySelector('.label');
      if (lbl) lbl.textContent = open ? 'Adv ▾' : 'Adv ▴';
      requestAnimationFrame(syncPhoneDockIndicator);
    }

    if (moreTabsToggle && moreTabsDrawer) {
      moreTabsToggle.addEventListener('click', () => {
        setMoreTabsOpen(moreTabsDrawer.hidden);
      });
    }

    function activateTab(key){
      const tabButtons = tabsWrap ? Array.from(tabsWrap.querySelectorAll('.tab')) : [];
      const tabSections = sections.filter((sec) => sec.getAttribute('data-tab') === key);
      const tabSectionId = tabSections[0] ? (tabSections[0].id || `panel-section-${key}`) : '';
      if (tabSections[0] && !tabSections[0].id) tabSections[0].id = tabSectionId;
      // Keep Advanced row open when switching into an Advanced tab; highlight Adv toggle
      if (ADVANCED_TABS.has(key)) {
        setMoreTabsOpen(true);
      }
      if (moreTabsToggle) {
        moreTabsToggle.classList.toggle('has-active-child', ADVANCED_TABS.has(key));
      }
      hoveredDockTab = null;
      requestAnimationFrame(syncPhoneDockIndicator);
      // toggle buttons
      if (tabsWrap){
        tabButtons.forEach((btn, idx)=>{
          const on = btn.getAttribute('data-tab') === key;
          btn.classList.toggle('active', on);
          btn.setAttribute('aria-selected', on ? 'true' : 'false');
          btn.setAttribute('tabindex', on ? '0' : '-1');
          if (tabSectionId) btn.setAttribute('aria-controls', tabSectionId);
          if (!btn.id) {
            const tabKey = btn.getAttribute('data-tab') || `idx${idx}`;
            btn.id = `panel-tab-${tabKey}`;
          }
        });
      }
      // toggle sections
      sections.forEach(sec=>{
        const on = sec.getAttribute('data-tab') === key;
        sec.style.display = on ? 'block' : 'none';
        sec.setAttribute('role', 'tabpanel');
        if (tabSectionId && sec.id !== tabSectionId) {
          sec.removeAttribute('aria-labelledby');
        }
      });
      if (tabSections[0]) {
        const activeTab = tabButtons.find((btn) => btn.getAttribute('data-tab') === key);
        if (activeTab) tabSections[0].setAttribute('aria-labelledby', activeTab.id);
      }
      try { panel.setAttribute('data-active-tab', key); } catch (_) {}
      if (key === 'dev') refreshDevEcosystemStatus();
      if (contentWrapper) {
        contentWrapper.scrollTop = 0;
        try { contentWrapper.scrollTo({ top: 0, behavior: 'auto' }); } catch (_) { contentWrapper.scrollTop = 0; }
        if (toTop) toTop.style.display = 'none';
      }
    }

    function setupTabHelpNotes() {
      const tabDetails = new Map();
      const firstSectionByTab = new Map();
      const lastSectionByTab = new Map();
      const intros = Array.from(panel.querySelectorAll('.panel-tab-intro'));

      sections.forEach((section) => {
        const key = section.getAttribute('data-tab');
        if (!key) return;
        if (!firstSectionByTab.has(key)) firstSectionByTab.set(key, section);
        lastSectionByTab.set(key, section);
      });

      intros.forEach((intro) => {
        const section = intro.closest('.panel-section');
        const key = section && section.getAttribute ? section.getAttribute('data-tab') : '';
        if (!key) return;
        const html = String(intro.innerHTML || '').trim();
        if (!html) return;
        if (!tabDetails.has(key)) tabDetails.set(key, []);
        tabDetails.get(key).push(html);
      });

      tabDetails.forEach((detailItems, key) => {
        const host = firstSectionByTab.get(key);
        if (!host || !detailItems.length) return;
        if (host.querySelector('.panel-tab-help')) return;

        const summary = TAB_HELP_SUMMARIES[key] || 'Quick controls for this tab.';
        const helpId = `panel-tab-help-${key}`;
        const listHtml = detailItems.map((item) => `<li>${item}</li>`).join('');

        const wrapper = document.createElement('div');
        wrapper.className = 'panel-tab-help';
        wrapper.innerHTML = `
          <div class="panel-tab-help__row">
            <span class="panel-tab-help__summary">${summary}</span>
            <button type="button" class="panel-tab-help__btn" aria-expanded="false" aria-controls="${helpId}" title="More info">?</button>
          </div>
          <div id="${helpId}" class="panel-tab-help__details" hidden>
            <ul class="panel-tab-help__list">${listHtml}</ul>
          </div>
        `;

        host.insertBefore(wrapper, host.firstChild);
        const tabTail = lastSectionByTab.get(key) || host;
        const tabLabel = TAB_DISPLAY_LABELS[key] || key.toUpperCase();
        if (tabTail && !tabTail.querySelector('[data-tab-reset]')) {
          const resetWrap = document.createElement('div');
          resetWrap.className = 'sliderRow';
          resetWrap.innerHTML = `
            <button
              type="button"
              class="tab-reset-inline"
              data-tab-reset="${key}"
              title="Reset ${tabLabel} controls to default"
              aria-label="Reset ${tabLabel} tab"
            >Reset ${tabLabel} tab</button>
          `;
          tabTail.appendChild(resetWrap);
        }
        const helpBtn = wrapper.querySelector('.panel-tab-help__btn');
        const helpDetails = wrapper.querySelector('.panel-tab-help__details');
        if (helpBtn && helpDetails) {
          helpBtn.addEventListener('click', () => {
            const open = helpBtn.getAttribute('aria-expanded') === 'true';
            helpBtn.setAttribute('aria-expanded', open ? 'false' : 'true');
            helpDetails.hidden = open;
          });
        }
      });

      intros.forEach((intro) => {
        intro.hidden = true;
        intro.setAttribute('aria-hidden', 'true');
      });
    }

    // Helper: clear any inline minimized constraints (from previous versions or HTML)
    function clearMinimizedInlineStyles(){
      const props = ['width','height','padding','border-radius','overflow','right','top','left','bottom','min-width','max-width','max-height'];
      props.forEach(p => { try { panel.style.removeProperty(p); } catch(_) {} });
    }

    const PANEL_SIZE_FLOOR_PX = 120;

    function recoverCorruptedPanelSize(reloadOnFailure) {
      if (!panel || panel.classList.contains('minimized')) return false;
      const r = panel.getBoundingClientRect();
      if (r.width >= PANEL_SIZE_FLOOR_PX && r.height >= PANEL_SIZE_FLOOR_PX) return false;
      try {
        localStorage.removeItem(SETTINGS_KEY);
        localStorage.removeItem(PHONE_SIZE_KEY);
        localStorage.removeItem(EXPANDED_KEY);
        localStorage.removeItem(POS_KEY);
      } catch (_) {}
      clearMinimizedInlineStyles();
      panel.classList.remove('expanded');
      try { panel.style.removeProperty('--phone-user-scale'); } catch (_) {}
      if (sizeInput) {
        sizeInput.value = '1';
        syncPhoneUserScale(false);
      }
      lockPanelToBottomRight();
      if (reloadOnFailure) {
        window.location.reload();
        return true;
      }
      return true;
    }
    setupTabHelpNotes();
    // initial tab: start on the calm, welcoming Home tab
    activateTab('home');
    applySavedCustomRect();

    // Wire Home tab guided jump cards & quick action shortcuts
    panel.querySelectorAll('[data-jump-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-jump-tab');
        if (target) activateTab(target);
      });
    });

    const homeZenBtn = panel.querySelector('[data-home-action="zen"]');
    const zenCheckbox = document.getElementById('zenModeToggle');
    const syncHomeZenBtn = () => {
      if (!homeZenBtn || !zenCheckbox) return;
      const on = Boolean(zenCheckbox.checked);
      homeZenBtn.classList.toggle('is-active', on);
      homeZenBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    };
    if (homeZenBtn && zenCheckbox) {
      syncHomeZenBtn();
      zenCheckbox.addEventListener('change', syncHomeZenBtn);
      homeZenBtn.addEventListener('click', () => {
        zenCheckbox.click();
        syncHomeZenBtn();
      });
    }

    const homeBurstBtn = panel.querySelector('[data-home-action="burst"]');
    if (homeBurstBtn) {
      let burstHoldTimer = null;
      let burstHoldInterval = null;
      let burstHeldFired = false;
      const fireBurst = () => {
        const burst = document.getElementById('burstBtn');
        if (burst) burst.click();
      };
      const stopBurstHold = () => {
        if (burstHoldTimer) {
          clearTimeout(burstHoldTimer);
          burstHoldTimer = null;
        }
        if (burstHoldInterval) {
          clearInterval(burstHoldInterval);
          burstHoldInterval = null;
        }
      };
      homeBurstBtn.addEventListener('pointerdown', () => {
        burstHeldFired = false;
        stopBurstHold();
        const prefersReduced =
          window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        burstHoldTimer = setTimeout(() => {
          burstHoldTimer = null;
          burstHeldFired = true;
          fireBurst();
          if (!prefersReduced) {
            burstHoldInterval = setInterval(fireBurst, 180);
          }
        }, 280);
      });
      ['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach((evt) => {
        homeBurstBtn.addEventListener(evt, stopBurstHold);
      });
      homeBurstBtn.addEventListener('click', (e) => {
        if (burstHeldFired) {
          burstHeldFired = false;
          e.preventDefault();
          return;
        }
        fireBurst();
      });
    }

    // Wire Home tab "Keep phone unlocked on return visits" checkbox
    const keepUnlockedEl = document.getElementById('phoneKeepUnlockedToggle');
    if (keepUnlockedEl) {
      const KEEP_KEY = 'errl_keep_phone_unlocked_v1';
      const DEV_KEY = 'errl_dev_unlock_v1';
      try {
        keepUnlockedEl.checked = localStorage.getItem(KEEP_KEY) === '1';
      } catch (_) {}
      keepUnlockedEl.addEventListener('change', () => {
        try {
          if (keepUnlockedEl.checked) {
            localStorage.setItem(KEEP_KEY, '1');
            if (document.body.classList.contains('errl-phone-unlocked')) {
              localStorage.setItem(DEV_KEY, 'true');
            }
          } else {
            localStorage.removeItem(KEEP_KEY);
            localStorage.removeItem(DEV_KEY);
          }
        } catch (_) {}
      });
    }

    const homeResetBtn = panel.querySelector('[data-home-action="reset"]');
    if (homeResetBtn) {
      homeResetBtn.addEventListener('click', () => {
        const reset = document.getElementById('hudResetAllDefaultsBtn');
        if (reset) reset.click();
      });
    }

    // Wire Home & Bubbles tab segmented mode pills <-> #rbInteractionMode
    const rbModeSelect = document.getElementById('rbInteractionMode');
    const homeRbBtns = Array.from(panel.querySelectorAll('[data-home-rb-mode], [data-rb-mode-pill]'));
    const syncHomeRbMode = () => {
      if (!rbModeSelect) return;
      const val = String(rbModeSelect.value || 'ambient');
      homeRbBtns.forEach((b) => {
        const key = b.getAttribute('data-home-rb-mode') || b.getAttribute('data-rb-mode-pill');
        const on = key === val;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };
    if (rbModeSelect && homeRbBtns.length) {
      syncHomeRbMode();
      rbModeSelect.addEventListener('change', syncHomeRbMode);
      homeRbBtns.forEach((b) => {
        b.addEventListener('click', () => {
          const next = b.getAttribute('data-home-rb-mode') || b.getAttribute('data-rb-mode-pill');
          if (!next) return;
          rbModeSelect.value = next;
          rbModeSelect.dispatchEvent(new Event('change', { bubbles: true }));
          syncHomeRbMode();
        });
      });
    }

    // Wire Colors (Hue) quick layer chips <-> #hueTarget
    const hueTargetSelect = document.getElementById('hueTarget');
    const hueTargetPills = Array.from(panel.querySelectorAll('[data-hue-target-pill]'));
    const syncHueTargetPills = () => {
      if (!hueTargetSelect) return;
      const val = String(hueTargetSelect.value || 'nav');
      hueTargetPills.forEach((b) => {
        const on = b.getAttribute('data-hue-target-pill') === val;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };
    if (hueTargetSelect && hueTargetPills.length) {
      syncHueTargetPills();
      hueTargetSelect.addEventListener('change', syncHueTargetPills);
      hueTargetPills.forEach((b) => {
        b.addEventListener('click', () => {
          const next = b.getAttribute('data-hue-target-pill');
          if (!next) return;
          hueTargetSelect.value = next;
          hueTargetSelect.dispatchEvent(new Event('change', { bubbles: true }));
          syncHueTargetPills();
        });
      });
    }

    // Wire Home tab Portal Vibe buttons <-> #scenePresetAtmospheric / #scenePresetPortal
    const homePresetBtns = Array.from(panel.querySelectorAll('[data-home-preset]'));
    const homeVibeBadge = document.getElementById('phoneHomeVibeBadge');
    const sceneAtmoBtn = document.getElementById('scenePresetAtmospheric');
    const scenePortalBtn = document.getElementById('scenePresetPortal');
    const syncHomePresets = (activeKey) => {
      if (homeVibeBadge) {
        homeVibeBadge.textContent = activeKey === 'portal' ? 'Portal Classic' : 'Atmospheric';
      }
      homePresetBtns.forEach((b) => {
        const on = b.getAttribute('data-home-preset') === activeKey;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };
    if (homePresetBtns.length) {
      sceneAtmoBtn?.addEventListener('click', () => syncHomePresets('atmospheric'));
      scenePortalBtn?.addEventListener('click', () => syncHomePresets('portal'));
      homePresetBtns.forEach((b) => {
        b.addEventListener('click', () => {
          const target = b.getAttribute('data-home-preset');
          if (target === 'atmospheric') sceneAtmoBtn?.click();
          if (target === 'portal') scenePortalBtn?.click();
          if (target) syncHomePresets(target);
        });
      });
    }

    // Wire Home tab proxy sliders <-> real controls (#errlSize, #rbSpeed/#rbDensity/#rbScale) without adding duplicate IDs
    const bubbleSliderEl = document.getElementById('phoneHomeBubbleSlider');
    const bubbleReadoutEl = document.getElementById('phoneHomeBubbleReadout');
    const bubbleModePills = Array.from(panel.querySelectorAll('[data-home-bubble-target]'));
    const bubbleTargets = {
      rbSpeed: { label: 'Bubble rise speed', min: '0', max: '2.2', step: '0.01', fmt: (v) => `${Number(v).toFixed(1)}×` },
      rbDensity: { label: 'Bubble count multiplier', min: '0', max: '1.8', step: '0.01', fmt: (v) => `${Math.round(Number(v) * 100)}%` },
      rbScale: { label: 'Bubble size scale', min: '0.6', max: '1.5', step: '0.01', fmt: (v) => `${Number(v).toFixed(2)}×` },
    };
    let activeBubbleTargetId = 'rbSpeed';
    const syncBubbleProxy = () => {
      if (!bubbleSliderEl) return;
      const meta = bubbleTargets[activeBubbleTargetId] || bubbleTargets.rbSpeed;
      const real = document.getElementById(activeBubbleTargetId);
      bubbleSliderEl.min = meta.min;
      bubbleSliderEl.max = meta.max;
      bubbleSliderEl.step = meta.step;
      bubbleSliderEl.setAttribute('aria-label', meta.label);
      if (real) {
        bubbleSliderEl.value = real.value;
        if (bubbleReadoutEl) bubbleReadoutEl.textContent = meta.fmt(real.value);
      }
      bubbleModePills.forEach((pill) => {
        const on = pill.getAttribute('data-home-bubble-target') === activeBubbleTargetId;
        pill.classList.toggle('is-active', on);
        pill.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };
    if (bubbleSliderEl && bubbleModePills.length) {
      bubbleModePills.forEach((pill) => {
        pill.addEventListener('click', () => {
          const next = pill.getAttribute('data-home-bubble-target');
          if (!next || !bubbleTargets[next]) return;
          activeBubbleTargetId = next;
          bubbleSliderEl.setAttribute('data-home-proxy', next);
          syncBubbleProxy();
        });
      });
      ['input', 'change'].forEach((evt) => {
        bubbleSliderEl.addEventListener(evt, () => {
          const real = document.getElementById(activeBubbleTargetId);
          if (!real) return;
          real.value = bubbleSliderEl.value;
          real.dispatchEvent(new Event(evt, { bubbles: true }));
          const meta = bubbleTargets[activeBubbleTargetId];
          if (bubbleReadoutEl && meta) bubbleReadoutEl.textContent = meta.fmt(bubbleSliderEl.value);
        });
      });
      Object.keys(bubbleTargets).forEach((id) => {
        const real = document.getElementById(id);
        if (!real) return;
        ['input', 'change'].forEach((evt) => {
          real.addEventListener(evt, () => {
            if (activeBubbleTargetId === id) syncBubbleProxy();
          });
        });
      });
      syncBubbleProxy();
    }

    panel.querySelectorAll('[data-home-proxy]').forEach((proxy) => {
      if (proxy === bubbleSliderEl) return;
      const targetId = proxy.getAttribute('data-home-proxy');
      const real = targetId ? document.getElementById(targetId) : null;
      if (!real) return;
      proxy.value = real.value;
      proxy.addEventListener('input', () => {
        real.value = proxy.value;
        real.dispatchEvent(new Event('input', { bubbles: true }));
      });
      proxy.addEventListener('change', () => {
        real.value = proxy.value;
        real.dispatchEvent(new Event('change', { bubbles: true }));
      });
      real.addEventListener('input', () => {
        if (proxy.value !== real.value) proxy.value = real.value;
      });
      real.addEventListener('change', () => {
        if (proxy.value !== real.value) proxy.value = real.value;
      });
    });
    // tab clicks
    if (tabsWrap){
      tabsWrap.addEventListener('click', (e)=>{
        const t = e.target.closest('.tab');
        if (!t) return;
        const key = t.getAttribute('data-tab');
        if (key) activateTab(key);
      });
      tabsWrap.addEventListener('keydown', (e)=>{
        // Only cycle through tabs that are currently unlocked and visible for this access tier
        const tabs = Array.from(tabsWrap.querySelectorAll('.tab:not([hidden])')).filter((btn) => btn.offsetParent !== null);
        if (!tabs.length) return;
        const current = e.target && e.target.closest ? e.target.closest('.tab') : null;
        const currentIdx = current ? tabs.indexOf(current) : -1;
        if (currentIdx < 0) return;
        let nextIdx = -1;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          nextIdx = (currentIdx + 1) % tabs.length;
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          nextIdx = (currentIdx - 1 + tabs.length) % tabs.length;
        } else if (e.key === 'Home') {
          nextIdx = 0;
        } else if (e.key === 'End') {
          nextIdx = tabs.length - 1;
        }
        if (nextIdx < 0) return;
        e.preventDefault();
        const nextTab = tabs[nextIdx];
        const key = nextTab && nextTab.getAttribute('data-tab');
        if (!key) return;
        activateTab(key);
        nextTab.focus();
      });
    }

    // Helper function to minimize the panel
    function minimizePanel() {
      expanded = false;
      panel.classList.remove('expanded');
      try { localStorage.setItem(EXPANDED_KEY, '0'); } catch(_) {}
      panel.classList.add('minimized');
      panel.setAttribute('aria-expanded', 'false');
      panel.setAttribute('role', 'button');
      panel.setAttribute('tabindex', '0');
      panel.setAttribute('title', 'Open Errl Phone');
      try { panel.style.removeProperty('--phone-user-scale'); } catch (_) {}
      clearMinimizedInlineStyles();
      lockPanelToBottomRight();
      if (toTop) toTop.style.display = 'none';
      try { localStorage.setItem('errl_phone_min', '1'); } catch(_) {}
      try { window.dispatchEvent(new CustomEvent('errl:score-hud-sync')); } catch (_) {}
    }

    // Helper function to restore the panel
    function restorePanel() {
      panel.classList.remove('minimized');
      panel.setAttribute('aria-expanded', 'true');
      panel.removeAttribute('role');
      panel.removeAttribute('tabindex');
      panel.removeAttribute('title');
      clearMinimizedInlineStyles();
      applyDefaultPhoneScaleIfNeeded();
      if (!expanded) lockPanelToBottomRight();
      // Show content again (CSS handles layout)
      const tabsEl = panel.querySelector('.panel-tabs');
      if (tabsEl) tabsEl.style.display = '';
      // Activate default tab to show content immediately (this will handle section visibility)
      // Use setTimeout to ensure CSS has updated after removing minimized class
      setTimeout(() => {
        const curTab = panel.getAttribute('data-active-tab') || 'home';
        activateTab(curTab);
        syncPhoneUserScale(false);
        recoverCorruptedPanelSize(false);
        if (!expanded) lockPanelToBottomRight();
      }, 0);
      try { localStorage.setItem('errl_phone_min', '0'); } catch(_) {}
      try { window.dispatchEvent(new CustomEvent('errl:score-hud-sync')); } catch (_) {}
    }

    // minimize toggle - minimize to bottom right corner
    if (minBtn){
      minBtn.addEventListener('click', (e)=>{
        e.stopPropagation();
        if (panel.classList.contains('minimized')) {
          restorePanel();
        } else {
          minimizePanel();
        }
      });
    }

    // close button - toggle minimize/restore
    if (closeBtn){
      closeBtn.addEventListener('click', (e)=>{
        e.stopPropagation();
        e.preventDefault();
        if (panel.classList.contains('minimized')) {
          restorePanel();
        } else {
          minimizePanel();
        }
      });
    }

    // Expose jump helper so the bottom-left Comfort popover can link directly to HUD Accessibility.
    window.__errlOpenPhoneToHudA11y = () => {
      try {
        document.body.classList.remove('errl-phone-hidden');
        document.body.classList.add('errl-phone-unlocked');
      } catch (_) {}
      if (panel.classList.contains('minimized')) restorePanel();
      activateTab('hud');
      requestAnimationFrame(() => {
        const a11yRow = document.getElementById('prefReduce')?.closest('.panel-section');
        if (a11yRow && typeof a11yRow.scrollIntoView === 'function') {
          a11yRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    };

    // expand button - toggle expanded/floating mode; when expanded, dragging it moves the phone freely
    let expandDragMoved = false;
    if (expandBtn){
      expandBtn.addEventListener('click', (e)=>{
        e.stopPropagation();
        e.preventDefault();
        if (expandDragMoved) {
          expandDragMoved = false;
          return;
        }
        if (panel.classList.contains('minimized')) restorePanel();
        expanded = !expanded;
        applyExpandedState();
      });
    }
    // restore from minimized when interacting with the bubble
    function openMinimizedPanel(e) {
      if (!panel.classList.contains('minimized')) return;
      if (!document.body.classList.contains('errl-phone-unlocked')) return;
      const hit = e.target && e.target.closest ? e.target.closest('#errlPanel') : null;
      if (!hit) return;
      e.preventDefault();
      e.stopPropagation();
      restorePanel();
    }
    panel.addEventListener('click', openMinimizedPanel);
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openMinimizedPanel(e);
      }
    });

    // Keep the main phone panel locked to the corner.
    expanded = false;
    applyExpandedState();
    if (!expanded) lockPanelToBottomRight();
    function selfHealPhoneIfTiny() {
      if (panel.classList.contains('minimized')) return;
      const r = panel.getBoundingClientRect();
      if (r.width >= 100 && r.height >= 100) return;
      try {
        const b = getBundle();
        if (b && b.ui) {
          b.ui.errlPhonePanelSize = '1';
          setBundle(b);
        }
        localStorage.removeItem('errl_phone_expanded_v1');
        localStorage.removeItem('errl_phone_expanded_pos_v1');
        localStorage.removeItem(PHONE_SIZE_KEY);
      } catch (_) {}
      if (sizeInput) {
        sizeInput.value = '1';
        sizeInput.dispatchEvent(new Event('input', { bubbles: true }));
      } else {
        panel.style.setProperty('--phone-user-scale', '1');
      }
      clearMinimizedInlineStyles();
      panel.classList.remove('expanded');
      expanded = false;
      try { localStorage.setItem(EXPANDED_KEY, '0'); } catch (_) {}
      applyExpandedState();
      lockPanelToBottomRight();
    }
    function syncCoarsePointerClass() {
      try {
        const coarse =
          (window.matchMedia('(max-width: 520px)').matches ||
            window.matchMedia('(pointer: coarse)').matches);
        panel.classList.toggle('errl-panel--coarse', !!coarse);
      } catch (_) {}
    }
    syncCoarsePointerClass();
    window.addEventListener('resize', () => {
      syncCoarsePointerClass();
      if (expanded) enforcePanelInViewport(10);
      else lockPanelToBottomRight();
    });
    requestAnimationFrame(() => {
      if (panel.classList.contains('minimized') || !expanded) lockPanelToBottomRight();
      selfHealPhoneIfTiny();
    });
    setTimeout(selfHealPhoneIfTiny, 500);

    // Drag handle: touching or clicking the top rainbow vibe bar moves the phone anywhere at any size (double-click to dock)
    let dragHandleEl = null;
    function onDown(e){
      if (panel.classList.contains('minimized')) return;
      if (e && e.button && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      dragging = true;
      dragHandleEl = e.currentTarget || vibeBar;
      dragPid = e.pointerId;
      expandDragMoved = false;
      const r = panel.getBoundingClientRect();
      dragSX = e.clientX;
      dragSY = e.clientY;
      startLeft = r.left;
      startTop = r.top;
      if (!expanded) {
        expanded = true;
        panel.classList.add('expanded');
      }
      undockFromCorner();
      try { dragHandleEl && dragHandleEl.setPointerCapture && dragHandleEl.setPointerCapture(e.pointerId); } catch(_) {}
      panel.classList.add('dragging');
    }
    function onMove(e){
      if (!dragging) return;
      if (e.pointerId !== dragPid) return;
      const dx = e.clientX - dragSX;
      const dy = e.clientY - dragSY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        expandDragMoved = true;
      }
      panel.style.left = Math.round(startLeft + dx) + 'px';
      panel.style.top = Math.round(startTop + dy) + 'px';
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
      enforcePanelInViewport(10);
    }
    function onUp(e){
      if (!dragging) return;
      if (e.pointerId !== dragPid) return;
      dragging = false;
      panel.classList.remove('dragging');
      try { dragHandleEl && dragHandleEl.releasePointerCapture && dragHandleEl.releasePointerCapture(e.pointerId); } catch(_) {}
      dragHandleEl = null;
      requestAnimationFrame(syncPhoneDockIndicator);
    }
    if (vibeBar){
      vibeBar.addEventListener('pointerdown', onDown);
      vibeBar.addEventListener('dblclick', (e) => {
        if (panel.classList.contains('minimized')) return;
        e.preventDefault();
        e.stopPropagation();
        expanded = false;
        panel.classList.remove('expanded');
        lockPanelToBottomRight();
        requestAnimationFrame(syncPhoneDockIndicator);
      });
      if (expandBtn) expandBtn.addEventListener('pointerdown', onDown);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    }

    // scroll-to-top button - use content wrapper for scrolling
    function isolatePanelScroll(el) {
      if (!el) return;
      const stop = (e) => {
        e.stopPropagation();
      };
      el.addEventListener('wheel', stop, { passive: false, capture: true });
      el.addEventListener('touchmove', stop, { passive: false, capture: true });
    }
    isolatePanelScroll(panel);
    isolatePanelScroll(contentWrapper);

    if (contentWrapper) {
      contentWrapper.addEventListener('scroll', ()=>{
        if (!toTop) return;
        toTop.style.display = contentWrapper.scrollTop > 40 ? 'block' : 'none';
      });
      if (toTop){
        toTop.addEventListener('click', (e)=>{ 
          e.stopPropagation(); 
          contentWrapper.scrollTo({ top: 0, behavior: 'smooth' }); 
        });
      }
    }
  })();

  // ------------------------------------------------------------
  // Debug harness: toggle heavy layers / adjust DPR cap safely
  // ------------------------------------------------------------
  (function debugHarness(){
    const DEBUG_KEY = 'errl_debug_flags_v1';
    const DEFAULT_FLAGS = {
      overlay: false,
      orbs: false,
      risingBubbles: true,
      vignette: true,
      dprCap: null,
      perfSafe: false,
    };

    let flags = { ...DEFAULT_FLAGS };
    let storedOverrides = null;
    let overlayCache = null;

    function loadFlags() {
      try {
        const stored = JSON.parse(localStorage.getItem(DEBUG_KEY) || 'null');
        if (stored && typeof stored === 'object') {
          storedOverrides = stored;
          flags = { ...DEFAULT_FLAGS, ...stored };
        }
      } catch (_) {
        storedOverrides = null;
        flags = { ...DEFAULT_FLAGS };
      }
    }

    function saveFlags() {
      try {
        localStorage.setItem(DEBUG_KEY, JSON.stringify(flags));
      } catch (_) {
        // ignore storage failures
      }
    }

    loadFlags();

    function withGL(fn, attempt = 0) {
      if (typeof window.errlGLSetOverlay === 'function' || typeof window.errlGLShowOrbs === 'function') {
        fn();
        return;
      }
      if (attempt > 40) return;
      setTimeout(() => withGL(fn, attempt + 1), 250);
    }

    function setOverlayEnabled(enabled) {
      if (enabled) {
        withGL(() => {
          if (overlayCache && typeof overlayCache === 'object' && typeof overlayCache.alpha === 'number' && window.errlGLSetOverlay) {
            window.errlGLSetOverlay(overlayCache);
          }
        });
        return;
      }
      // Do NOT initialize WebGL just to disable overlay; apply lazily if GL exists
      withGL(() => {
        if (!overlayCache && typeof window.errlGLGetOverlay === 'function') {
          overlayCache = window.errlGLGetOverlay();
        }
        if (!overlayCache) overlayCache = { alpha: 0.28 };
        window.errlGLSetOverlay && window.errlGLSetOverlay({ alpha: 0 });
      });
    }

    function setOrbsEnabled(enabled) {
      if (!enabled) {
        withGL(() => window.errlGLShowOrbs && window.errlGLShowOrbs(false));
        return;
      }
      window.enableErrlGL && window.enableErrlGL();
      withGL(() => window.errlGLShowOrbs && window.errlGLShowOrbs(true));
    }

    function setRisingBubblesEnabled(enabled) {
      const canvas = document.getElementById('riseBubbles');
      if (canvas) canvas.style.display = enabled ? '' : 'none';
    }

    function setVignetteEnabled(enabled) {
      document.querySelectorAll('.vignette-frame').forEach((el) => {
        el.style.display = enabled ? '' : 'none';
      });
    }

    function applyDprCap(cap, { persist = true } = {}) {
      const numeric = typeof cap === 'number' && !Number.isNaN(cap)
        ? Math.max(0.5, Math.min(4, cap))
        : null;
      flags.dprCap = numeric;
      if (persist) saveFlags();
      try {
        if (numeric === null) {
          localStorage.removeItem('errl_debug_dpr');
        } else {
          localStorage.setItem('errl_debug_dpr', String(numeric));
        }
      } catch (_) {
        /* ignore */
      }
      if (typeof window.errlGLSetDprCap === 'function') {
        window.errlGLSetDprCap(numeric);
      }
    }

    function setPerfSafeEnabled(enabled) {
      const on = !!enabled;
      document.body.classList.toggle('perf-safe', on);
    }

    function applyAllFlags() {
      setPerfSafeEnabled(flags.perfSafe);
      setOverlayEnabled(flags.overlay);
      setOrbsEnabled(flags.orbs);
      setRisingBubblesEnabled(flags.risingBubbles);
      setVignetteEnabled(flags.vignette);
      applyDprCap(flags.dprCap, { persist: false });
    }

    function applyFlag(name, value) {
      switch (name) {
        case 'overlay':
          setOverlayEnabled(value);
          break;
        case 'orbs':
          setOrbsEnabled(value);
          break;
        case 'risingBubbles':
          setRisingBubblesEnabled(value);
          break;
        case 'vignette':
          setVignetteEnabled(value);
          break;
        case 'perfSafe':
          setPerfSafeEnabled(value);
          break;
        default:
          break;
      }
    }

    function setFlag(name, value) {
      if (!(name in flags)) {
        console.warn('[errlDebug] Unknown flag:', name);
        return { ...flags };
      }
      if (name === 'dprCap') {
        applyDprCap(value);
        console.info('[errlDebug] DPR cap set to', value === null ? 'default' : value);
        return { ...flags };
      }
      const boolValue = !!value;
      flags[name] = boolValue;
      saveFlags();
      applyFlag(name, boolValue);
      console.info('[errlDebug]', name, '=>', boolValue);
      return { ...flags };
    }

    const debugAPI = {
      config() {
        return { ...flags };
      },
      set(name, value) {
        return setFlag(name, value);
      },
      toggle(name) {
        if (!(name in flags) || name === 'dprCap') return { ...flags };
        return setFlag(name, !flags[name]);
      },
      perfSafe(on) {
        return setFlag('perfSafe', on == null ? !flags.perfSafe : !!on);
      },
      setDprCap(value, { reload = false } = {}) {
        applyDprCap(value);
        if (reload) setTimeout(() => window.location.reload(), 50);
        return { ...flags };
      },
      reset({ reload = false } = {}) {
        flags = { ...DEFAULT_FLAGS };
        overlayCache = null;
        saveFlags();
        try { localStorage.removeItem('errl_debug_dpr'); } catch (_) {}
        applyAllFlags();
        if (reload) setTimeout(() => window.location.reload(), 50);
        return { ...flags };
      },
      log() {
        console.table([{ ...flags }]);
        return { ...flags };
      },
    };

    try {
      Object.defineProperty(window, 'errlDebug', {
        value: debugAPI,
        configurable: true,
        enumerable: false,
      });
    } catch (e) {
      window.errlDebug = debugAPI;
    }

    window.__ERRL_DEBUG = window.__ERRL_DEBUG || {};
    window.__ERRL_DEBUG.flags = flags;

    // Only apply debug overrides when explicitly saved in localStorage (never silently disable UI features on default load)
    if (storedOverrides) {
      if ('perfSafe' in storedOverrides) setPerfSafeEnabled(flags.perfSafe);
      if (storedOverrides.overlay === false) setOverlayEnabled(false);
      if (storedOverrides.orbs === false) setOrbsEnabled(false);
      if (storedOverrides.risingBubbles === false) setRisingBubblesEnabled(false);
      if (storedOverrides.vignette === false) setVignetteEnabled(false);
      if (storedOverrides.dprCap !== undefined && storedOverrides.dprCap !== null) {
        applyDprCap(flags.dprCap, { persist: false });
      }
    }

    if (storedOverrides && (!flags.overlay || !flags.orbs || !flags.risingBubbles || !flags.vignette || flags.dprCap !== null)) {
      console.info('[errlDebug] Active flags:', { ...flags });
    }
  })();

  // Lightweight dev panel bootstrap (only loads when requested)
  (function bootstrapDevPanel(){
    let auto = false;
    try {
      auto = localStorage.getItem('errl_devpanel_auto') === '1';
    } catch (e) {
      auto = false;
    }
    const params = new URLSearchParams(window.location.search);
    if (!auto && !params.has('devpanel')) return;
    import('@shared/devpanel/runtime.ts')
      .then((mod) => mod.mountDevPanel())
      .catch((err) => console.warn('[devpanel] failed to mount', err));
  })();

  (function errlSettingsChromeAndResets(){
    /* Score HUD / reducer removed — ambient RB default (see cinematic redesign) */
    function applyCustomBaseFromBundle() {
      const u = (getBundle().ui) || {};
      const url = u.customBaseDataUrl;
      const el = document.getElementById('errlCustomBaseBg');
      if (!el) return;
      if (url && String(url).length < 3e6) {
        el.style.backgroundImage = 'url(' + JSON.stringify(String(url)) + ')';
        el.style.backgroundSize = 'cover';
        el.style.backgroundPosition = 'center';
        el.hidden = false;
      } else {
        el.style.backgroundImage = '';
        el.hidden = true;
      }
    }
    window.__errlApplyCustomBase = applyCustomBaseFromBundle;
    function syncPresetGates() {
      const a = document.getElementById('hudUnlockPresetScenes');
      const b = document.getElementById('hudUnlockMyPresets');
      const b1 = document.getElementById('hudPresetScenesBody');
      const h1 = document.getElementById('hudPresetScenesHead');
      const b2 = document.getElementById('hudMyPresetsBody');
      const h2 = document.getElementById('hudMyPresetsHead');
      const on1 = a && a.checked;
      const on2 = b && b.checked;
      if (b1) b1.style.display = on1 ? 'block' : 'none';
      if (h1) h1.style.display = on1 ? 'block' : 'none';
      if (b2) b2.style.display = on2 ? 'block' : 'none';
      if (h2) h2.style.display = on2 ? 'block' : 'none';
    }
    const RESET_TAB_LABELS = {
      home: 'Home', errl: 'Errl', rb: 'Bubbles', scene: 'Scene', pin: 'Pin',
      hud: 'HUD', bg: 'Background', hue: 'Hue & Color', nav: 'Nav Bubbles', glb: 'GL Particles', dev: 'Dev',
    };
    async function applyRepoTabReset(tab) {
      const repo = await loadRepoDefaults();
      if (!repo) { try { alert('Defaults not available.'); } catch (_) {} return; }
      const confirmLabel = RESET_TAB_LABELS[tab] || String(tab).toUpperCase();
      if (!window.confirm('Reset ' + confirmLabel + ' controls to Atmospheric default in this browser?')) return;
      const t = String(tab).toLowerCase();
      const withDormantSkip = (fn) => {
        const prevSkip = window.__errlHistorySkip;
        window.__errlHistorySkip = true;
        try { fn(); } finally {
          if (prevSkip) window.__errlHistorySkip = prevSkip;
          else delete window.__errlHistorySkip;
        }
      };

      if (t === 'rb' && repo.rb) {
        try { window.__errlStopRBAnimation && window.__errlStopRBAnimation(); } catch (_) {}
        const rbr = { ...repo.rb, interactionMode: repo.rb.interactionMode || 'ambient' };
        updateBundle((B) => { B.rb = rbr; });
        const ids = ['rbSpeed', 'rbDensity', 'rbScale', 'rbAlpha', 'rbWobble', 'rbFreq', 'rbMin', 'rbMax', 'rbSizeHz', 'rbJumboPct', 'rbJumboScale', 'rbAttract', 'rbAttractIntensity', 'rbRipples', 'rbRippleIntensity', 'rbInteractionMode', 'rbAdvAnimSpeed'];
        const u = {};
        ids.forEach((id) => { if (repo.ui && repo.ui[id] !== undefined) u[id] = repo.ui[id]; });
        u.rbInteractionMode = (repo.ui && repo.ui.rbInteractionMode) || rbr.interactionMode || 'ambient';
        applyUiSnapshot(u);
        if (window.__errlApplyRbBundle) window.__errlApplyRbBundle(getBundle().rb);
        return;
      }
      if (t === 'glb' && repo.gl && repo.gl.bubbles) {
        updateBundle((B) => {
          B.gl = B.gl || {};
          B.gl.bubbles = { ...repo.gl.bubbles };
        });
        withDormantSkip(() => {
          applyUiSnapshot({ bgSpeed: repo.ui.bgSpeed, bgDensity: repo.ui.bgDensity, glAlpha: repo.ui.glAlpha });
        });
        if (window.errlGLLoaded && window.errlGLSetBubbles) {
          window.errlGLSetBubbles({ ...repo.gl.bubbles, alpha: 0 });
        }
        return;
      }
      if (t === 'bg') {
        withDormantSkip(() => {
          applyUiSnapshot({
            glOverlayAlpha: repo.ui.glOverlayAlpha,
            glOverlayDX: repo.ui.glOverlayDX,
            glOverlayDY: repo.ui.glOverlayDY
          });
        });
        applyUiSnapshot({
          shimmerToggle: repo.ui.shimmerToggle,
          vignetteToggle: repo.ui.vignetteToggle,
        });
        if (window.errlGLLoaded && window.errlGLSetOverlay) {
          window.errlGLSetOverlay({ alpha: 0, dx: Number(repo.ui.glOverlayDX || 24), dy: Number(repo.ui.glOverlayDY || 18) });
        }
        updateBundle((B) => { B.ui = B.ui || {}; delete B.ui.customBaseDataUrl; });
        applyCustomBaseFromBundle();
        return;
      }
      if (t === 'errl' && repo.goo) {
        try { window.__errlStopGooAuto && window.__errlStopGooAuto(); } catch (_) {}
        try { window.__errlStopNavGradient && window.__errlStopNavGradient(); } catch (_) {}
        updateBundle((B) => { B.goo = JSON.parse(JSON.stringify(repo.goo)); });
        applyUiSnapshot({
          errlSize: repo.ui.errlSize,
          errlOutlineThickness: repo.ui.errlOutlineThickness,
          classicGooEnabled: repo.ui.classicGooEnabled,
          classicGooStrength: repo.ui.classicGooStrength,
          classicGooWobble: repo.ui.classicGooWobble,
          classicGooSpeed: repo.ui.classicGooSpeed,
          classicGooStrengthAuto: repo.ui.classicGooStrengthAuto,
          classicGooWobbleAuto: repo.ui.classicGooWobbleAuto,
          classicGooSpeedAuto: repo.ui.classicGooSpeedAuto,
          classicGooAutoSpeed: repo.ui.classicGooAutoSpeed,
          classicGooMouseReact: repo.ui.classicGooMouseReact,
        });
        withDormantSkip(() => {
          applyUiSnapshot({
            navWiggle: repo.ui.navWiggle,
            navFlow: repo.ui.navFlow,
            navGrip: repo.ui.navGrip,
            navDrip: repo.ui.navDrip,
            navVisc: repo.ui.navVisc
          });
        });
        if (window.errlGLLoaded && window.errlGLSetGoo) {
          window.errlGLSetGoo({ speed: 0, visible: false });
        }
        return;
      }
      if (t === 'nav' && repo.ui) {
        try { localStorage.removeItem('errl_nav_skin_pref_v1'); } catch (_) {}
        updateBundle((B) => {
          B.nav = { goo: {}, skin: { kind: 'proc' }, skinMode: 'all', bubbleSkins: {} };
        });
        applyUiSnapshot({
          navOrbitSpeed: repo.ui.navOrbitSpeed,
          navRadius: repo.ui.navRadius,
          navOrbSize: repo.ui.navOrbSize,
          glOrbsToggle: repo.ui.glOrbsToggle
        });
        if (window.errlGLLoaded && window.errlGLShowOrbs) {
          window.errlGLShowOrbs(false);
        }
        if (window.__errlRefreshNavSkins) window.__errlRefreshNavSkins();
        return;
      }
      if (t === 'scene' && repo.scene) {
        try { localStorage.removeItem('errl_scene_last_preset_v1'); } catch (_) {}
        updateBundle((B) => { B.scene = JSON.parse(JSON.stringify(repo.scene)); });
        if (window.errlSceneControls && typeof window.errlSceneControls.reloadFromStorage === 'function') {
          window.errlSceneControls.reloadFromStorage();
        }
        applyUiSnapshot({
          rbInteractionMode: (repo.ui && repo.ui.rbInteractionMode) || 'ambient',
          rbWobble: repo.ui.rbWobble,
          rbFreq: repo.ui.rbFreq,
          rbAlpha: repo.ui.rbAlpha,
          navOrbitSpeed: repo.ui.navOrbitSpeed,
          navRadius: repo.ui.navRadius,
          hueEnabled: repo.ui.hueEnabled,
          shimmerToggle: repo.ui.shimmerToggle,
          vignetteToggle: repo.ui.vignetteToggle,
        });
        try { window.dispatchEvent(new CustomEvent('errl:scene-preset-reset')); } catch (_) {}
        return;
      }
      if (t === 'pin') {
        const resetBtn = document.querySelector('[data-colorizer-action="reset"]');
        if (resetBtn) resetBtn.click();
        return;
      }
      if (t === 'hue' && repo.hue) {
        try {
          if (window.ErrlHueController) {
            window.ErrlHueController.pauseTimeline && window.ErrlHueController.pauseTimeline();
            window.ErrlHueController.stopAnimation && window.ErrlHueController.stopAnimation();
          }
        } catch (_) {}
        updateBundle((B) => { B.hue = JSON.parse(JSON.stringify(repo.hue)); });
        if (window.__errlApplyHueLayers && repo.hue.layers) window.__errlApplyHueLayers(repo.hue.layers);
        withDormantSkip(() => {
          applyUiSnapshot({
            hueTarget: (repo.ui && repo.ui.hueTarget) || 'nav',
            hueEnabled: false,
            hueShift: (repo.ui && repo.ui.hueShift) || '0',
            hueSat: (repo.ui && repo.ui.hueSat) || '1',
            hueInt: (repo.ui && repo.ui.hueInt) || '1',
            hueTimeline: '0'
          });
        });
        return;
      }
      if (t === 'hud' && repo.ui) {
        try {
          localStorage.removeItem('errl_phone_size_v1');
          localStorage.removeItem('errl_phone_mobile_large_v1');
          localStorage.removeItem('errl_portal_last_preset_v1');
        } catch (_) {}
        updateBundle((B) => {
          B.ui = B.ui || {};
          B.ui.glMood = 'off';
          B.ui.zenModeToggle = false;
          delete B.ui.errlPhonePanelSize;
          B.ui.errlPhoneMobileLarge = false;
        });
        applyUiSnapshot({
          zenModeToggle: false,
          errlPhoneMobileLarge: false,
          audioEnabled: repo.ui.audioEnabled, audioMaster: repo.ui.audioMaster, audioBass: repo.ui.audioBass,
          prefReduce: repo.ui.prefReduce, prefContrast: repo.ui.prefContrast, prefInvert: repo.ui.prefInvert
        });
        const ps = document.getElementById('presetStatus');
        if (ps) ps.textContent = 'No preset applied yet.';
        if (window.__errlSyncGlMoodFromBundle) window.__errlSyncGlMoodFromBundle();
        if (window.__errlSyncZenFromBundle) window.__errlSyncZenFromBundle();
        return;
      }
      if (t === 'dev' && repo.ui) {
        applyUiSnapshot({ portalShowDesignNav: !!repo.ui.portalShowDesignNav });
        return;
      }
    }
    let repoTabResetInFlight = false;
    function bindRepoTabResetButtons() {
      const buttons = Array.from(document.querySelectorAll('[data-tab-reset]'));
      buttons.forEach((btn) => {
        btn.addEventListener('click', async () => {
          const tab = btn.getAttribute('data-tab-reset');
          if (!tab || repoTabResetInFlight) return;
          repoTabResetInFlight = true;
          btn.disabled = true;
          try {
            await applyRepoTabReset(tab);
            if (typeof window.__errlSyncHomeControls === 'function') window.__errlSyncHomeControls();
          } finally {
            btn.disabled = false;
            repoTabResetInFlight = false;
          }
        });
      });
    }
    bindRepoTabResetButtons();
    const up = document.getElementById('errlCustomBaseUpload');
    if (up) {
      on(up, 'change', (e) => {
        const f = e.target && e.target.files && e.target.files[0];
        if (!f) return;
        if (f.size > 2.5e6) { try { alert('Image too large; try a smaller file.'); } catch (_) {} return; }
        const rdr = new FileReader();
        rdr.onload = () => {
          const u = rdr.result;
          updateBundle((B) => { B.ui = B.ui || {}; B.ui.customBaseDataUrl = u; });
          applyCustomBaseFromBundle();
        };
        rdr.readAsDataURL(f);
      });
    }
    const clr = document.getElementById('errlCustomBaseClear');
    if (clr) {
      on(clr, 'click', () => {
        const up2 = document.getElementById('errlCustomBaseUpload');
        if (up2) up2.value = '';
        updateBundle((B) => { if (B.ui) delete B.ui.customBaseDataUrl; });
        applyCustomBaseFromBundle();
      });
    }
    const g1 = document.getElementById('hudUnlockPresetScenes');
    const g2 = document.getElementById('hudUnlockMyPresets');
    if (g1) on(g1, 'change', () => { updateBundle((B) => { B.ui = B.ui || {}; B.ui.hudUnlockPresetScenes = !!g1.checked; }); syncPresetGates(); });
    if (g2) on(g2, 'change', () => { updateBundle((B) => { B.ui = B.ui || {}; B.ui.hudUnlockMyPresets = !!g2.checked; }); syncPresetGates(); });
    settingsReady.then(() => {
      applyCustomBaseFromBundle();
      const bu = (getBundle().ui) || {};
      if (g1) g1.checked = !!bu.hudUnlockPresetScenes;
      if (g2) g2.checked = !!bu.hudUnlockMyPresets;
      syncPresetGates();
      const m = document.getElementById('rbInteractionMode');
      const d = document.getElementById('rbDensity');
      if (m && d && m.value === 'collect') d.setAttribute('max', '2.5');
    });
  })();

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