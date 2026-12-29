(() => {
  // Known layers and selectors
const LAYERS: Record<string, { label: string; selectors?: string[]; type?: string }> = {
    background: { label: 'Background', selectors: ['.errl-bg .base', '.errl-bg .shimmer', '.vignette-frame'] },
    riseBubbles: { label: 'Rising Bubbles', selectors: ['#riseBubbles', '#riseBubblesFront'] },
    nav: { label: 'Navigation', selectors: ['.nav-orbit .bubble'] },
    glOverlay: { label: 'GL Overlay', type: 'webglOverlay' },
    bgBubbles: { label: 'GL Background Bubbles', type: 'webglBubbles' },
  };

const DEFAULT_LAYER_STATE = { hue: 0, saturation: 1.0, intensity: 1.0, enabled: false };

  const SETTINGS_KEY = 'errl_portal_settings_v1';
  const LEGACY_KEY = 'errl_hue_layers';
  function readBundle(): any {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }
  function writeBundle(bundle: any) {
    try {
      if ((window as any).__errlHistorySkip && !readBundle()) return;
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(bundle));
      if (typeof document !== 'undefined' && bundle && typeof bundle === 'object') {
        const bgHue = bundle.hue?.layers?.background || null;
        const ui = bundle.ui || {};
        const hueDeg = bgHue && Number.isFinite(Number(bgHue.hue)) ? Math.round(((Number(bgHue.hue) % 360) + 360) % 360) : 0;
        const sat = bgHue && Number.isFinite(Number(bgHue.saturation)) ? Number(bgHue.saturation) : 1;
        const intensity = bgHue && Number.isFinite(Number(bgHue.intensity)) ? Number(bgHue.intensity) : 1;
        let prevCookie: Record<string, any> = {};
        try {
          const hit = document.cookie.split('; ').find((p) => p.startsWith('errl_fx_v1='));
          if (hit) prevCookie = JSON.parse(decodeURIComponent(hit.slice('errl_fx_v1='.length))) || {};
        } catch (_) {}
        const compact = {
          ...prevCookie,
          h: hueDeg,
          s: Math.round(Math.max(0, Math.min(2.6, sat)) * 100),
          b: Math.round(100 + (0.05 + 0.25 * intensity) * 10),
          he: bgHue?.enabled ? 1 : 0,
          sh: ui.bgShimmer === '0' || ui.bgShimmer === false ? 0 : 1,
          vg: ui.bgVignette === '0' || ui.bgVignette === false ? 0 : 1,
          st: ui.bgStars === '0' || ui.bgStars === false ? 0 : 1,
          pr: typeof bundle.scene?.preset === 'string' ? bundle.scene.preset : 'atmospheric',
        };
        const host = (window.location?.hostname || '').toLowerCase();
        const domainAttr = host === 'errl.wtf' || host.endsWith('.errl.wtf') ? '; Domain=.errl.wtf' : '';
        const secureAttr = window.location?.protocol === 'https:' ? '; Secure' : '';
        document.cookie = `errl_fx_v1=${encodeURIComponent(JSON.stringify(compact))}; Path=/; Max-Age=31536000; SameSite=Lax${domainAttr}${secureAttr}`;
      }
    } catch (e) {}
  }

  const HueController: any = {
    layers: Object.keys(LAYERS).reduce((acc: any, k) => {
      acc[k] = { ...DEFAULT_LAYER_STATE };
      return acc;
    }, {} as any),
    currentTarget: 'nav',

    cssEnabled: true,
    webglEnabled: true,

    webglRefs: {
      bgBubbles: null,
      glOverlay: null,
    } as any,

    webglFilters: {
      bgBubbles: null,
      glOverlay: null,
    } as any,

    // Global master timeline (fixed speed)
    master: {
      playing: false,
      anchorTime: 0,
      baseHue: 0, // 0..360 starting hue when (re)anchored
      periodMs: 45000, // one full cycle every 45s
      raf: 0,
    },

    // Legacy per-layer animation (kept for compatibility)
    animation: {
      active: false,
      startTime: 0,
      speed: 1.0,
      layer: 'nav',
      mode: 'loop' as 'loop' | 'ping',
    },

    init() {
      this.loadSettings();
      this.ensureClasses();
      this.applyAllCSS();
      this.clearErrlFilters();
      // start master timeline
      this.master.anchorTime = Date.now();
      this.pauseTimeline();
      this.tickMaster();
      this.triggerUpdate(this.currentTarget);
      return this;
    },

    getLayers() {
      return Object.keys(LAYERS).map((k) => ({ key: k, label: (LAYERS as any)[k].label }));
    },

    getSettings(layer: string = this.currentTarget) {
      const target = this.layers[layer] ? layer : this.currentTarget;
      return { ...this.layers[target] };
    },

    setTarget(layer: string) {
      if ((LAYERS as any)[layer]) this.currentTarget = layer;
    },

    registerWebGLLayer(layerKey: 'bgBubbles' | 'glOverlay', ref: any) {
      if (!(layerKey in this.webglRefs)) return;
      this.webglRefs[layerKey] = ref;
      this.applyWebGLLayer(layerKey);
    },

    ensureClasses() {
      const addClass = (sel: string) => {
        document.querySelectorAll(sel).forEach((el) => {
          (el as HTMLElement).classList.add('hue-controlled');
        });
      };
      for (const k of Object.keys(LAYERS)) {
        if ((LAYERS as any)[k].selectors) {
          for (const s of (LAYERS as any)[k].selectors as string[]) addClass(s);
        }
      }
    },

    applyLayerCSS(layer: string) {
      if (!this.cssEnabled) return;
      const def = (LAYERS as any)[layer];
      if (!def || !def.selectors) return;
      const st = this.layers[layer];
      const deg = ((st.hue % 360) + 360) % 360;
      const sat = Math.max(0, st.saturation);
      const mixBoost = 0.05 + 0.25 * st.intensity;
      const brightPct = (100 + mixBoost * 10);
      for (const sel of def.selectors as string[]) {
        document.querySelectorAll(sel).forEach((el) => {
          const node = el as HTMLElement;
          // Use variables so other animations (bubble shine/hover) don't override hue by writing `filter:`.
          node.style.setProperty('--errlHueDeg', `${deg}deg`);
          node.style.setProperty('--errlHueSatPct', `${(sat * 100).toFixed(0)}%`);
          node.style.setProperty('--errlHueBrightPct', `${brightPct.toFixed(0)}%`);
          node.classList.toggle('hue-enabled', !!st.enabled);
          // Clear any legacy inline filters so CSS can compose consistently.
          node.style.removeProperty('filter');
          node.style.removeProperty('webkitFilter');
        });
      }
    },

    applyAllCSS() {
      for (const k of Object.keys(LAYERS)) this.applyLayerCSS(k);
    },

    clearErrlFilters() {
      const selectors = ['#errlCenter', '#errlInlineSVG', '.errl-svg'];
      selectors.forEach((sel) => {
        document.querySelectorAll(sel).forEach((el) => {
          (el as HTMLElement).style.removeProperty('filter');
          (el as HTMLElement).style.removeProperty('webkitFilter');
        });
      });
    },

    // Global master timeline: fixed-speed hue sweep
    tickMaster() {
      cancelAnimationFrame(this.master.raf);
      const step = () => {
        if (this.master.playing) {
          const now = Date.now();
          const t = (now - this.master.anchorTime) / this.master.periodMs; // cycles
          const h = (this.master.baseHue + (t * 360)) % 360;
          // apply same hue to all layers (respect enabled/intensity per layer)
          for (const k of Object.keys(this.layers)) {
            this.layers[k].hue = h;
            this.applyLayerCSS(k);
            this.applyWebGLLayer(k as any);
          }
        }
        this.master.raf = requestAnimationFrame(step);
      };
      this.master.raf = requestAnimationFrame(step);
    },

    setTimeline(hue: number) {
      // scrub global hue without changing speed
      const clamped = (((hue % 360) + 360) % 360);
      this.master.baseHue = clamped;
      this.master.anchorTime = Date.now();
      // apply immediately
      for (const k of Object.keys(this.layers)) {
        this.layers[k].hue = clamped;
        this.applyLayerCSS(k);
        this.applyWebGLLayer(k as any);
      }
      this.persist();
    },
    playTimeline() { if (!this.master.playing) { this.master.playing = true; this.master.anchorTime = Date.now(); } },
    pauseTimeline() { this.master.playing = false; },
    toggleTimeline() { this.master.playing ? this.pauseTimeline() : this.playTimeline(); },

    applyWebGLLayer(layer: 'bgBubbles' | 'glOverlay') {
      if (!this.webglEnabled || !(window as any).ErrlHueFilter) return;
      const st = this.layers[layer];
      if (layer === 'bgBubbles') {
        const fx = this.webglRefs.bgBubbles;
        const ensureFilter = () => {
          if (!this.webglFilters.bgBubbles) this.webglFilters.bgBubbles = new (window as any).ErrlHueFilter();
          const F = this.webglFilters.bgBubbles; F.hue = st.hue; F.saturation = st.saturation; F.intensity = st.intensity; return F;
        };
        const applyToSprites = (sprites: any[]) => {
          const F = ensureFilter();
          sprites.forEach((s: any) => {
            if (!s) return;
            s.filters = (s.filters || []).filter((f: any) => !(f instanceof (window as any).ErrlHueFilter));
            if (st.enabled) s.filters.push(F);
          });
        };
        if (Array.isArray(fx)) {
          fx.forEach((layer: any) => { if (layer && Array.isArray(layer.sprites)) applyToSprites(layer.sprites); });
        } else if (fx && Array.isArray(fx.sprites)) {
          applyToSprites(fx.sprites);
        }
      } else if (layer === 'glOverlay') {
        const spr = this.webglRefs.glOverlay;
        if (spr) {
          if (!this.webglFilters.glOverlay) this.webglFilters.glOverlay = new (window as any).ErrlHueFilter();
          const F = this.webglFilters.glOverlay;
          F.hue = st.hue; F.saturation = st.saturation; F.intensity = st.intensity;
          spr.filters = (spr.filters || []).filter((f: any) => !(f instanceof (window as any).ErrlHueFilter));
          if (st.enabled) spr.filters.push(F);
        }
      }
    },

    setHue(hue: number, layer: string = this.currentTarget) {
      this.layers[layer].hue = (((hue % 360) + 360) % 360);
      this.persist(); this.applyLayerCSS(layer); this.applyWebGLLayer(layer); this.triggerUpdate(layer);
    },
    setSaturation(sat: number, layer: string = this.currentTarget) {
      this.layers[layer].saturation = Math.max(0, Math.min(2, sat));
      this.persist(); this.applyLayerCSS(layer); this.applyWebGLLayer(layer); this.triggerUpdate(layer);
    },
    setIntensity(inten: number, layer: string = this.currentTarget) {
      this.layers[layer].intensity = Math.max(0, Math.min(1, inten));
      this.persist(); this.applyLayerCSS(layer); this.applyWebGLLayer(layer); this.triggerUpdate(layer);
    },
    setEnabled(on: boolean, layer: string = this.currentTarget) {
      this.layers[layer].enabled = !!on;
      this.persist(); this.applyLayerCSS(layer); this.applyWebGLLayer(layer); this.triggerUpdate(layer);
    },

    applyTheme(layerOrTheme: string, maybeTheme?: string) {
      const layer = maybeTheme !== undefined ? layerOrTheme : this.currentTarget;
      const theme = maybeTheme !== undefined ? maybeTheme : layerOrTheme;
      const themes: Record<string, any> = {
        normal: { hue: 0, saturation: 1.0, intensity: 1.0 },
        warm: { hue: 30, saturation: 1.1, intensity: 1.0 },
        cool: { hue: 180, saturation: 1.05, intensity: 1.0 },
        electric: { hue: 270, saturation: 1.3, intensity: 1.0 },
        sunset: { hue: 15, saturation: 1.25, intensity: 1.0 },
        ocean: { hue: 200, saturation: 1.15, intensity: 1.0 },
        forest: { hue: 120, saturation: 1.1, intensity: 1.0 },
      };
      const cfg = themes[theme];
      if (!cfg || !this.layers[layer]) return;
      Object.assign(this.layers[layer], cfg);
      this.persist(); this.applyLayerCSS(layer); this.applyWebGLLayer(layer); this.triggerUpdate(layer);
    },

    toggleAnimation(speed = 1, layer: string = this.currentTarget) {
      if (this.animation.active) this.stopAnimation(); else this.startAnimation(speed, layer);
    },
    startAnimation(speed = 1, layer: string = this.currentTarget, mode: 'loop'|'ping' = 'loop') {
      this.animation.active = true; this.animation.startTime = Date.now(); this.animation.speed = speed; this.animation.layer = layer; this.animation.mode = mode; this.animationLoop();
    },
    stopAnimation() { this.animation.active = false; },
    animationLoop() {
      if (!this.animation.active) return;
      const elapsed = Date.now() - this.animation.startTime;
      const cycle = 15000 / this.animation.speed;
      const base = (elapsed % cycle) / cycle;
      const p = (this.animation.mode === 'ping') ? Math.abs(base*2 - 1) : base; // 0..1
      const h = p * 360;
      const L = this.animation.layer;
      this.layers[L].hue = h;
      this.applyLayerCSS(L); this.applyWebGLLayer(L); this.triggerUpdate(L);
      requestAnimationFrame(() => this.animationLoop());
    },

    triggerUpdate(layer: string) {
      const event = new CustomEvent('hueUpdate', { detail: { layer, state: { ...this.layers[layer] } } });
      document.dispatchEvent(event);
    },

    persist() {
      try {
        const bundle = readBundle() || { version: 3, ui: {}, hue: { layers: {} } };
        if (typeof bundle.version !== 'number' || bundle.version < 3) bundle.version = 3;
        bundle.hue = bundle.hue || {};
        bundle.hue.layers = this.layers;
        writeBundle(bundle);
      } catch (e) {}
    },
    loadSettings() {
      try {
        const bundle = readBundle();
        const obj = bundle && bundle.hue && bundle.hue.layers ? bundle.hue.layers : null;
        if (obj && typeof obj === 'object') {
          for (const k of Object.keys(this.layers)) {
            if ((obj as any)[k]) {
              this.layers[k] = Object.assign({}, DEFAULT_LAYER_STATE, (obj as any)[k]);
              this.layers[k].enabled = false;
            }
          }
          return;
        }

        // Legacy fallback (one-time migration)
        const rawLegacy = localStorage.getItem(LEGACY_KEY);
        if (rawLegacy) {
          const legacyObj = JSON.parse(rawLegacy);
          if (legacyObj && typeof legacyObj === 'object') {
            for (const k of Object.keys(this.layers)) {
              if ((legacyObj as any)[k]) {
                this.layers[k] = Object.assign({}, DEFAULT_LAYER_STATE, (legacyObj as any)[k]);
                this.layers[k].enabled = false;
              }
            }
            // Persist into unified bundle + clear legacy
            const nextBundle = readBundle() || { version: 3, ui: {}, hue: { layers: {} } };
            if (typeof nextBundle.version !== 'number' || nextBundle.version < 3) nextBundle.version = 3;
            nextBundle.hue = nextBundle.hue || {};
            nextBundle.hue.layers = this.layers;
            writeBundle(nextBundle);
            try { localStorage.removeItem(LEGACY_KEY); } catch (e) {}
          }
        }
      } catch (e) {}
    },

    reset(layer: string | null = null) {
      if (layer && this.layers[layer]) {
        this.layers[layer] = { ...DEFAULT_LAYER_STATE };
        this.persist(); this.applyLayerCSS(layer); this.applyWebGLLayer(layer); this.triggerUpdate(layer);
        return;
      }
      for (const k of Object.keys(this.layers)) {
        this.layers[k] = { ...DEFAULT_LAYER_STATE } as any;
        this.applyLayerCSS(k); this.applyWebGLLayer(k);
      }
      this.persist(); this.triggerUpdate(this.currentTarget);
    },

    // Allow registering additional DOM selectors as taggable layers
    registerDOMLayer(key: string, selectors: string[], label: string = key) {
      (LAYERS as any)[key] = { label, selectors };
      if (!this.layers[key]) this.layers[key] = { ...DEFAULT_LAYER_STATE };
      this.ensureClasses();
      this.applyLayerCSS(key);
    },
  };

  (window as any).ErrlHueController = HueController;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => HueController.init());
  } else {
    HueController.init();
  }
})();
