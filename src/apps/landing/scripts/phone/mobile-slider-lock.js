/**
 * Small-screen & touch scroll-safe slider lock for Errl Phone.
 * Locks `<input type="range">` controls by default on narrow/coarse-pointer screens
 * so vertical thumb swipes never accidentally scrub slider values.
 * Deliberately omits `id` attributes on injected controls so snapshotUiControls()
 * never serializes transient UI chrome into bundle.ui.
 */
import { STORAGE_KEYS } from '../portal-constants.js';

const LOCK_KEY = STORAGE_KEYS.MOBILE_SLIDER_LOCK;
const MOBILE_QUERY = '(max-width: 640px), (pointer: coarse)';
const GROUP_SELECTOR = '.phone-card, .phone-accordion__body, .phone-reveal-acc__body, #navClassicLayoutPane';
const SLIDER_ROW_SELECTOR = '.phone-anim-row, .sliderRow, .phone-home__slider-row, .phone-home__bubble-control';
const INTERACTIVE_EXCLUDE = 'button, a, select, input[type="checkbox"], input[type="radio"], input[type="text"], input[type="file"], summary, label.autoToggle, label.phone-check-row, label.phone-inline-toggle';
const TAP_MAX_MOVE = 8;
const TAP_MAX_MS = 350;

function readEnabledPref() {
  try {
    return localStorage.getItem(LOCK_KEY) !== '0';
  } catch (_) {
    return true;
  }
}

function writeEnabledPref(enabled) {
  try {
    localStorage.setItem(LOCK_KEY, enabled ? '1' : '0');
  } catch (_) {}
}

function hasUsableRangeSlider(groupEl) {
  const ranges = groupEl.querySelectorAll('input[type="range"]');
  for (let i = 0; i < ranges.length; i += 1) {
    const r = ranges[i];
    if (r.closest('#rbLegacySyncProxies')) continue;
    // Skip sliders that belong to a nested lock group
    const owner = r.closest(GROUP_SELECTOR);
    if (owner && owner !== groupEl) continue;
    return true;
  }
  return false;
}

function updateToggleButton(btn, unlocked) {
  if (!btn) return;
  btn.textContent = unlocked ? '🔓 Done' : '🔒 Edit';
  btn.setAttribute('aria-pressed', unlocked ? 'true' : 'false');
  btn.title = unlocked ? 'Lock sliders for safe scrolling' : 'Unlock sliders in this section';
  btn.classList.toggle('is-unlocked', unlocked);
}

function updateGroupVisual(groupEl, unlocked) {
  if (!groupEl) return;
  if (unlocked) groupEl.setAttribute('data-slider-group-unlocked', '1');
  else groupEl.removeAttribute('data-slider-group-unlocked');

  const btn = groupEl.querySelector('[data-slider-lock-toggle]');
  if (btn && btn.closest(GROUP_SELECTOR) === groupEl) {
    updateToggleButton(btn, unlocked);
  }
  const bar = groupEl.querySelector(':scope > .phone-slider-lock-bar');
  if (bar) {
    const hint = bar.querySelector('.phone-slider-lock-bar__hint');
    if (hint) hint.textContent = unlocked ? 'Editing sliders — Done or scroll away to lock' : 'Sliders locked for scroll';
    bar.classList.toggle('is-unlocked', unlocked);
  }
}

