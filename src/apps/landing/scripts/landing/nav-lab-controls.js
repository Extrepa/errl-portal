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

const NAV_MODE_LAYOUT_COPY = {
  orbital: {
    title: 'Orbit & Spacing',
    blurb: 'Speed, radius, bubble spacing, and base size for the orbiting orbs.',
    speedLabel: 'Orbit',
    radiusLabel: 'Radius',
    spacingLabel: 'Spacing',
    sizeLabel: 'Size',
  },
  lava: {
    title: 'Thermal Lanes & Spacing',
    blurb: 'Buoyancy pace, vertical drift, lane spread, and orb size.',
    speedLabel: 'Buoyancy',
    radiusLabel: 'Lane Span',
    spacingLabel: 'Spacing',
    sizeLabel: 'Blob Size',
  },
  mercury: {
    title: 'Tide Pool & Spacing',
    blurb: 'Tide speed, cluster radius, droplet gap (closer = bridges), and size.',
    speedLabel: 'Tide',
    radiusLabel: 'Spread',
    spacingLabel: 'Gap',
    sizeLabel: 'Drop Size',
  },
  constellation: {
    title: 'Tethers & Spacing',
    blurb: 'Drift sway, tether arm length, orb separation, and node size.',
    speedLabel: 'Sway',
    radiusLabel: 'Arm Reach',
    spacingLabel: 'Spacing',
    sizeLabel: 'Node Size',
  },
  vortex: {
    title: 'Currents & Spacing',
    blurb: 'Swirl speed, spiral width, ring gap, and orb size.',
    speedLabel: 'Swirl',
    radiusLabel: 'Width',
    spacingLabel: 'Ring Gap',
    sizeLabel: 'Orb Size',
  },
};

