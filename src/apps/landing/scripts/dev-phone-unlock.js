/**
 * Errl Phone discoverability: double-tap Errl on touch, hold on desktop.
 * Initial lock/unlock classes are set by boot-shell.js before first paint.
 */
(function errlDevPhoneUnlock() {
  const DEV_KEY = 'errl_dev_unlock_v1';
  const DEFAULTS = {
    longPressMs: 800,
    doubleTapMs: 350,
    moveCancelPx: 12,
  };

  let config = { ...DEFAULTS };

  function loadConfig() {
    fetch('./apps/landing/config/scene-defaults.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const unlock = json && json.devPhoneUnlock;
        if (!unlock) return;
        if (typeof unlock.longPressMs === 'number') config.longPressMs = unlock.longPressMs;
        if (typeof unlock.doubleTapMs === 'number') config.doubleTapMs = unlock.doubleTapMs;
        if (typeof unlock.moveCancelPx === 'number') config.moveCancelPx = unlock.moveCancelPx;
      })
      .catch(() => {});
  }

  function isDevUrl() {
    try {
      return new URLSearchParams(window.location.search).get('dev') === '1';
    } catch (_) {
      return false;
    }
  }

  function isUnlocked() {
    try {
      return isDevUrl() || localStorage.getItem(DEV_KEY) === 'true';
    } catch (_) {
      return isDevUrl();
    }
  }

  function isMainScene() {
    return document.body && document.body.classList.contains('errl-scene-main');
  }

  function isNavBubbleTarget(target) {
    if (!(target instanceof Element)) return false;
    return !!target.closest('.errl-metaball-link, #navOrbit .bubble, #navOrbitBehind .bubble');
  }

  function pointInErrl(clientX, clientY) {
    const errl = document.getElementById('errl');
    if (!errl) return false;
    const r = errl.getBoundingClientRect();
    return clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
  }

  function unlock() {
    try {
      localStorage.setItem(DEV_KEY, 'true');
    } catch (_) {}
    document.body.classList.remove('errl-phone-hidden');
    document.body.classList.add('errl-phone-unlocked');
    const errl = document.getElementById('errl');
    if (errl) errl.classList.remove('errl-long-press-active');
    try {
      navigator.vibrate?.(40);
    } catch (_) {}
    window.dispatchEvent(new CustomEvent('errl:dev-phone-unlocked'));
  }

  function bindErrlUnlockGestures() {
    if (document.documentElement.dataset.devUnlockBound === '1') return;
    document.documentElement.dataset.devUnlockBound = '1';

    let pressTimer = null;
    let startX = 0;
    let startY = 0;
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;

    const clearPress = () => {
      if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
      const errl = document.getElementById('errl');
      if (errl) errl.classList.remove('errl-long-press-active');
    };

    const isTouchLike = (pointerType) => pointerType === 'touch' || pointerType === 'pen';

    const tryDoubleTap = (ev) => {
      const now = performance.now();
      const dx = ev.clientX - lastTapX;
      const dy = ev.clientY - lastTapY;
      if (now - lastTapTime <= config.doubleTapMs && Math.hypot(dx, dy) <= config.moveCancelPx) {
        lastTapTime = 0;
        unlock();
        return true;
      }
      lastTapTime = now;
      lastTapX = ev.clientX;
      lastTapY = ev.clientY;
      return false;
    };

    document.addEventListener(
      'pointerdown',
      (ev) => {
        if (isUnlocked() || !isMainScene()) return;
        if (isNavBubbleTarget(ev.target)) return;
        if (!pointInErrl(ev.clientX, ev.clientY)) return;

        if (isTouchLike(ev.pointerType)) {
          if (tryDoubleTap(ev)) {
            ev.preventDefault();
          }
          return;
        }

        clearPress();
        startX = ev.clientX;
        startY = ev.clientY;
        const errl = document.getElementById('errl');
        if (errl) errl.classList.add('errl-long-press-active');
        pressTimer = setTimeout(() => {
          pressTimer = null;
          unlock();
        }, config.longPressMs);
      },
      { capture: true },
    );

    document.addEventListener(
      'pointermove',
      (ev) => {
        if (!pressTimer) return;
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (Math.hypot(dx, dy) > config.moveCancelPx) clearPress();
      },
      { capture: true },
    );

    ['pointerup', 'pointercancel'].forEach((evName) => {
      document.addEventListener(evName, clearPress, { capture: true });
    });

    document.addEventListener(
      'contextmenu',
      (ev) => {
        if (isUnlocked() || !isMainScene()) return;
        if (!pointInErrl(ev.clientX, ev.clientY)) return;
        ev.preventDefault();
      },
      { capture: true },
    );

    document.addEventListener(
      'selectstart',
      (ev) => {
        if (isUnlocked() || !isMainScene()) return;
        if (!pointInErrl(ev.clientX, ev.clientY)) return;
        ev.preventDefault();
      },
      { capture: true },
    );
  }

  loadConfig();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindErrlUnlockGestures);
  } else {
    bindErrlUnlockGestures();
  }

  window.errlDevPhoneUnlock = { isUnlocked: isUnlocked, unlock: unlock };
})();
