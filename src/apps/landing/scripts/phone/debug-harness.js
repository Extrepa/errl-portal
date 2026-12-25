/**
 * Debug harness & Dev Panel bootstrap (perfSafe, DPR cap, layer toggles).
 * Extracted from portal-app.js — see docs/PORTAL_MAP.md.
 */
const $ = (id) => document.getElementById(id);

export function initDebugHarness({ on, clamp }) {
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
}