export function initMobileSliderLock({ panel, contentWrapper, prefCheckbox = null } = {}) {
  if (!panel || !contentWrapper) return null;

  let enabledPref = readEnabledPref();
  const mq = typeof window.matchMedia === 'function' ? window.matchMedia(MOBILE_QUERY) : null;
  let unlockedGroup = null;
  let unlockScrollTop = 0;
  let internalMutation = false;
  let syncRaf = 0;
  let pulseTimer = 0;
  let pointerState = null;

  function isActive() {
    const isSmallOrTouch = mq ? mq.matches : window.innerWidth <= 640;
    return Boolean(enabledPref && isSmallOrTouch);
  }

  function clearPulse() {
    if (pulseTimer) {
      window.clearTimeout(pulseTimer);
      pulseTimer = 0;
    }
    panel.querySelectorAll('.is-just-unlocked').forEach((el) => el.classList.remove('is-just-unlocked'));
  }

  function lockAll() {
    clearPulse();
    if (unlockedGroup) {
      updateGroupVisual(unlockedGroup, false);
      unlockedGroup = null;
    }
    panel.querySelectorAll('[data-slider-group-unlocked="1"]').forEach((el) => {
      updateGroupVisual(el, false);
    });
  }

  function unlockGroup(groupEl, { pulse = false } = {}) {
    if (!groupEl || !isActive()) return;
    if (unlockedGroup && unlockedGroup !== groupEl) {
      updateGroupVisual(unlockedGroup, false);
    }
    unlockedGroup = groupEl;
    unlockScrollTop = contentWrapper.scrollTop || 0;
    updateGroupVisual(groupEl, true);
    if (pulse) {
      clearPulse();
      groupEl.classList.add('is-just-unlocked');
      pulseTimer = window.setTimeout(() => {
        groupEl.classList.remove('is-just-unlocked');
        pulseTimer = 0;
      }, 450);
    }
  }

  function ensureToggleControl(groupEl) {
    // Direct card header pill
    if (groupEl.classList.contains('phone-card')) {
      const head = groupEl.querySelector(':scope > .phone-card__head');
      if (head) {
        let btn = head.querySelector(':scope > [data-slider-lock-toggle]');
        if (!btn) {
          btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'phone-slider-lock-btn';
          btn.setAttribute('data-slider-lock-toggle', '');
          updateToggleButton(btn, groupEl === unlockedGroup);
          head.appendChild(btn);
        }
        return;
      }
    }

    // Nav > Mode inline Orbit & Spacing section header
    if (groupEl.id === 'navClassicLayoutPane') {
      const titleEl = groupEl.querySelector('#navClassicLayoutTitle');
      if (titleEl) {
        let btn = titleEl.querySelector(':scope > [data-slider-lock-toggle]');
        if (!btn) {
          btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'phone-slider-lock-btn';
          btn.setAttribute('data-slider-lock-toggle', '');
          updateToggleButton(btn, groupEl === unlockedGroup);
          titleEl.appendChild(btn);
        }
        return;
      }
    }

    // Accordion bodies & headerless cards: compact single-line lock bar
    let bar = groupEl.querySelector(':scope > .phone-slider-lock-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'phone-slider-lock-bar';
      const hint = document.createElement('span');
      hint.className = 'phone-slider-lock-bar__hint';
      hint.textContent = 'Sliders locked for scroll';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'phone-slider-lock-btn';
      btn.setAttribute('data-slider-lock-toggle', '');
      updateToggleButton(btn, groupEl === unlockedGroup);
      bar.append(hint, btn);
      groupEl.prepend(bar);
    }
  }

  function removeToggleControl(groupEl) {
    const bar = groupEl.querySelector(':scope > .phone-slider-lock-bar');
    if (bar) bar.remove();
    const headBtn = groupEl.querySelector(':scope > .phone-card__head > [data-slider-lock-toggle]');
    if (headBtn) headBtn.remove();
    if (groupEl.id === 'navClassicLayoutPane') {
      const titleBtn = groupEl.querySelector('#navClassicLayoutTitle > [data-slider-lock-toggle]');
      if (titleBtn) titleBtn.remove();
    }
  }

  function syncActiveAttr() {
    const active = isActive();
    if (active) {
      panel.setAttribute('data-slider-lock-active', '1');
    } else {
      panel.removeAttribute('data-slider-lock-active');
      lockAll();
    }
  }

  function sync() {
    if (syncRaf) {
      window.cancelAnimationFrame(syncRaf);
      syncRaf = 0;
    }
    internalMutation = true;
    try {
      syncActiveAttr();
      if (unlockedGroup && !contentWrapper.contains(unlockedGroup)) {
        unlockedGroup = null;
      }

      const groups = contentWrapper.querySelectorAll(GROUP_SELECTOR);
      groups.forEach((groupEl) => {
        if (groupEl.closest('#rbLegacySyncProxies')) return;
        const hasSliders = hasUsableRangeSlider(groupEl);
        if (hasSliders) {
          groupEl.setAttribute('data-slider-lock-group', '1');
          ensureToggleControl(groupEl);
          updateGroupVisual(groupEl, groupEl === unlockedGroup);
        } else if (groupEl.hasAttribute('data-slider-lock-group')) {
          groupEl.removeAttribute('data-slider-lock-group');
          groupEl.removeAttribute('data-slider-group-unlocked');
          removeToggleControl(groupEl);
          if (unlockedGroup === groupEl) unlockedGroup = null;
        }
      });
    } finally {
      internalMutation = false;
    }
  }

  function scheduleSync() {
    if (internalMutation || syncRaf) return;
    syncRaf = window.requestAnimationFrame(() => {
      syncRaf = 0;
      sync();
    });
  }

  function setEnabled(next) {
    enabledPref = Boolean(next);
    writeEnabledPref(enabledPref);
    if (prefCheckbox && prefCheckbox.checked !== enabledPref) {
      prefCheckbox.checked = enabledPref;
    }
    if (!enabledPref) lockAll();
    sync();
  }

  // Pref checkbox wiring
  if (prefCheckbox) {
    prefCheckbox.checked = enabledPref;
    prefCheckbox.addEventListener('change', () => {
      setEnabled(Boolean(prefCheckbox.checked));
    });
  }

  // Delegated click: lock/unlock pill & subtab/accordion collapse auto-relock
  contentWrapper.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;

    const toggleBtn = target.closest('[data-slider-lock-toggle]');
    if (toggleBtn && contentWrapper.contains(toggleBtn)) {
      e.preventDefault();
      e.stopPropagation();
      if (!isActive()) return;
      const groupEl = toggleBtn.closest('[data-slider-lock-group="1"]');
      if (!groupEl) return;
      if (unlockedGroup === groupEl) lockAll();
      else unlockGroup(groupEl, { pulse: true });
      return;
    }

    if (target.closest('.phone-subtabs__btn')) {
      lockAll();
      return;
    }

    const revealHead = target.closest('.phone-reveal-acc__head');
    if (revealHead && unlockedGroup) {
      const accEl = revealHead.closest('.phone-reveal-acc');
      const collapsed = revealHead.getAttribute('aria-expanded') === 'false';
      if (collapsed || (accEl && !accEl.contains(unlockedGroup))) {
        lockAll();
      }
    }
  });

  // <details> accordion collapse auto-relock (toggle does not bubble, use capture)
  contentWrapper.addEventListener(
    'toggle',
    (e) => {
      const target = e.target;
      if (target instanceof HTMLDetailsElement && target.classList.contains('phone-accordion') && !target.open) {
        if (unlockedGroup && target.contains(unlockedGroup)) {
          lockAll();
        }
      }
    },
    true
  );

  // Clean-tap unlock on locked slider rows (never triggered by scroll swipes)
  contentWrapper.addEventListener(
    'pointerdown',
    (e) => {
      if (!isActive()) {
        pointerState = null;
        return;
      }
      const target = e.target instanceof Element ? e.target : null;
      if (!target || target.closest(INTERACTIVE_EXCLUDE)) {
        pointerState = null;
        return;
      }
      const groupEl = target.closest('[data-slider-lock-group="1"]');
      if (!groupEl || groupEl.getAttribute('data-slider-group-unlocked') === '1') {
        pointerState = null;
        return;
      }
      const row = target.closest(SLIDER_ROW_SELECTOR);
      if (!row || !groupEl.contains(row) || !row.querySelector('input[type="range"]')) {
        pointerState = null;
        return;
      }
      pointerState = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        at: performance.now(),
        moved: false,
        groupEl,
      };
    },
    { passive: true }
  );

  contentWrapper.addEventListener(
    'pointermove',
    (e) => {
      if (!pointerState || e.pointerId !== pointerState.id) return;
      if (Math.hypot(e.clientX - pointerState.x, e.clientY - pointerState.y) > TAP_MAX_MOVE) {
        pointerState.moved = true;
      }
    },
    { passive: true }
  );

  contentWrapper.addEventListener(
    'pointerup',
    (e) => {
      if (!pointerState || e.pointerId !== pointerState.id) return;
      const st = pointerState;
      pointerState = null;
      if (!isActive() || st.moved) return;
      if (performance.now() - st.at >= TAP_MAX_MS) return;
      if (!contentWrapper.contains(st.groupEl)) return;
      unlockGroup(st.groupEl, { pulse: true });
    },
    { passive: true }
  );

  contentWrapper.addEventListener('pointercancel', () => {
    pointerState = null;
  });

  // Track active slider dragging so scrolling stays anchored to the latest adjustment
  contentWrapper.addEventListener(
    'input',
    (e) => {
      const target = e.target;
      if (target instanceof HTMLInputElement && target.type === 'range' && unlockedGroup && unlockedGroup.contains(target)) {
        unlockScrollTop = contentWrapper.scrollTop || 0;
      }
    },
    { passive: true }
  );

  // Smart scroll-away auto-relock
  contentWrapper.addEventListener(
    'scroll',
    () => {
      if (!unlockedGroup || !isActive()) return;
      if (!contentWrapper.contains(unlockedGroup)) {
        unlockedGroup = null;
        return;
      }
      const cwRect = contentWrapper.getBoundingClientRect();
      const groupRect = unlockedGroup.getBoundingClientRect();
      const overlap = Math.min(cwRect.bottom, groupRect.bottom) - Math.max(cwRect.top, groupRect.top);
      const scrollDelta = Math.abs((contentWrapper.scrollTop || 0) - unlockScrollTop);
      const maxDelta = Math.max(150, groupRect.height * 0.75);

      if (
        overlap <= 0 ||
        (overlap < groupRect.height * 0.45 && overlap < cwRect.height * 0.35) ||
        scrollDelta > maxDelta
      ) {
        lockAll();
      }
    },
    { passive: true }
  );

  // React to viewport / pointer media changes
  if (mq) {
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', sync);
    else if (typeof mq.addListener === 'function') mq.addListener(sync);
  }
  window.addEventListener('resize', scheduleSync, { passive: true });

  // Observe dynamic re-renders (Bubble Lab, Nav Lab, Border FX)
  const observer = new MutationObserver(() => {
    scheduleSync();
  });
  observer.observe(contentWrapper, { childList: true, subtree: true });

  // Initial pass
  sync();

  return {
    sync,
    lockAll,
    setEnabled,
    isEnabled: () => enabledPref,
    isActive,
  };
}
