/**
 * Reusable progressive-reveal UI primitives for Errl Phone.
 * Deliberately omits `id` attributes on generated controls so portal-app.js
 * snapshotUiControls() never serializes transient UI chrome into bundle.ui.
 */
import { ANIM_RATES, ANIM_WAVES } from './slider-anim.js';

const PLAY_SVG =
  '<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M3 1.8l7 4.2-7 4.2V1.8z" fill="currentColor"/></svg>';
const PAUSE_SVG =
  '<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><rect x="2.5" y="2" width="2.4" height="8" rx="0.6" fill="currentColor"/><rect x="7.1" y="2" width="2.4" height="8" rx="0.6" fill="currentColor"/></svg>';
const CHEV_SVG =
  '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Single-open summary accordion with optional live SVG swatch leading slot and playing count badge.
 */
export function createSummaryAccordion({
  title,
  summary = '',
  open = false,
  leadingHtml = '',
  groupName = '',
  onToggle,
}) {
  const el = document.createElement('div');
  el.className = 'phone-reveal-acc';
  if (groupName) el.setAttribute('data-reveal-group', groupName);

  const headBtn = document.createElement('button');
  headBtn.type = 'button';
  headBtn.className = 'phone-reveal-acc__head';
  headBtn.setAttribute('aria-expanded', open ? 'true' : 'false');

  const leadingEl = document.createElement('span');
  leadingEl.className = 'phone-reveal-acc__leading';
  if (leadingHtml) leadingEl.innerHTML = leadingHtml;
  else leadingEl.hidden = true;

  const textWrap = document.createElement('span');
  textWrap.className = 'phone-reveal-acc__text';

  const titleEl = document.createElement('span');
  titleEl.className = 'phone-reveal-acc__title';
  titleEl.textContent = title;

  const summaryRow = document.createElement('span');
  summaryRow.className = 'phone-reveal-acc__summary';

  const summaryTextEl = document.createElement('span');
  summaryTextEl.textContent = summary;

  const playingBadgeEl = document.createElement('span');
  playingBadgeEl.className = 'phone-reveal-acc__playing';
  playingBadgeEl.hidden = true;

  summaryRow.append(summaryTextEl, playingBadgeEl);
  textWrap.append(titleEl, summaryRow);

  const chevEl = document.createElement('span');
  chevEl.className = 'phone-reveal-acc__chev';
  chevEl.innerHTML = CHEV_SVG;

  headBtn.append(leadingEl, textWrap, chevEl);

  const bodyEl = document.createElement('div');
  bodyEl.className = 'phone-reveal-acc__body';
  bodyEl.hidden = !open;

  el.classList.toggle('is-open', open);
  el.append(headBtn, bodyEl);

  const setOpen = (nextOpen, { silent = false } = {}) => {
    const isOpen = Boolean(nextOpen);
    if (isOpen && groupName && el.parentElement) {
      el.parentElement.querySelectorAll(`[data-reveal-group="${groupName}"]`).forEach((sib) => {
        if (sib === el) return;
        sib.classList.remove('is-open');
        const btn = sib.querySelector('.phone-reveal-acc__head');
        const body = sib.querySelector('.phone-reveal-acc__body');
        if (btn) btn.setAttribute('aria-expanded', 'false');
        if (body) body.hidden = true;
      });
    }
    el.classList.toggle('is-open', isOpen);
    headBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    bodyEl.hidden = !isOpen;
    if (!silent && typeof onToggle === 'function') onToggle(isOpen);
  };

  headBtn.addEventListener('click', () => {
    setOpen(bodyEl.hidden);
  });

  const setSummary = (text, activeCount = 0) => {
    summaryTextEl.textContent = String(text ?? '');
    if (activeCount > 0) {
      playingBadgeEl.textContent = ` · ${activeCount} playing`;
      playingBadgeEl.hidden = false;
    } else {
      playingBadgeEl.hidden = true;
    }
  };

  const setLeading = (html) => {
    if (html) {
      leadingEl.innerHTML = html;
      leadingEl.hidden = false;
    } else {
      leadingEl.innerHTML = '';
      leadingEl.hidden = true;
    }
  };

  return { el, bodyEl, setOpen, setSummary, setLeading };
}

