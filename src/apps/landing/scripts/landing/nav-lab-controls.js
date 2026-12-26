/**
 * Nav tab (`data-tab="nav"`) progressive-reveal controller:
 * 5 Nav Modes, Palette/Finish Look styling, and Per-Orb overrides.
 * Zero `id` attributes on dynamically generated inputs/selects so snapshotUiControls() stays clean.
 */
import { BUBBLE_FINISHES, PALETTES, PALETTE_IDS } from './bubble-lab-config.js';
import {
  DEFAULT_NAV_LAB_CONFIG,
  DEFAULT_NAV_ORB_OVERRIDES,
  NAV_MODES,
  NAV_ORB_KEYS,
  NAV_ORB_LABELS,
  normalizeNavLabConfig,
} from './nav-modes.js';
import { renderFinishSwatch, renderNavModeSwatch } from '../phone/bubble-swatches.js';
import {
  createAnimatableSliderRow,
  createSubTabBar,
  createSummaryAccordion,
} from '../phone/phone-reveal-ui.js';

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

export function initNavLabControls({ getBundle, updateBundle, animator }) {
  const subtabHost = document.getElementById('navLabSubtabHost');
  const modePane = document.getElementById('navLabModePane');
  const classicLayoutPane = document.getElementById('navClassicLayoutPane');
  const lookPane = document.getElementById('navLabLookPane');
  const classicSkinsPane = document.getElementById('navClassicSkinsPane');
  const orbsPane = document.getElementById('navLabOrbsPane');
  if (!subtabHost || !modePane || !lookPane || !orbsPane) return null;

  let cfg = normalizeNavLabConfig(getBundle()?.nav?.lab);
  let activeSubtab = 'mode';
  let activeOrbKey = 'forum';
  let moreOrbOptsOpen = false;
  const lookOpen = { palette: true, finish: false };
  let lookDisposers = [];
  let orbsDisposers = [];
  let lookClassicBtnRef = null;
  let lookStyledBtnRef = null;

  function disposeList(list) {
    while (list.length) {
      const fn = list.pop();
      if (typeof fn === 'function') fn();
    }
  }

  function pushToOrbit() {
    const nc = window.errlNavControls;
    if (nc && typeof nc.setNavLabConfig === 'function') {
      nc.setNavLabConfig(cfg);
    }
  }

  function syncLookToggleBtns() {
    if (lookClassicBtnRef) lookClassicBtnRef.classList.toggle('is-active', !cfg.styleEnabled);
    if (lookStyledBtnRef) lookStyledBtnRef.classList.toggle('is-active', cfg.styleEnabled);
  }

  function persist(patch, { fromAnim = false, rebuild = true } = {}) {
    cfg = normalizeNavLabConfig({ ...cfg, ...patch });
    pushToOrbit();
    if (!fromAnim) {
      updateBundle((b) => {
        b.nav = b.nav || {};
        b.nav.lab = { ...cfg };
      });
    }
    if (fromAnim || !rebuild) {
      syncLookToggleBtns();
      return;
    }
    refreshUi();
  }

  function updateOrbOverride(key, patch, { fromAnim = false, rebuild = true } = {}) {
    const cur = cfg.overrides[key] || { ...DEFAULT_NAV_ORB_OVERRIDES[key] };
    const nextOverrides = {
      ...cfg.overrides,
      [key]: { ...cur, ...patch },
    };
    persist({ overrides: nextOverrides }, { fromAnim, rebuild });
  }

  const subtabBar = createSubTabBar({
    tabs: [
      { id: 'mode', label: 'Mode' },
      { id: 'look', label: 'Look' },
      { id: 'orbs', label: 'Orbs' },
    ],
    activeId: activeSubtab,
    ariaLabel: 'Nav bubble controls view',
    onChange: (id) => {
      activeSubtab = id;
      syncSubtabVisibility();
    },
  });
  subtabHost.appendChild(subtabBar.el);

  function syncSubtabVisibility() {
    modePane.hidden = activeSubtab !== 'mode';
    if (classicLayoutPane) classicLayoutPane.hidden = activeSubtab !== 'mode';
    lookPane.hidden = activeSubtab !== 'look';
    if (classicSkinsPane) classicSkinsPane.hidden = activeSubtab !== 'look';
    orbsPane.hidden = activeSubtab !== 'orbs';
  }

  // ---- Mode Pane (5 Nav Bubble Layout Modes) ----
  function renderModePane() {
    modePane.innerHTML = '';
    const palette = PALETTES[cfg.palette] || PALETTES['soap-pearl'];
    const list = el('div', 'phone-nav-mode-list');

    NAV_MODES.forEach((m) => {
      const active = cfg.mode === m.id;
      const card = el('div', `phone-nav-mode-card${active ? ' is-active' : ''}`);
      const head = el('button', 'phone-nav-mode-card__head');
      head.type = 'button';
      head.setAttribute('aria-pressed', active ? 'true' : 'false');
      head.innerHTML =
        `${renderNavModeSwatch(m.id, palette.colors, 30)}` +
        `<span class="phone-nav-mode-card__meta">` +
        `<span class="phone-nav-mode-card__top"><strong>${m.number}. ${m.name}</strong><span class="phone-nav-mode-card__feel">${m.feel.split(' · ')[0]}</span></span>` +
        `${active ? `<span class="phone-nav-mode-card__tag">${m.tagline}</span>` : ''}` +
        `</span>`;
      head.addEventListener('click', () => persist({ mode: m.id }));
      card.appendChild(head);

      if (active) {
        const foot = el('div', 'phone-nav-mode-card__foot');
        const pairedPal = PALETTES[m.bestPairedWith.palette] || PALETTES['soap-pearl'];
        const pairBtn = el('button', 'phone-nav-mode-pair', `Pair with ${pairedPal.name} style`);
        pairBtn.type = 'button';
        pairBtn.addEventListener('click', () => {
          persist({
            styleEnabled: true,
            palette: m.bestPairedWith.palette,
            finish: m.bestPairedWith.finish,
          });
          if (window.errlBubbleLab && typeof window.errlBubbleLab.setConfig === 'function') {
            window.errlBubbleLab.setConfig({
              enabled: true,
              form: m.bestPairedWith.form,
              palette: m.bestPairedWith.palette,
              finish: m.bestPairedWith.finish,
              fillStyle: m.bestPairedWith.fillStyle,
              activeFills: [m.bestPairedWith.fillStyle],
              blendFills: false,
            });
          }
        });
        foot.appendChild(pairBtn);
        card.appendChild(foot);
      }

      list.appendChild(card);
    });

    modePane.appendChild(list);
  }

  // ---- Look Pane (Classic Look vs Palette Style + 12 Palettes + 4 Finishes) ----
  function renderLookPane() {
    disposeList(lookDisposers);
    lookPane.innerHTML = '';
    const palette = PALETTES[cfg.palette] || PALETTES['soap-pearl'];
    const curFinish = BUBBLE_FINISHES.find((f) => f.id === cfg.finish) || BUBBLE_FINISHES[0];

    const toggleRow = el('div', 'phone-engine-bar');
    const pills = el('div', 'phone-engine-pills');
    const classicBtn = el('button', `phone-engine-btn${!cfg.styleEnabled ? ' is-active' : ''}`, 'Classic Look');
    classicBtn.type = 'button';
    classicBtn.addEventListener('click', () => persist({ styleEnabled: false }));
    const styledBtn = el('button', `phone-engine-btn${cfg.styleEnabled ? ' is-active' : ''}`, 'Palette Style');
    styledBtn.type = 'button';
    styledBtn.addEventListener('click', () => persist({ styleEnabled: true }));
    lookClassicBtnRef = classicBtn;
    lookStyledBtnRef = styledBtn;
    pills.append(classicBtn, styledBtn);
    toggleRow.appendChild(pills);
    lookPane.appendChild(toggleRow);

    const recordOpen = (id) => (isOpen) => {
      Object.keys(lookOpen).forEach((k) => { lookOpen[k] = k === id ? isOpen : false; });
    };

    const palAcc = createSummaryAccordion({
      title: 'Orb Palette (12)',
      summary: palette.name,
      open: lookOpen.palette,
      leadingHtml: `<span class="phone-palette-dot" style="background:linear-gradient(135deg,${palette.colors.join(',')})"></span>`,
      groupName: 'nav-look',
      onToggle: recordOpen('palette'),
    });

    const matchBtn = el('button', 'phone-lab-chip', 'Match Bubbles palette');
    matchBtn.type = 'button';
    matchBtn.addEventListener('click', () => {
      const bLab = window.errlBubbleLab && window.errlBubbleLab.getConfig ? window.errlBubbleLab.getConfig() : null;
      const targetPal = bLab && PALETTES[bLab.palette] ? bLab.palette : cfg.palette;
      persist({ styleEnabled: true, palette: targetPal });
    });
    palAcc.bodyEl.appendChild(matchBtn);

    const palGrid = el('div', 'phone-palette-grid');
    PALETTE_IDS.forEach((pid) => {
      const p = PALETTES[pid];
      const b = el('button', `phone-palette-card${cfg.palette === pid ? ' is-active' : ''}`);
      b.type = 'button';
      b.innerHTML = `<span class="phone-palette-card__bar" style="background:linear-gradient(90deg,${p.colors.join(',')})"></span><span class="phone-palette-card__name">${p.name}</span>`;
      b.addEventListener('click', () => persist({ styleEnabled: true, palette: pid }));
      palGrid.appendChild(b);
    });
    palAcc.bodyEl.appendChild(palGrid);

    const finAcc = createSummaryAccordion({
      title: 'Optical Finish & Labels',
      summary: `${curFinish.name} · Labels: ${cfg.alwaysShowLabels ? 'Always' : 'Pulse'}`,
      open: lookOpen.finish,
      leadingHtml: renderFinishSwatch(cfg.finish, palette.colors, 24),
      groupName: 'nav-look',
      onToggle: recordOpen('finish'),
    });

    const finGrid = el('div', 'phone-swatch-grid');
    BUBBLE_FINISHES.forEach((fin) => {
      const b = el('button', `phone-swatch-card${cfg.finish === fin.id ? ' is-active' : ''}`);
      b.type = 'button';
      b.innerHTML = `${renderFinishSwatch(fin.id, palette.colors, 22)}<span class="phone-swatch-meta"><strong>${fin.name}</strong><span>${fin.description}</span></span>`;
      b.addEventListener('click', () => persist({ styleEnabled: true, finish: fin.id }));
      finGrid.appendChild(b);
    });
    finAcc.bodyEl.appendChild(finGrid);

    const sheenRow = createAnimatableSliderRow({
      label: 'Orb Sheen',
      value: cfg.sheen,
      min: 0.25,
      max: 1.6,
      step: 0.05,
      animKey: 'navLab:sheen',
      animator,
      onChange: (val, meta) => persist({ sheen: val, ...(meta?.fromAnim ? {} : { styleEnabled: true }) }, { fromAnim: meta?.fromAnim, rebuild: false }),
    });
    lookDisposers.push(sheenRow.dispose);
    const wobRow = createAnimatableSliderRow({
      label: 'Mode Wobble',
      value: cfg.wobble,
      min: 0,
      max: 2.0,
      step: 0.05,
      animKey: 'navLab:wobble',
      animator,
      onChange: (val, meta) => persist({ wobble: val }, { fromAnim: meta?.fromAnim, rebuild: false }),
    });
    lookDisposers.push(wobRow.dispose);
    const lblCheck = el('label', 'phone-check-row');
    lblCheck.appendChild(el('span', '', 'Always show all orb labels'));
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = cfg.alwaysShowLabels;
    cb.addEventListener('change', () => persist({ alwaysShowLabels: cb.checked }));
    lblCheck.appendChild(cb);

    finAcc.bodyEl.append(sheenRow.el, wobRow.el, lblCheck);
    lookPane.append(palAcc.el, finAcc.el);
  }

  // ---- Orbs Pane (Per-Orb Overrides for Forum / About / Gallery / Studio) ----
  function renderOrbsPane() {
    disposeList(orbsDisposers);
    orbsPane.innerHTML = '';
    const picker = el('div', 'phone-orb-picker');
    NAV_ORB_KEYS.forEach((key) => {
      const ov = cfg.overrides[key] || DEFAULT_NAV_ORB_OVERRIDES[key];
      const b = el('button', `phone-lab-chip${activeOrbKey === key ? ' is-active' : ''}${ov.visible === false ? ' is-hidden-orb' : ''}`, NAV_ORB_LABELS[key]);
      b.type = 'button';
      b.addEventListener('click', () => {
        activeOrbKey = key;
        renderOrbsPane();
      });
      picker.appendChild(b);
    });
    orbsPane.appendChild(picker);

    const ov = cfg.overrides[activeOrbKey] || DEFAULT_NAV_ORB_OVERRIDES[activeOrbKey];
    const card = el('div', 'phone-card phone-lab-card');
    const head = el('div', 'phone-card__head');
    head.appendChild(el('span', 'phone-card__title', `${NAV_ORB_LABELS[activeOrbKey]} Orb`));
    card.appendChild(head);

    const specs = [
      ['size', 'Orb Size', 0.65, 1.55, 0.05, 'x'],
      ['speed', 'Float Speed', 0.25, 2.2, 0.05, 'x'],
      ['wobble', 'Wobble Amount', 0, 2.0, 0.05, 'x'],
      ['hueShift', 'Hue Shift', -180, 180, 5, '°'],
    ];
    specs.forEach(([field, label, min, max, step, unit]) => {
      const row = createAnimatableSliderRow({
        label,
        value: ov[field],
        min,
        max,
        step,
        unit,
        animKey: `navOrb:${activeOrbKey}:${field}`,
        animator,
        onChange: (val, meta) => updateOrbOverride(activeOrbKey, { [field]: val }, { fromAnim: meta?.fromAnim, rebuild: false }),
      });
      orbsDisposers.push(row.dispose);
      card.appendChild(row.el);
    });

    const moreAcc = createSummaryAccordion({
      title: 'More orb options',
      summary: ov.finish !== 'inherit' ? `Finish: ${ov.finish}` : (ov.visible ? 'Finish override, visibility & reset' : 'Orb hidden'),
      open: moreOrbOptsOpen,
      onToggle: (open) => { moreOrbOptsOpen = open; },
    });

    const selWrap = el('label', 'phone-pick-sel-wrap');
    selWrap.appendChild(el('span', '', 'Finish override'));
    const sel = document.createElement('select');
    const optGlobal = document.createElement('option');
    optGlobal.value = 'inherit';
    optGlobal.textContent = `Match global (${cfg.finish})`;
    sel.appendChild(optGlobal);
    BUBBLE_FINISHES.forEach((f) => {
      const o = document.createElement('option');
      o.value = f.id;
      o.textContent = f.name;
      sel.appendChild(o);
    });
    sel.value = ov.finish || 'inherit';
    sel.addEventListener('change', () => updateOrbOverride(activeOrbKey, { finish: sel.value }));
    selWrap.appendChild(sel);

    const actions = el('div', 'phone-pick-actions');
    const visibleCount = NAV_ORB_KEYS.filter((k) => cfg.overrides[k]?.visible !== false).length;
    const hideBtn = el('button', 'phone-lab-chip', ov.visible ? 'Hide orb' : 'Show orb');
    hideBtn.type = 'button';
    hideBtn.disabled = ov.visible && visibleCount <= 1;
    hideBtn.title = hideBtn.disabled ? 'Keep at least 1 nav orb visible' : '';
    hideBtn.addEventListener('click', () => updateOrbOverride(activeOrbKey, { visible: !ov.visible }));

    const resetBtn = el('button', 'phone-lab-chip', 'Reset all 4 orbs');
    resetBtn.type = 'button';
    resetBtn.addEventListener('click', () => {
      if (animator) {
        NAV_ORB_KEYS.forEach((k) => {
          ['size', 'speed', 'wobble', 'hueShift'].forEach((f) => animator.pause(`navOrb:${k}:${f}`));
        });
      }
      persist({ overrides: DEFAULT_NAV_ORB_OVERRIDES });
    });
    actions.append(hideBtn, resetBtn);
    moreAcc.bodyEl.append(selWrap, actions);
    card.appendChild(moreAcc.el);
    orbsPane.appendChild(card);
  }

  function refreshUi() {
    syncSubtabVisibility();
    renderModePane();
    renderLookPane();
    renderOrbsPane();
  }

  const applyBundle = (raw) => {
    cfg = normalizeNavLabConfig(raw || DEFAULT_NAV_LAB_CONFIG);
    pushToOrbit();
    refreshUi();
  };

  refreshUi();
  pushToOrbit();

  window.__errlApplyNavLabBundle = applyBundle;
  window.errlNavLab = {
    getConfig: () => ({ ...cfg }),
    setConfig: (patch) => persist(patch),
    resetToDefault: () => {
      if (animator) {
        animator.pause('navLab:sheen');
        animator.pause('navLab:wobble');
        NAV_ORB_KEYS.forEach((k) => {
          ['size', 'speed', 'wobble', 'hueShift'].forEach((f) => animator.pause(`navOrb:${k}:${f}`));
        });
      }
      applyBundle(DEFAULT_NAV_LAB_CONFIG);
      updateBundle((b) => {
        b.nav = b.nav || {};
        b.nav.lab = { ...DEFAULT_NAV_LAB_CONFIG };
      });
    },
  };

  return window.errlNavLab;
}
