/**
 * Zen Mode & Idle Auto Zen controller (hides nav chrome and wakes on any user input).
 * Extracted from portal-app.js — see docs/PORTAL_MAP.md.
 */
import { getBundle } from '../phone/state-bundle.js';

const $ = (id) => document.getElementById(id);

export function initZenMode({ on, updateBundle, markHistoryBaseline, isHistoryReady }) {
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
      if (!isHistoryReady()) markHistoryBaseline();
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
}
