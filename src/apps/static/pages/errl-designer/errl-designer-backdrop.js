// Errl Designer preview-only stage backdrop switcher (never baked into SVG/PNG exports)
(function () {
  const STORAGE_KEY = 'errl_designer_stage_bg_v1';
  const MODES = [
    { id: 'none', icon: '⊞', label: 'None', title: 'Transparent checkerboard (no background)' },
    { id: 'white', icon: '◻', label: 'White', title: 'White background (inspect dark outlines)' },
    { id: 'black', icon: '◼', label: 'Black', title: 'Black background (inspect light outlines)' },
    { id: 'rgb', icon: '◈', label: 'RGB', title: 'RGB mix or custom color background' },
    { id: 'scenery', icon: '⛰', label: 'Scene', title: 'Simple built-in scenery backdrop' },
  ];
  const SCENERIES = [
    { id: 'cosmic', label: 'Cosmic Portal' },
    { id: 'daylight', label: 'Daylight Meadow' },
    { id: 'sunset', label: 'Neon Sunset' },
  ];

  const DEFAULT_PREFS = {
    mode: 'black',
    rgbVariant: 'spectrum', // 'spectrum' | 'custom'
    customColor: '#2563eb',
    sceneryId: 'cosmic',
  };

  function readPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_PREFS };
      const parsed = JSON.parse(raw);
      return {
        mode: MODES.some((m) => m.id === parsed?.mode) ? parsed.mode : DEFAULT_PREFS.mode,
        rgbVariant: parsed?.rgbVariant === 'custom' ? 'custom' : 'spectrum',
        customColor: typeof parsed?.customColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.customColor)
          ? parsed.customColor
          : DEFAULT_PREFS.customColor,
        sceneryId: SCENERIES.some((s) => s.id === parsed?.sceneryId) ? parsed.sceneryId : DEFAULT_PREFS.sceneryId,
      };
    } catch (_) {
      return { ...DEFAULT_PREFS };
    }
  }

  function writePrefs(prefs) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (_) {}
  }

  function isLightColor(hex) {
    const h = String(hex || '').replace('#', '');
    if (h.length !== 6) return false;
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 155;
  }

  function applyBackdropToStage(stageEl, prefs) {
    if (!stageEl) return;
    stageEl.setAttribute('data-stage-bg', prefs.mode);
    stageEl.setAttribute('data-stage-scenery', prefs.sceneryId);
    stageEl.setAttribute('data-stage-rgb', prefs.rgbVariant);
    stageEl.style.setProperty('--stage-custom-bg', prefs.customColor);

    const isLight =
      prefs.mode === 'white' ||
      (prefs.mode === 'scenery' && prefs.sceneryId === 'daylight') ||
      (prefs.mode === 'rgb' && prefs.rgbVariant === 'custom' && isLightColor(prefs.customColor));
    stageEl.setAttribute('data-stage-theme', isLight ? 'light' : 'dark');
  }

  function init() {
    const dock = document.getElementById('stageBackdropDock');
    const stageEl = dock ? dock.closest('.stage') : document.querySelector('.stage');
    if (!dock || !stageEl) return;

    let prefs = readPrefs();
    let popoverOpen = false;
    let mobileMenuOpen = false;

    applyBackdropToStage(stageEl, prefs);

    dock.innerHTML = '';

    const mobileToggle = document.createElement('button');
    mobileToggle.type = 'button';
    mobileToggle.className = 'btn stage-bg-mobile-toggle';
    mobileToggle.id = 'stageBgMobileBtn';
    mobileToggle.textContent = 'BG';
    mobileToggle.title = 'Change stage preview background';
    mobileToggle.setAttribute('aria-expanded', 'false');
    dock.appendChild(mobileToggle);

    const strip = document.createElement('div');
    strip.className = 'stage-bg-strip';
    strip.setAttribute('role', 'group');
    strip.setAttribute('aria-label', 'Stage preview background');
    dock.appendChild(strip);

    const popover = document.createElement('div');
    popover.className = 'stage-bg-popover';
    popover.hidden = true;
    dock.appendChild(popover);

    const modeButtons = {};
    MODES.forEach((m) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'stage-bg-btn';
      btn.dataset.stageBgBtn = m.id;
      btn.setAttribute('aria-label', `${m.label} background`);
      btn.setAttribute('aria-pressed', 'false');
      btn.title = m.title;

      const swatch = document.createElement('span');
      swatch.className = `stage-bg-swatch stage-bg-swatch--${m.id}`;
      swatch.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.className = 'stage-bg-label';
      label.textContent = m.label;

      btn.appendChild(swatch);
      btn.appendChild(label);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const sameMode = prefs.mode === m.id;
        prefs.mode = m.id;
        writePrefs(prefs);
        applyBackdropToStage(stageEl, prefs);
        if (m.id === 'rgb' || m.id === 'scenery') {
          popoverOpen = sameMode ? !popoverOpen : true;
        } else {
          popoverOpen = false;
        }
        syncUi();
      });
      strip.appendChild(btn);
      modeButtons[m.id] = btn;
    });

    function renderPopoverContent() {
      popover.innerHTML = '';
      if (prefs.mode === 'rgb') {
        const title = document.createElement('div');
        title.className = 'stage-bg-pop-title';
        title.textContent = 'RGB / Custom Mix';
        popover.appendChild(title);

        const row = document.createElement('div');
        row.className = 'stage-bg-pop-row';

        const specBtn = document.createElement('button');
        specBtn.type = 'button';
        specBtn.className = `chip${prefs.rgbVariant === 'spectrum' ? ' active' : ''}`;
        specBtn.textContent = 'RGB Mix';
        specBtn.addEventListener('click', () => {
          prefs.rgbVariant = 'spectrum';
          writePrefs(prefs);
          applyBackdropToStage(stageEl, prefs);
          renderPopoverContent();
        });
        row.appendChild(specBtn);

        const custBtn = document.createElement('button');
        custBtn.type = 'button';
        custBtn.className = `chip${prefs.rgbVariant === 'custom' ? ' active' : ''}`;
        custBtn.textContent = 'Custom';
        custBtn.addEventListener('click', () => {
          prefs.rgbVariant = 'custom';
          writePrefs(prefs);
          applyBackdropToStage(stageEl, prefs);
          renderPopoverContent();
        });
        row.appendChild(custBtn);
        popover.appendChild(row);

        const colorRow = document.createElement('div');
        colorRow.className = 'stage-bg-pop-color';
        const picker = document.createElement('input');
        picker.type = 'color';
        picker.value = prefs.customColor;
        picker.id = 'stageBgCustomColor';
        picker.setAttribute('aria-label', 'Custom stage background color');
        const hex = document.createElement('span');
        hex.className = 'color-hex';
        hex.textContent = prefs.customColor.toUpperCase();
        picker.addEventListener('input', () => {
          prefs.rgbVariant = 'custom';
          prefs.customColor = picker.value;
          hex.textContent = picker.value.toUpperCase();
          writePrefs(prefs);
          applyBackdropToStage(stageEl, prefs);
        });
        colorRow.appendChild(picker);
        colorRow.appendChild(hex);
        popover.appendChild(colorRow);
      } else if (prefs.mode === 'scenery') {
        const title = document.createElement('div');
        title.className = 'stage-bg-pop-title';
        title.textContent = 'Scenery';
        popover.appendChild(title);

        const list = document.createElement('div');
        list.className = 'stage-bg-scenery-list';
        SCENERIES.forEach((sc) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `chip${prefs.sceneryId === sc.id ? ' active' : ''}`;
          b.dataset.sceneryBtn = sc.id;
          b.textContent = sc.label;
          b.addEventListener('click', () => {
            prefs.sceneryId = sc.id;
            writePrefs(prefs);
            applyBackdropToStage(stageEl, prefs);
            renderPopoverContent();
          });
          list.appendChild(b);
        });
        popover.appendChild(list);
      }
    }

    function syncUi() {
      MODES.forEach((m) => {
        const b = modeButtons[m.id];
        if (!b) return;
        const active = prefs.mode === m.id;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      dock.classList.toggle('is-open', mobileMenuOpen);
      mobileToggle.setAttribute('aria-expanded', mobileMenuOpen ? 'true' : 'false');
      const showPop = popoverOpen && (prefs.mode === 'rgb' || prefs.mode === 'scenery');
      popover.hidden = !showPop;
      if (showPop) renderPopoverContent();
    }

    mobileToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      mobileMenuOpen = !mobileMenuOpen;
      if (!mobileMenuOpen) popoverOpen = false;
      syncUi();
    });

    document.addEventListener('click', (e) => {
      if (!dock.contains(e.target)) {
        if (popoverOpen || mobileMenuOpen) {
          popoverOpen = false;
          mobileMenuOpen = false;
          syncUi();
        }
      }
    });

    syncUi();

    window.ErrlDesignerBackdrop = {
      getPrefs: () => ({ ...prefs }),
      setMode: (mode) => {
        if (!MODES.some((m) => m.id === mode)) return;
        prefs.mode = mode;
        writePrefs(prefs);
        applyBackdropToStage(stageEl, prefs);
        syncUi();
      },
      setScenery: (sceneryId) => {
        if (!SCENERIES.some((s) => s.id === sceneryId)) return;
        prefs.mode = 'scenery';
        prefs.sceneryId = sceneryId;
        writePrefs(prefs);
        applyBackdropToStage(stageEl, prefs);
        syncUi();
      },
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