/**
 * Compact segmented pill sub-tab bar for splitting dense Phone tabs cleanly.
 */
export function createSubTabBar({ tabs, activeId, ariaLabel = 'Section view', onChange }) {
  const el = document.createElement('div');
  el.className = 'phone-subtabs';
  el.setAttribute('role', 'tablist');
  el.setAttribute('aria-label', ariaLabel);

  const buttons = new Map();
  let current = activeId || (tabs[0] && tabs[0].id);

  const setActive = (id, { silent = false } = {}) => {
    current = id;
    buttons.forEach((btn, key) => {
      const active = key === id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.setAttribute('tabindex', active ? '0' : '-1');
    });
    if (!silent && typeof onChange === 'function') onChange(id);
  };

  (tabs || []).forEach((tab) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'phone-subtabs__btn';
    btn.setAttribute('role', 'tab');
    btn.textContent = tab.label;
    btn.addEventListener('click', () => {
      if (current !== tab.id) setActive(tab.id);
    });
    buttons.set(tab.id, btn);
    el.appendChild(btn);
  });

  setActive(current, { silent: true });
  return { el, setActive };
}

/**
 * Slider row with tabular readout, optional Play/Pause waveform animator button,
 * and a just-in-time animation tray that reveals only while that slider is playing.
 */