function isNavPairBtnEnabled() {
  try { return localStorage.getItem('errl_dev_show_nav_pair_v1') === '1'; } catch (_) { return false; }
}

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
  let spacingRowRef = null;

  const spacingSlot = document.getElementById('navLabSpacingSlot');
  if (spacingSlot) {
    spacingSlot.innerHTML = '';
    spacingRowRef = createAnimatableSliderRow({
      label: 'Spacing',
      value: cfg.spacing,
      min: 0.5,
      max: 2.2,
      step: 0.05,
      unit: 'x',
      animKey: 'navLab:spacing',
      animator,
      onChange: (val, meta) => persist({ spacing: val }, { fromAnim: meta?.fromAnim, rebuild: false }),
    });
    spacingSlot.appendChild(spacingRowRef.el);
  }

  function syncModeLayoutCopy() {
    const meta = NAV_MODE_LAYOUT_COPY[cfg.mode] || NAV_MODE_LAYOUT_COPY.orbital;
    const titleEl = document.getElementById('navClassicLayoutTitle');
    const blurbEl = document.getElementById('navClassicLayoutBlurb');
    const speedLbl = document.querySelector('label[for="navOrbitSpeed"]');
    const radiusLbl = document.querySelector('label[for="navRadius"]');
    const sizeLbl = document.querySelector('label[for="navOrbSize"]');
    if (titleEl) titleEl.textContent = meta.title;
    if (blurbEl) blurbEl.textContent = meta.blurb;
    if (speedLbl) speedLbl.textContent = meta.speedLabel;
    if (radiusLbl) radiusLbl.textContent = meta.radiusLabel;
    if (sizeLbl) sizeLbl.textContent = meta.sizeLabel;
    if (spacingRowRef) {
      const lbl = spacingRowRef.el.querySelector('.phone-anim-row__label');
      if (lbl) lbl.textContent = meta.spacingLabel;
      spacingRowRef.setValue(cfg.spacing);
    }
  }

  function applyPairForMode(modeId) {
    const m = NAV_MODES.find((item) => item.id === modeId) || NAV_MODES[0];
    if (!m) return;
    if (window.__errlClearNavSkinsForPalette) window.__errlClearNavSkinsForPalette();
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
  }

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

  function emitNavLabChanged() {
    try {
      window.dispatchEvent(new CustomEvent('errl:nav-lab-changed', { detail: { config: { ...cfg } } }));
    } catch (_) {}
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
    emitNavLabChanged();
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

      if (active && isNavPairBtnEnabled()) {
        const foot = el('div', 'phone-nav-mode-card__foot');
        const pairedPal = PALETTES[m.bestPairedWith.palette] || PALETTES['soap-pearl'];
        const pairBtn = el('button', 'phone-nav-mode-pair', `Pair with ${pairedPal.name} style`);
        pairBtn.type = 'button';
        pairBtn.addEventListener('click', () => applyPairForMode(m.id));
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
    styledBtn.addEventListener('click', () => {
      if (window.__errlClearNavSkinsForPalette) window.__errlClearNavSkinsForPalette();
      persist({ styleEnabled: true });
    });
    lookClassicBtnRef = classicBtn;
    lookStyledBtnRef = styledBtn;
    pills.append(classicBtn, styledBtn);
    toggleRow.appendChild(pills);
    lookPane.appendChild(toggleRow);

    const recordOpen = (id) => (isOpen) => {
      Object.keys(lookOpen).forEach((k) => { lookOpen[k] = k === id ? isOpen : false; });
    };

    const pickRandomSubset = (ids, min = 2, max = 3) => {
      const shuffled = [...ids].sort(() => Math.random() - 0.5);
      const count = Math.min(ids.length, min + Math.floor(Math.random() * (max - min + 1)));
      return shuffled.slice(0, count);
    };

    const makeMixBar = ({ mixing, onToggleMix, onShuffle, extraBtn = null }) => {
      const bar = el('div', 'phone-section-mixbar');
      bar.appendChild(el('span', 'phone-section-mixbar__hint', mixing ? 'Pick multiple across orbs' : 'Pick one style'));
      const btns = el('div', 'phone-section-mixbar__btns');
      const mixBtn = el('button', `phone-lab-chip${mixing ? ' is-active' : ''}`, mixing ? 'Mix: On' : 'Mix');
      mixBtn.type = 'button';
      mixBtn.setAttribute('aria-pressed', mixing ? 'true' : 'false');
      mixBtn.addEventListener('click', onToggleMix);
      const shufBtn = el('button', 'phone-lab-chip', 'Shuffle');
      shufBtn.type = 'button';
      shufBtn.addEventListener('click', onShuffle);
      if (extraBtn) btns.append(extraBtn);
      btns.append(mixBtn, shufBtn);
      bar.appendChild(btns);
      return bar;
    };

    const palSummary = cfg.mixPalettes && cfg.activePalettes.length > 1
      ? `${cfg.activePalettes.length} mixed palettes`
      : palette.name;
    const palDotColors = cfg.mixPalettes && cfg.activePalettes.length > 1
      ? cfg.activePalettes.map((pid) => (PALETTES[pid] || palette).colors[0])
      : palette.colors;
    const palAcc = createSummaryAccordion({
      title: 'Orb Palette (12)',
      summary: palSummary,
      open: lookOpen.palette,
      leadingHtml: `<span class="phone-palette-dot" style="background:linear-gradient(135deg,${palDotColors.join(',')})"></span>`,
      groupName: 'nav-look',
      onToggle: recordOpen('palette'),
    });

    const matchBtn = el('button', 'phone-lab-chip', 'Match Bubbles');
    matchBtn.type = 'button';
    matchBtn.addEventListener('click', () => {
      const bLab = window.errlBubbleLab && window.errlBubbleLab.getConfig ? window.errlBubbleLab.getConfig() : null;
      if (window.__errlClearNavSkinsForPalette) window.__errlClearNavSkinsForPalette();
      if (bLab && bLab.mixPalettes && Array.isArray(bLab.activePalettes) && bLab.activePalettes.length > 1) {
        persist({ styleEnabled: true, mixPalettes: true, activePalettes: [...bLab.activePalettes], palette: bLab.activePalettes[0] });
      } else {
        const targetPal = bLab && PALETTES[bLab.palette] ? bLab.palette : cfg.palette;
        persist({ styleEnabled: true, mixPalettes: false, activePalettes: [targetPal], palette: targetPal });
      }
    });
    palAcc.bodyEl.appendChild(makeMixBar({
      mixing: cfg.mixPalettes,
      extraBtn: matchBtn,
      onToggleMix: () => persist({ styleEnabled: true, mixPalettes: !cfg.mixPalettes }),
      onShuffle: () => {
        if (window.__errlClearNavSkinsForPalette) window.__errlClearNavSkinsForPalette();
        if (cfg.mixPalettes) {
          const chosen = pickRandomSubset(PALETTE_IDS, 2, 4);
          persist({ styleEnabled: true, mixPalettes: true, activePalettes: chosen, palette: chosen[0] });
        } else {
          const pid = PALETTE_IDS[Math.floor(Math.random() * PALETTE_IDS.length)];
          persist({ styleEnabled: true, activePalettes: [pid], palette: pid });
        }
      },
    }));

    const palGrid = el('div', 'phone-palette-grid');
    PALETTE_IDS.forEach((pid) => {
      const p = PALETTES[pid];
      const isAct = cfg.mixPalettes ? cfg.activePalettes.includes(pid) : cfg.palette === pid;
      const b = el('button', `phone-palette-card${isAct ? ' is-active' : ''}`);
      b.type = 'button';
      b.setAttribute('aria-pressed', isAct ? 'true' : 'false');
      b.innerHTML = `<span class="phone-palette-card__bar" style="background:linear-gradient(90deg,${p.colors.join(',')})"></span><span class="phone-palette-card__name">${p.name}</span>`;
      b.addEventListener('click', () => {
        if (window.__errlClearNavSkinsForPalette) window.__errlClearNavSkinsForPalette();
        if (cfg.mixPalettes) {
          const exists = cfg.activePalettes.includes(pid);
          let next = exists ? cfg.activePalettes.filter((id) => id !== pid) : [...cfg.activePalettes, pid];
          if (next.length === 0) next = [pid];
          persist({ styleEnabled: true, activePalettes: next, palette: next[0] });
        } else {
          persist({ styleEnabled: true, activePalettes: [pid], palette: pid });
        }
      });
      palGrid.appendChild(b);
    });
    palAcc.bodyEl.appendChild(palGrid);

    const finSummary = cfg.mixFinishes && cfg.activeFinishes.length > 1
      ? `${cfg.activeFinishes.length} mixed finishes`
      : curFinish.name;
    const finAcc = createSummaryAccordion({
      title: 'Optical Finish & Labels',
      summary: `${finSummary} · Text: ${cfg.labelContrast} · ${cfg.alwaysShowLabels ? 'Always' : 'Pulse'}`,
      open: lookOpen.finish,
      leadingHtml: renderFinishSwatch(cfg.finish, palette.colors, 24),
      groupName: 'nav-look',
      onToggle: recordOpen('finish'),
    });

    finAcc.bodyEl.appendChild(makeMixBar({
      mixing: cfg.mixFinishes,
      onToggleMix: () => persist({ styleEnabled: true, mixFinishes: !cfg.mixFinishes }),
      onShuffle: () => {
        if (window.__errlClearNavSkinsForPalette) window.__errlClearNavSkinsForPalette();
        const allIds = BUBBLE_FINISHES.map((f) => f.id);
        if (cfg.mixFinishes) {
          const chosen = pickRandomSubset(allIds, 2, 4);
          persist({ styleEnabled: true, mixFinishes: true, activeFinishes: chosen, finish: chosen[0] });
        } else {
          const fid = allIds[Math.floor(Math.random() * allIds.length)];
          persist({ styleEnabled: true, activeFinishes: [fid], finish: fid });
        }
      },
    }));

    const finGrid = el('div', 'phone-swatch-grid');
    BUBBLE_FINISHES.forEach((fin) => {
      const isAct = cfg.mixFinishes ? cfg.activeFinishes.includes(fin.id) : cfg.finish === fin.id;
      const b = el('button', `phone-swatch-card${isAct ? ' is-active' : ''}`);
      b.type = 'button';
      b.setAttribute('aria-pressed', isAct ? 'true' : 'false');
      b.innerHTML = `${renderFinishSwatch(fin.id, palette.colors, 22)}<span class="phone-swatch-meta"><strong>${fin.name}</strong><span>${fin.description}</span></span>`;
      b.addEventListener('click', () => {
        if (window.__errlClearNavSkinsForPalette) window.__errlClearNavSkinsForPalette();
        if (cfg.mixFinishes) {
          const exists = cfg.activeFinishes.includes(fin.id);
          let next = exists ? cfg.activeFinishes.filter((id) => id !== fin.id) : [...cfg.activeFinishes, fin.id];
          if (next.length === 0) next = [fin.id];
          persist({ styleEnabled: true, activeFinishes: next, finish: next[0] });
        } else {
          persist({ styleEnabled: true, activeFinishes: [fin.id], finish: fin.id });
        }
      });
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
    const contrastRow = el('div', 'phone-label-contrast-row');
    contrastRow.appendChild(el('span', 'phone-label-contrast-row__label', 'Label Text'));
    const contrastSeg = el('div', 'phone-label-contrast-seg');
    contrastSeg.setAttribute('role', 'group');
    contrastSeg.setAttribute('aria-label', 'Nav orb label text color');
    [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].forEach(([val, text]) => {
      const btn = el('button', `phone-lab-chip${cfg.labelContrast === val ? ' is-active' : ''}`, text);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', cfg.labelContrast === val ? 'true' : 'false');
      btn.addEventListener('click', () => persist({ labelContrast: val }));
      contrastSeg.appendChild(btn);
    });
    contrastRow.appendChild(contrastSeg);

    const lblCheck = el('label', 'phone-check-row');
    lblCheck.appendChild(el('span', '', 'Always show all orb labels'));
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = cfg.alwaysShowLabels;
    cb.addEventListener('change', () => persist({ alwaysShowLabels: cb.checked }));
    lblCheck.appendChild(cb);

    finAcc.bodyEl.append(sheenRow.el, wobRow.el, contrastRow, lblCheck);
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

    // Restored: custom orb label text (no id so snapshotUiControls stays clean)
    const labelWrap = el('label', 'phone-pick-sel-wrap');
    labelWrap.appendChild(el('span', '', 'Label text'));
    const labelInput = document.createElement('input');
    labelInput.type = 'text';
    labelInput.className = 'phone-orb-label-input';
    labelInput.maxLength = 14;
    labelInput.placeholder = NAV_ORB_LABELS[activeOrbKey];
    labelInput.value = ov.label || '';
    labelInput.addEventListener('input', () => {
      updateOrbOverride(activeOrbKey, { label: labelInput.value }, { rebuild: false });
    });
    labelWrap.appendChild(labelInput);
    card.appendChild(labelWrap);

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

    const palSelWrap = el('label', 'phone-pick-sel-wrap');
    palSelWrap.appendChild(el('span', '', 'Palette override'));
    const palSel = document.createElement('select');
    const optPalGlobal = document.createElement('option');
    optPalGlobal.value = 'inherit';
    optPalGlobal.textContent = `Match global (${PALETTES[cfg.palette]?.name || cfg.palette})`;
    palSel.appendChild(optPalGlobal);
    PALETTE_IDS.forEach((pid) => {
      const o = document.createElement('option');
      o.value = pid;
      o.textContent = PALETTES[pid].name;
      palSel.appendChild(o);
    });
    palSel.value = ov.palette || 'inherit';
    palSel.addEventListener('change', () => {
      if (window.__errlClearNavSkinsForPalette) window.__errlClearNavSkinsForPalette();
      updateOrbOverride(activeOrbKey, { palette: palSel.value });
    });
    palSelWrap.appendChild(palSel);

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
    moreAcc.bodyEl.append(palSelWrap, selWrap, actions);
    card.appendChild(moreAcc.el);
    orbsPane.appendChild(card);
  }

  function refreshUi() {
    syncSubtabVisibility();
    syncModeLayoutCopy();
    renderModePane();
    renderLookPane();
    renderOrbsPane();
  }

  const applyBundle = (raw) => {
    cfg = normalizeNavLabConfig(raw || DEFAULT_NAV_LAB_CONFIG);
    pushToOrbit();
    refreshUi();
    emitNavLabChanged();
  };

  refreshUi();
  pushToOrbit();

  window.__errlApplyNavLabBundle = applyBundle;
  window.__errlPairActiveNavMode = () => applyPairForMode(cfg.mode);
  window.__errlRefreshNavModePairUi = () => renderModePane();
  window.errlNavLab = {
    getConfig: () => ({ ...cfg }),
    setConfig: (patch) => persist(patch),
    resetToDefault: () => {
      if (animator) {
        animator.pause('navLab:sheen');
        animator.pause('navLab:wobble');
        animator.pause('navLab:spacing');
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
