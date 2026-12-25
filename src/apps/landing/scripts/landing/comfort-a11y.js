/**
 * Comfort & Accessibility controller (syncs Phone HUD, Comfort popover, OS reduced-motion, Vibe Invert, Alt+M).
 * Extracted from portal-app.js — see docs/PORTAL_MAP.md.
 */
export function initComfortA11y({ MOTION, setMotionMultiplier }) {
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
}