export function createAnimatableSliderRow({
  label,
  value,
  min,
  max,
  step,
  unit = '',
  animKey = '',
  animator = null,
  onChange,
}) {
  const el = document.createElement('div');
  el.className = 'phone-anim-row';

  const top = document.createElement('div');
  top.className = 'phone-anim-row__top';

  const labelEl = document.createElement('span');
  labelEl.className = 'phone-anim-row__label';
  labelEl.textContent = label;

  const right = document.createElement('span');
  right.className = 'phone-anim-row__right';

  const formatVal = (v) => {
    const num = Number(v);
    if (!Number.isFinite(num)) return `0${unit}`;
    const str = Number.isInteger(step) ? String(Math.round(num)) : num.toFixed(2);
    return `${str}${unit}`;
  };

  const valEl = document.createElement('span');
  valEl.className = 'phone-anim-row__val';
  valEl.textContent = formatVal(value);
  right.appendChild(valEl);

  let playBtn = null;
  if (animKey && animator) {
    playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'phone-anim-btn';
    playBtn.innerHTML = PLAY_SVG;
    playBtn.setAttribute('aria-label', `Animate ${label}`);
    playBtn.setAttribute('aria-pressed', 'false');
    playBtn.title = `Play ${label} animation`;
    right.appendChild(playBtn);
  }

  top.append(labelEl, right);

  const inputEl = document.createElement('input');
  inputEl.type = 'range';
  inputEl.className = 'phone-reveal-slider';
  inputEl.min = String(min);
  inputEl.max = String(max);
  inputEl.step = String(step);
  inputEl.value = String(value);
  inputEl.setAttribute('aria-label', label);

  const trayEl = document.createElement('div');
  trayEl.className = 'phone-anim-tray';
  trayEl.hidden = true;

  const waveGroup = document.createElement('div');
  waveGroup.className = 'phone-anim-group';
  waveGroup.setAttribute('role', 'group');
  waveGroup.setAttribute('aria-label', `${label} motion shape`);

  const rateGroup = document.createElement('div');
  rateGroup.className = 'phone-anim-group';
  rateGroup.setAttribute('role', 'group');
  rateGroup.setAttribute('aria-label', `${label} animation speed`);

  const waveBtns = new Map();
  const rateBtns = new Map();

  if (animKey && animator) {
    ANIM_WAVES.forEach((w) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'phone-anim-pill';
      b.textContent = w.label;
      b.addEventListener('click', () => animator.update(animKey, { wave: w.id }));
      waveBtns.set(w.id, b);
      waveGroup.appendChild(b);
    });
    ANIM_RATES.forEach((r) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'phone-anim-pill phone-anim-pill--mono';
      b.textContent = `${r}x`;
      b.addEventListener('click', () => animator.update(animKey, { rate: r }));
      rateBtns.set(r, b);
      rateGroup.appendChild(b);
    });
    trayEl.append(waveGroup, rateGroup);
  }

  el.append(top, inputEl, trayEl);

  const setValue = (v) => {
    const num = Number(v);
    if (!Number.isFinite(num)) return;
    inputEl.value = String(num);
    valEl.textContent = formatVal(num);
  };

  const syncAnimUi = () => {
    if (!animKey || !animator || !playBtn) return;
    const entry = animator.getEntry(animKey);
    const playing = Boolean(entry && entry.playing);
    playBtn.classList.toggle('is-playing', playing);
    playBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    playBtn.setAttribute('aria-label', playing ? `Pause ${label} animation` : `Animate ${label}`);
    playBtn.title = playing ? `Pause ${label} animation` : `Play ${label} animation`;
    playBtn.innerHTML = playing ? PAUSE_SVG : PLAY_SVG;
    inputEl.classList.toggle('is-playing', playing);
    inputEl.step = playing ? 'any' : String(step);
    trayEl.hidden = !playing;
    if (playing && entry) {
      waveBtns.forEach((b, id) => b.classList.toggle('is-active', entry.wave === id));
      rateBtns.forEach((b, r) => b.classList.toggle('is-active', entry.rate === r));
    }
  };

  let unsubAnim = null;
  if (animKey && animator) {
    animator.register(animKey, {
      label,
      min,
      max,
      step,
      getValue: () => parseFloat(inputEl.value),
      onApply: (val) => {
        setValue(val);
        if (typeof onChange === 'function') onChange(val, { fromAnim: true });
      },
    });
    playBtn.addEventListener('click', () => {
      animator.toggle(animKey);
      syncAnimUi();
    });
    unsubAnim = animator.subscribe(syncAnimUi);
    syncAnimUi();
  }

  inputEl.addEventListener('input', () => {
    if (animKey && animator) {
      const entry = animator.getEntry(animKey);
      if (entry && entry.playing) animator.pause(animKey);
    }
    const next = parseFloat(inputEl.value);
    valEl.textContent = formatVal(next);
    if (typeof onChange === 'function') onChange(next, { fromAnim: false });
  });

  const dispose = () => {
    if (typeof unsubAnim === 'function') {
      unsubAnim();
      unsubAnim = null;
    }
  };
  el._errlDispose = dispose;

  return { el, inputEl, setValue, syncAnimUi, dispose };
}

/**
 * Mounts the conditional "#phoneAnimBar" summary strip above Undo/Redo.
 * Hidden automatically when 0 animations are active.
 */
export function mountPhoneAnimBar(animator, hostEl) {
  if (!animator || !hostEl) return () => {};

  const render = (activeCount) => {
    if (!activeCount || activeCount <= 0) {
      hostEl.hidden = true;
      hostEl.innerHTML = '';
      return;
    }
    hostEl.hidden = false;
    const noun = activeCount === 1 ? 'effect' : 'effects';
    hostEl.innerHTML =
      `<span class="phone-anim-bar__label">${escapeHtml(activeCount)} ${noun} animating</span>` +
      `<button type="button" class="phone-anim-bar__pause">${PAUSE_SVG}<span>Pause all</span></button>`;
    const pauseBtn = hostEl.querySelector('.phone-anim-bar__pause');
    if (pauseBtn) {
      pauseBtn.addEventListener('click', () => animator.pauseAll());
    }
  };

  render(animator.getActiveCount());
  return animator.subscribe(render);
}
