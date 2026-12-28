/**
 * Errl Phone UI controller: tabs, minimize/expand, drag, stretch resize,
 * dock indicator, hover-glide, per-tab resets, and scroll-to-top.
 * Extracted from portal-app.js — see docs/PORTAL_MAP.md.
 */
import { PORTAL_LAYOUT_VERSION, STORAGE_KEYS } from '../portal-constants.js';
import { createSubTabBar } from './phone-reveal-ui.js';
import { initMobileSliderLock } from './mobile-slider-lock.js';
import { getRoleMeta } from '../../../../shared/scripts/errl-mood-themes.mjs';
import { isBundleDirty } from './state-bundle.js';

const SETTINGS_KEY = STORAGE_KEYS.SETTINGS;
const $ = (id) => document.getElementById(id);

export function initPhoneUI({ settingsReady, applyUiSnapshot, getBundle, setBundle, updateBundle, on, clamp }) {
    const panel = document.getElementById('errlPanel');
    if (!panel) return;
    // Initialize: ALWAYS start minimized and docked in the bottom-right corner.
    // Clear stale inline position/scale from previous sessions before first paint.
    try { localStorage.removeItem('errl_phone_min'); } catch(_) {}
    panel.classList.remove('expanded');
    panel.classList.add('minimized');
    panel.setAttribute('aria-expanded', 'false');
    panel.setAttribute('role', 'button');
    panel.setAttribute('tabindex', '0');
    panel.style.removeProperty('--phone-user-scale');
    panel.style.left = 'auto';
    panel.style.top = 'auto';
    panel.style.right = 'calc(10px + env(safe-area-inset-right, 0px))';
    panel.style.bottom = 'calc(10px + env(safe-area-inset-bottom, 0px))';
    
    const tabsWrap = document.getElementById('panelTabs');
    const minBtn = null;
    const closeBtn = document.getElementById('phone-close-button');
    const expandBtn = document.getElementById('phone-expand-button');
    const vibeBar = document.getElementById('phone-vibe-bar');
    const sections = Array.from(panel.querySelectorAll('.panel-section'));
    const toTop = document.getElementById('panelScrollTop');
    const contentWrapper = panel.querySelector('.panel-content-wrapper');
    const mobileSliderLock = initMobileSliderLock({
      panel,
      contentWrapper,
      prefCheckbox: $('errlPhoneMobileSliderLock'),
    });
    const TAB_DISPLAY_LABELS = {
      home: 'Home',
      hud: 'Prefs',
      errl: 'Errl',
      paint: 'Paint',
      pin: 'Paint',
      nav: 'Navigation',
      scene: 'Scene',
      rb: 'Bubbles',
      glb: 'GL Particles',
      bg: 'BG & FX',
      dev: 'Developer',
      hue: 'Color',
    };
    const TAB_HELP_SUMMARIES = {
      home: 'Welcome guide and quick portal controls.',
      hud: 'Zen mode, panel size, audio, accessibility, and site style.',
      errl: 'Character scale, goo wobble, and WebGL body effects.',
      paint: 'Recolor Errl live, inject to home, save, or open Full Designer.',
      pin: 'Recolor Errl live, inject to home, save, or open Full Designer.',
      nav: 'Orbiting menu bubbles, spacing, and bubble skins.',
      scene: 'Full-scene presets, saved & global presets, and scroll orbit.',
      rb: 'Floating bubbles, shapes, fills, palettes, and motion.',
      glb: 'Background WebGL particle layer behind the scene.',
      bg: 'Starfield, shimmer, vignette, and custom backdrop.',
      dev: 'Admin tools, saved defaults, and session logs.',
      hue: 'Per-layer hue, saturation, and color animation.',
    };
    const PHONE_SIZE_KEY = 'errl_phone_size_v1';
    const PHONE_SCALE_MIN = 1.1;
    const PHONE_SCALE_MAX = 1.65;
    const MOBILE_LARGE_KEY = 'errl_phone_mobile_large_v1';
    const sizeInput = $('errlPhonePanelSize');
    const mobileLargeCb = $('errlPhoneMobileLarge');

    function formatPhoneSizeLabel(scaleNum, isCustom = false) {
      if (isCustom) return 'Custom';
      if (scaleNum < 1.24) return 'Compact';
      if (scaleNum <= 1.44) return 'Default';
      return 'Large';
    }

    function normalizeStoredPhoneSize(raw) {
      const t = String(raw ?? '').trim();
      if (t === '0') return '1.15';
      if (t === '2') return '1.5';
      const n = parseFloat(t);
      if (!Number.isFinite(n)) return '1.35';
      return String(clamp(n, PHONE_SCALE_MIN, PHONE_SCALE_MAX));
    }

    function computeDefaultPhoneScale() {
      const vw = window.innerWidth || document.documentElement.clientWidth || 1200;
      const vh = window.innerHeight || document.documentElement.clientHeight || 800;
      const isDesktop = vw >= 641;
      const baseW = isDesktop ? 250 : 200;
      const baseH = isDesktop ? 400 : 320;
      const byW = (vw * (isDesktop ? 0.34 : 0.42)) / baseW;
      const byH = (vh * (isDesktop ? 0.72 : 0.56)) / baseH;
      let s = Math.min(byW, byH);
      s = clamp(s, 1.1, 1.35);
      if (vw < 768) s = Math.min(s, 1.2);
      return String(clamp(s, PHONE_SCALE_MIN, PHONE_SCALE_MAX));
    }

    function applyDefaultPhoneScaleIfNeeded() {
      if (!sizeInput || !panel || panel.classList.contains('minimized')) return;
      try {
        const b = getBundle();
        if (b && b.ui && b.ui.errlPhonePanelSize !== undefined && b.ui.errlPhonePanelSize !== '') return;
        if (localStorage.getItem(PHONE_SIZE_KEY) != null) return;
      } catch (_) {}
      const def = computeDefaultPhoneScale();
      sizeInput.value = def;
      syncPhoneUserScale(false);
    }

    function syncPhoneUserScale(persist = true) {
      if (!sizeInput || !panel) return;
      const normalizedStr = normalizeStoredPhoneSize(sizeInput.value);
      if (sizeInput.value !== normalizedStr) sizeInput.value = normalizedStr;
      let s = parseFloat(normalizedStr);
      if (!Number.isFinite(s)) s = 1;
      s = clamp(s, PHONE_SCALE_MIN, PHONE_SCALE_MAX);
      const normalized = String(s);
      if (sizeInput.value !== normalized) sizeInput.value = normalized;
      if (panel.classList.contains('minimized')) {
        try { panel.style.removeProperty('--phone-user-scale'); } catch (_) {}
      } else {
        panel.style.setProperty('--phone-user-scale', normalized);
      }
      const lab = $('errlPhonePanelSizeLabel');
      if (lab) lab.textContent = formatPhoneSizeLabel(s, panel.classList.contains('is-custom-sized'));
      sizeInput.setAttribute('aria-valuenow', normalized);
      if (persist) {
        sizeInput.dataset.userSet = '1';
        try { localStorage.setItem(PHONE_SIZE_KEY, normalized); } catch (_) {}
      }
    }
    on(sizeInput, 'input', () => syncPhoneUserScale(true));
    on(sizeInput, 'change', () => syncPhoneUserScale(true));
    syncPhoneUserScale(false);

    function syncMobileLargePanel() {
      if (!panel || !mobileLargeCb) return;
      panel.classList.toggle('errl-panel--mobile-sheet', !!mobileLargeCb.checked);
      try { localStorage.setItem(MOBILE_LARGE_KEY, mobileLargeCb.checked ? '1' : '0'); } catch (_) {}
    }
    if (mobileLargeCb) {
      on(mobileLargeCb, 'change', syncMobileLargePanel);
      on(mobileLargeCb, 'input', syncMobileLargePanel);
      syncMobileLargePanel();
    }

    settingsReady
      .then(() => {
        try {
          const b = getBundle();
          if (b && b.ui && b.ui.errlPhonePanelSize !== undefined && b.ui.errlPhonePanelSize !== '') {
            /* bundle owns phone size */
          } else {
            const leg = localStorage.getItem(PHONE_SIZE_KEY);
            if (leg != null && sizeInput) {
              sizeInput.value = normalizeStoredPhoneSize(leg);
              sizeInput.dispatchEvent(new Event('input', { bubbles: true }));
            }
          }
          if (!(b && b.ui && b.ui.errlPhoneMobileLarge !== undefined && String(b.ui.errlPhoneMobileLarge) !== '')) {
            const legM = localStorage.getItem(MOBILE_LARGE_KEY);
            if (legM != null && mobileLargeCb) {
              mobileLargeCb.checked = legM === '1';
              syncMobileLargePanel();
            }
          }
        } catch (_) {}
        requestAnimationFrame(() => recoverCorruptedPanelSize(true));
      })
      .catch(() => {});

    const EXPANDED_KEY = 'errl_phone_expanded_v1';
    const POS_KEY = 'errl_phone_expanded_pos_v1';
    let expanded = false;
    let dragging = false;
    let dragPid = null;
    let dragSX = 0, dragSY = 0, startLeft = 0, startTop = 0;

    // This panel should never restore to a floating position on new page loads.
    try {
      localStorage.setItem(EXPANDED_KEY, '0');
      localStorage.removeItem(POS_KEY);
    } catch (_) {}

    function lockPanelToBottomRight() {
      panel.classList.remove('expanded');
      panel.style.left = 'auto';
      panel.style.top = 'auto';
      panel.style.right = 'calc(10px + env(safe-area-inset-right, 0px))';
      panel.style.bottom = 'calc(10px + env(safe-area-inset-bottom, 0px))';
    }

    function enforcePanelInViewport(margin){
      const m = (typeof margin === 'number') ? margin : 10;
      const vw = window.innerWidth || document.documentElement.clientWidth || 1200;
      const vh = window.innerHeight || document.documentElement.clientHeight || 800;
      const r = panel.getBoundingClientRect();
      if (!r || !Number.isFinite(r.width) || !Number.isFinite(r.height)) return;
      const left = Math.max(m, Math.min(r.left, vw - r.width - m));
      const top = Math.max(m, Math.min(r.top, vh - r.height - m));
      panel.style.left = Math.round(left) + 'px';
      panel.style.top = Math.round(top) + 'px';
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
    }

    function undockFromCorner(){
      // Convert current corner-locked position into explicit left/top so dragging works.
      const r = panel.getBoundingClientRect();
      panel.style.left = Math.round(r.left) + 'px';
      panel.style.top = Math.round(r.top) + 'px';
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
    }

    const PHONE_ICON_UNDOCK =
      '<svg class="phone-expand-icon" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">' +
      '<path d="M8 2v12M2 8h12M6 4L8 2l2 2M6 12l2 2 2-2M4 6L2 8l2 2M12 6l2 2-2 2" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';
    const PHONE_ICON_MOVE =
      '<svg class="phone-expand-icon" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">' +
      '<path d="M8 1.8v12.4M1.8 8h12.4M6 3.8L8 1.8l2 2M6 12.2L8 14.2l2-2M3.8 6L1.8 8l2 2M12.2 6L14.2 8l-2 2" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';

    function applyExpandedState(){
      panel.classList.toggle('expanded', expanded);
      if (expandBtn) {
        expandBtn.innerHTML = expanded ? PHONE_ICON_MOVE : PHONE_ICON_UNDOCK;
        expandBtn.title = expanded
          ? 'Drag to move anywhere · Click to dock back in corner'
          : 'Undock & move phone freely';
        expandBtn.setAttribute(
          'aria-label',
          expanded
            ? 'Move Errl Phone freely (drag) or click to dock back in corner'
            : 'Undock Errl Phone to move freely'
        );
      }
      if (!expanded) {
        // Back to docked behavior.
        try { localStorage.setItem(EXPANDED_KEY, '0'); } catch(_) {}
        lockPanelToBottomRight();
        return;
      }
      try { localStorage.setItem(EXPANDED_KEY, '1'); } catch(_) {}
      undockFromCorner();
      enforcePanelInViewport(10);
    }

    function refreshDevEcosystemStatus() {
      const el = document.getElementById('devEcosystemStatus');
      const modeNames = { '0': 'Rainbow', '1': 'Mono', '2': 'Neon' };
      const colorMode = document.documentElement.getAttribute('data-ui-color-mode') || '0';
      const invertOn = document.documentElement.getAttribute('data-ui-invert') === 'true';
      const autoZenOn = !!document.getElementById('autoZenToggle')?.checked;
      const glLoaded = !!window.errlGLLoaded;
      let sessionLabel = 'Guest';
      let isAdmin = false;
      try {
        let user = null;
        if (window.errlSession && typeof window.errlSession.getCachedSessionSnapshot === 'function') {
          const snap = window.errlSession.getCachedSessionSnapshot();
          if (snap && snap.user && snap.user.username) user = snap.user;
        }
        if (!user) {
          const raw = localStorage.getItem('errl_session_cache_v1') || sessionStorage.getItem('errl_session_cache_v1');
          const parsed = raw ? JSON.parse(raw) : null;
          if (parsed && parsed.user && parsed.user.username) user = parsed.user;
        }
        if (user && user.username) {
          const roleStr = String(user.role || 'user').toLowerCase();
          isAdmin = roleStr === 'admin';
          const roleMeta = getRoleMeta(roleStr);
          sessionLabel = '@' + user.username + ' (' + roleMeta.label + ')';
        }
      } catch (_) {}

      const navCfg = window.errlNavLab && typeof window.errlNavLab.getConfig === 'function'
        ? window.errlNavLab.getConfig()
        : null;
      const bubbleCfg = window.errlBubbleLab && typeof window.errlBubbleLab.getConfig === 'function'
        ? window.errlBubbleLab.getConfig()
        : null;
      const siteDefState = window.__errlSiteDefaultState || null;
      const hasLocalBundle = !!localStorage.getItem(SETTINGS_KEY);
      const dirty = isBundleDirty();
      const defaultSource = dirty
        ? 'Unsaved draft'
        : (hasLocalBundle
            ? `Saved local v${PORTAL_LAYOUT_VERSION}`
            : (siteDefState && siteDefState.active ? 'Admin Global' : 'Shipped default'));
      const vw = window.innerWidth || 0;
      const vh = window.innerHeight || 0;
      const dpr = (window.devicePixelRatio || 1).toFixed(2);
      const dbg = window.errlDebug && typeof window.errlDebug.config === 'function'
        ? window.errlDebug.config()
        : null;

      const hiddenDebugLayers = [];
      if (dbg) {
        if (dbg.bgParticles === false) hiddenDebugLayers.push('Particles');
        if (dbg.risingBubbles === false) hiddenDebugLayers.push('Bubbles');
        if (dbg.vignette === false) hiddenDebugLayers.push('Vignette');
      }
      if (el) {
        const rows = [
          ['Account', sessionLabel],
          ['Nav Mode', navCfg ? `${navCfg.mode} · gap ${Number(navCfg.spacing || 1).toFixed(2)}x` : 'orbital'],
          ['Bubbles', bubbleCfg ? `${bubbleCfg.form} · ${bubbleCfg.palette} · ${bubbleCfg.count}` : 'default'],
          ['Defaults', defaultSource],
          ['Site style', (modeNames[colorMode] || 'Rainbow') + (invertOn ? ' · Inverted' : '')],
          ['WebGL', glLoaded ? 'Active' : 'Dormant (DOM)'],
          ['Auto Zen', autoZenOn ? 'On (~60s)' : 'Off'],
          ['Viewport', `${vw}×${vh} @ ${dpr}x${dbg?.perfSafe ? ' · Perf-Safe' : ''}`],
        ];
        if (hiddenDebugLayers.length) {
          rows.push(['Hidden layers', hiddenDebugLayers.join(', ')]);
        }
        el.innerHTML = rows
          .map(([k, v]) => `<div style="display:flex;justify-content:space-between;gap:8px;"><span style="opacity:.7">${k}</span><span>${String(v).replace(/</g, '&lt;')}</span></div>`)
          .join('');
      }

      const adminBox = document.getElementById('devAdminDefaultControls');
      if (adminBox) adminBox.hidden = !isAdmin;
      const adminBtn = document.getElementById('phoneAdminDefaultBtn');
      if (adminBtn) adminBtn.hidden = !isAdmin;
      const defBadge = document.getElementById('devSiteDefaultBadge');
      if (defBadge) {
        defBadge.textContent = siteDefState && siteDefState.active
          ? 'Custom Admin Default'
          : 'Shipped default';
      }

      const inspCb = document.getElementById('devUiInspectorToggle');
      if (inspCb && window.errlUiInspector) {
        inspCb.checked = !!window.errlUiInspector.isActive();
      }
      const perfCb = document.getElementById('devPerfSafeToggle');
      if (perfCb && dbg) perfCb.checked = !!dbg.perfSafe;
      const pairCb = document.getElementById('devShowNavPairToggle');
      if (pairCb) {
        try { pairCb.checked = localStorage.getItem('errl_dev_show_nav_pair_v1') === '1'; } catch (_) {}
      }
      const pCb = document.getElementById('devDbgParticlesToggle');
      if (pCb && dbg) pCb.checked = dbg.bgParticles !== false;
      const bCb = document.getElementById('devDbgBubblesToggle');
      if (bCb && dbg) bCb.checked = dbg.risingBubbles !== false;
      const vCb = document.getElementById('devDbgVignetteToggle');
      if (vCb && dbg) vCb.checked = dbg.vignette !== false;
      const oCb = document.getElementById('devDbgOverlayToggle');
      if (oCb && dbg) oCb.checked = !!dbg.overlay;
      const gCb = document.getElementById('devDbgOrbsToggle');
      if (gCb && dbg) gCb.checked = !!dbg.orbs;
      const dprSel = document.getElementById('devDprCapSelect');
      if (dprSel && dbg) dprSel.value = dbg.dprCap != null ? String(dbg.dprCap) : '';
    }
    window.__errlRefreshDevStatus = refreshDevEcosystemStatus;
    window.addEventListener('errl:session-changed', refreshDevEcosystemStatus);
    window.addEventListener('errl:ui-prefs-changed', refreshDevEcosystemStatus);
    window.addEventListener('errl:site-default-changed', refreshDevEcosystemStatus);
    window.addEventListener('errl:draft-dirty-changed', refreshDevEcosystemStatus);
    window.addEventListener('errl:settings-saved', refreshDevEcosystemStatus);
    window.addEventListener('errl:bubble-lab-changed', refreshDevEcosystemStatus);
    window.addEventListener('errl:nav-lab-changed', refreshDevEcosystemStatus);
    window.addEventListener('resize', () => {
      if (document.getElementById('errlPanel')?.getAttribute('data-active-tab') === 'dev') {
        refreshDevEcosystemStatus();
      }
    });
    refreshDevEcosystemStatus();

    // Bind Dev tab diagnostic & debug toggles
    const devInspCb = document.getElementById('devUiInspectorToggle');
    if (devInspCb) {
      devInspCb.addEventListener('change', () => {
        if (window.errlUiInspector) window.errlUiInspector.toggle(devInspCb.checked);
      });
    }
    const devPerfCb = document.getElementById('devPerfSafeToggle');
    if (devPerfCb) {
      devPerfCb.addEventListener('change', () => {
        if (window.errlDebug) window.errlDebug.set('perfSafe', devPerfCb.checked);
        refreshDevEcosystemStatus();
      });
    }
    const devPairCb = document.getElementById('devShowNavPairToggle');
    if (devPairCb) {
      devPairCb.addEventListener('change', () => {
        try {
          if (devPairCb.checked) localStorage.setItem('errl_dev_show_nav_pair_v1', '1');
          else localStorage.removeItem('errl_dev_show_nav_pair_v1');
        } catch (_) {}
        if (typeof window.__errlRefreshNavModePairUi === 'function') {
          window.__errlRefreshNavModePairUi();
        }
      });
    }
    const devPairNowBtn = document.getElementById('devPairNavNowBtn');
    if (devPairNowBtn) {
      devPairNowBtn.title = 'Updates Bubbles form, palette, finish & fill to match the active Nav mode';
      devPairNowBtn.addEventListener('click', () => {
        if (typeof window.__errlPairActiveNavMode === 'function') {
          window.__errlPairActiveNavMode();
          const prev = devPairNowBtn.textContent;
          devPairNowBtn.textContent = 'Bubbles paired ✓';
          setTimeout(() => { devPairNowBtn.textContent = prev || 'Pair Style'; }, 1400);
        }
      });
    }
    const devLayerMap = [
      ['devDbgParticlesToggle', 'bgParticles'],
      ['devDbgBubblesToggle', 'risingBubbles'],
      ['devDbgVignetteToggle', 'vignette'],
      ['devDbgOverlayToggle', 'overlay'],
      ['devDbgOrbsToggle', 'orbs'],
    ];
    devLayerMap.forEach(([id, flag]) => {
      const cb = document.getElementById(id);
      if (!cb) return;
      cb.addEventListener('change', () => {
        if (window.errlDebug) window.errlDebug.set(flag, cb.checked);
        refreshDevEcosystemStatus();
      });
    });
    const navGlOrbsCb = document.getElementById('glOrbsToggle');
    if (navGlOrbsCb) {
      navGlOrbsCb.addEventListener('change', () => {
        const dCb = document.getElementById('devDbgOrbsToggle');
        if (dCb && dCb.checked !== navGlOrbsCb.checked) dCb.checked = navGlOrbsCb.checked;
      });
    }
    const bgVigCb = document.getElementById('vignetteToggle');
    if (bgVigCb) {
      bgVigCb.addEventListener('change', () => {
        const dCb = document.getElementById('devDbgVignetteToggle');
        if (dCb && dCb.checked !== bgVigCb.checked) dCb.checked = bgVigCb.checked;
      });
    }
    const devDprSel = document.getElementById('devDprCapSelect');
    if (devDprSel) {
      devDprSel.addEventListener('change', () => {
        const val = devDprSel.value ? Number(devDprSel.value) : null;
        if (window.errlDebug) window.errlDebug.setDprCap(val);
        refreshDevEcosystemStatus();
      });
    }

    const moreTabsToggle = document.getElementById('panelTabsMoreToggle');
    const moreTabsDrawer = document.getElementById('panelTabsMore');
    const phoneTabsPill = document.getElementById('phoneTabsPill');
    const phoneDockTrack = document.getElementById('phoneDockTrack');
    const phoneDockIndicator = document.getElementById('phoneDockIndicator');
    const phoneResizeHandle = document.getElementById('phoneResizeHandle');
    const ADVANCED_TABS = new Set(['scene', 'bg', 'hud', 'dev']);
    const CUSTOM_RECT_KEY = 'errl_phone_custom_rect_v1';
    const TAB_ACCENT_COLORS = {
      home: '#34e1ff',
      rb: '#ff4fd8',
      nav: '#fb7185',
      errl: '#a855ff',
      paint: '#00f5a0',
      pin: '#00f5a0',
      adv: '#ff9f43',
      scene: '#ffe95c',
      bg: '#38bdf8',
      hud: '#c084fc',
      dev: '#a3e635',
    };

    // Consolidated BG & FX sub-tabs: Backdrop | Color | GL
    const bgFxSubtabHost = document.getElementById('bgFxSubtabHost');
    const bgFxBackdropPane = document.getElementById('bgFxBackdropPane');
    const bgFxColorPane = document.getElementById('bgFxColorPane');
    const bgFxGlPane = document.getElementById('bgFxGlPane');
    let setBgFxSubtab = null;
    if (bgFxSubtabHost && bgFxBackdropPane && bgFxColorPane && bgFxGlPane) {
      const showBgFxPane = (id) => {
        bgFxBackdropPane.hidden = id !== 'backdrop';
        bgFxColorPane.hidden = id !== 'color';
        bgFxGlPane.hidden = id !== 'gl';
      };
      const bgFxBar = createSubTabBar({
        tabs: [
          { id: 'backdrop', label: 'Backdrop' },
          { id: 'color', label: 'Color' },
          { id: 'gl', label: 'GL' },
        ],
        activeId: 'backdrop',
        ariaLabel: 'Background and FX view',
        onChange: showBgFxPane,
      });
      bgFxSubtabHost.appendChild(bgFxBar.el);
      showBgFxPane('backdrop');
      setBgFxSubtab = (id) => {
        bgFxBar.setActive(id, { silent: true });
        showBgFxPane(id);
      };
    }

    function applySavedCustomRect() {
      if (panel.classList.contains('minimized')) return;
      try {
        const raw = localStorage.getItem(CUSTOM_RECT_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        const maxW = Math.max(240, Math.min(window.innerWidth - 20, 720));
        const maxH = Math.max(320, Math.min(window.innerHeight - 20, 880));
        if (parsed && Number.isFinite(parsed.w) && Number.isFinite(parsed.h)) {
          panel.style.width = `${Math.round(clamp(parsed.w, 220, maxW))}px`;
          panel.style.height = `${Math.round(clamp(parsed.h, 300, maxH))}px`;
          panel.classList.add('is-custom-sized');
        }
      } catch (_) {}
    }

    function clearCustomRect() {
      try { localStorage.removeItem(CUSTOM_RECT_KEY); } catch (_) {}
      panel.classList.remove('is-custom-sized');
      panel.style.removeProperty('width');
      panel.style.removeProperty('height');
      requestAnimationFrame(syncPhoneDockIndicator);
    }

    // Drag top-left corner handle to stretch Errl Phone in the exact direction the pointer pulls (docked OR floating)
    if (phoneResizeHandle) {
      let resizing = false;
      let startX = 0;
      let startY = 0;
      let startW = 0;
      let startH = 0;
      let anchorRight = 0;
      let anchorBottom = 0;
      let resizeUndocked = false;
      phoneResizeHandle.addEventListener('pointerdown', (e) => {
        if (panel.classList.contains('minimized')) return;
        e.preventDefault();
        e.stopPropagation();
        resizing = true;
        const r = panel.getBoundingClientRect();
        startX = e.clientX;
        startY = e.clientY;
        startW = r.width;
        startH = r.height;
        anchorRight = r.right;
        anchorBottom = r.bottom;
        resizeUndocked = expanded || (Boolean(panel.style.left) && panel.style.left !== 'auto');
        panel.classList.add('is-resizing', 'is-custom-sized');
        try { phoneResizeHandle.setPointerCapture(e.pointerId); } catch (_) {}
      });
      phoneResizeHandle.addEventListener('pointermove', (e) => {
        if (!resizing) return;
        const isDesktop = window.innerWidth >= 641;
        const minW = isDesktop ? 250 : 230;
        const minH = isDesktop ? 340 : 330;
        const maxW = Math.max(260, Math.min(window.innerWidth - 20, 720));
        const maxH = Math.max(360, Math.min(window.innerHeight - 20, 880));
        // Pulling top-left outward (up/left) grows width/height in that exact direction
        let nextW = Math.round(clamp(startW + (startX - e.clientX), minW, maxW));
        let nextH = Math.round(clamp(startH + (startY - e.clientY), minH, maxH));
        if (resizeUndocked) {
          const maxLeftW = Math.max(minW, Math.round(anchorRight - 8));
          const maxTopH = Math.max(minH, Math.round(anchorBottom - 8));
          nextW = Math.min(nextW, maxLeftW);
          nextH = Math.min(nextH, maxTopH);
          panel.style.left = `${Math.round(anchorRight - nextW)}px`;
          panel.style.top = `${Math.round(anchorBottom - nextH)}px`;
          panel.style.right = 'auto';
          panel.style.bottom = 'auto';
        }
        panel.style.width = `${nextW}px`;
        panel.style.height = `${nextH}px`;
        const lab = $('errlPhonePanelSizeLabel');
        if (lab) lab.textContent = 'Custom';
        syncPhoneDockIndicator();
      });
      const finishResize = (e) => {
        if (!resizing) return;
        resizing = false;
        panel.classList.remove('is-resizing');
        try { phoneResizeHandle.releasePointerCapture(e.pointerId); } catch (_) {}
        const r = panel.getBoundingClientRect();
        try {
          localStorage.setItem(CUSTOM_RECT_KEY, JSON.stringify({ w: Math.round(r.width), h: Math.round(r.height) }));
        } catch (_) {}
        requestAnimationFrame(syncPhoneDockIndicator);
      };
      phoneResizeHandle.addEventListener('pointerup', finishResize);
      phoneResizeHandle.addEventListener('pointercancel', finishResize);
      phoneResizeHandle.addEventListener('dblclick', (e) => {
        e.preventDefault();
        e.stopPropagation();
        clearCustomRect();
      });
    }

    // Home tab "?" quick guide toggle
    const phoneHomeHelpBtn = document.getElementById('phoneHomeHelpBtn');
    const phoneHomeGuide = document.getElementById('phoneHomeGuide');
    if (phoneHomeHelpBtn && phoneHomeGuide) {
      phoneHomeHelpBtn.addEventListener('click', () => {
        const nextOpen = phoneHomeGuide.hidden;
        phoneHomeGuide.hidden = !nextOpen;
        phoneHomeHelpBtn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
      });
    }

    let hoveredDockTab = null;

    function moveDockIndicatorTo(targetEl, accentKey) {
      const pillHost = phoneTabsPill || phoneDockTrack;
      if (!pillHost || !phoneDockIndicator) return;
      if (panel.classList.contains('minimized')) return;
      if (!targetEl || targetEl.offsetWidth <= 0) {
        phoneDockIndicator.style.opacity = '0';
        return;
      }
      const hostRect = pillHost.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();
      if (!hostRect.width || !targetRect.width) {
        phoneDockIndicator.style.opacity = '0';
        return;
      }
      const color = TAB_ACCENT_COLORS[accentKey] || '#34e1ff';
      phoneDockIndicator.style.setProperty('--indicator-color', color);
      phoneDockIndicator.style.left = `${Math.round(targetRect.left - hostRect.left - pillHost.clientLeft)}px`;
      phoneDockIndicator.style.top = `${Math.round(targetRect.top - hostRect.top - pillHost.clientTop)}px`;
      phoneDockIndicator.style.width = `${Math.round(targetRect.width)}px`;
      phoneDockIndicator.style.height = `${Math.round(targetRect.height)}px`;
      phoneDockIndicator.style.opacity = '1';
    }

    function syncPhoneDockIndicator() {
      const pillHost = phoneTabsPill || phoneDockTrack;
      if (!pillHost || !phoneDockIndicator) return;
      if (panel.classList.contains('minimized')) return;
      if (hoveredDockTab && hoveredDockTab.offsetParent !== null) {
        const hoverKey = hoveredDockTab.getAttribute('data-tab') || (hoveredDockTab.classList.contains('tab-more-toggle') ? 'adv' : (panel.getAttribute('data-active-tab') || 'home'));
        moveDockIndicatorTo(hoveredDockTab, hoverKey);
        return;
      }
      const curKey = panel.getAttribute('data-active-tab') || 'home';
      let target = pillHost.querySelector(`.tab[data-tab="${curKey}"]`);
      if (target && target.offsetParent === null && moreTabsToggle) {
        target = moreTabsToggle;
      }
      moveDockIndicatorTo(target, curKey);
    }

    // Smooth hover-glide animation across the neon switcher (returns to active tab on leave)
    if (phoneTabsPill) {
      const clearHoverDockTab = () => {
        if (!hoveredDockTab) return;
        hoveredDockTab = null;
        syncPhoneDockIndicator();
      };
      phoneTabsPill.addEventListener('pointermove', (e) => {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        const btn = e.target && e.target.closest ? e.target.closest('.tab, .tab-more-toggle') : null;
        if (!btn || !phoneTabsPill.contains(btn)) return;
        if (hoveredDockTab === btn) return;
        hoveredDockTab = btn;
        const key = btn.getAttribute('data-tab') || (btn.classList.contains('tab-more-toggle') ? 'adv' : (panel.getAttribute('data-active-tab') || 'home'));
        moveDockIndicatorTo(btn, key);
      });
      phoneTabsPill.addEventListener('pointerleave', clearHoverDockTab);
      phoneTabsPill.addEventListener('mouseleave', clearHoverDockTab);
      phoneTabsPill.addEventListener('pointerout', (e) => {
        if (!e.relatedTarget || !phoneTabsPill.contains(e.relatedTarget)) {
          clearHoverDockTab();
        }
      });
    }

    window.addEventListener('resize', () => requestAnimationFrame(syncPhoneDockIndicator));
    if (sizeInput) {
      sizeInput.addEventListener('input', () => {
        clearCustomRect();
        requestAnimationFrame(syncPhoneDockIndicator);
      });
    }
    if (typeof ResizeObserver === 'function' && (phoneTabsPill || phoneDockTrack)) {
      const ro = new ResizeObserver(() => requestAnimationFrame(syncPhoneDockIndicator));
      ro.observe(phoneTabsPill || phoneDockTrack);
    }

    function setMoreTabsOpen(open) {
      if (!moreTabsToggle || !moreTabsDrawer) return;
      moreTabsDrawer.hidden = !open;
      moreTabsToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      moreTabsToggle.classList.toggle('is-open', open);
      if (phoneTabsPill) phoneTabsPill.classList.toggle('is-expanded', open);
      const lbl = moreTabsToggle.querySelector('.label');
      if (lbl) lbl.textContent = open ? 'More ▾' : 'More ▴';
      requestAnimationFrame(syncPhoneDockIndicator);
    }

    if (moreTabsToggle && moreTabsDrawer) {
      moreTabsToggle.addEventListener('click', () => {
        setMoreTabsOpen(moreTabsDrawer.hidden);
      });
    }

    function activateTab(rawKey){
      let key = rawKey;
      if (rawKey === 'pin') {
        key = 'paint';
      } else if (rawKey === 'hue') {
        key = 'bg';
        if (setBgFxSubtab) setBgFxSubtab('color');
      } else if (rawKey === 'glb') {
        key = 'bg';
        if (setBgFxSubtab) setBgFxSubtab('gl');
      }
      const tabButtons = tabsWrap ? Array.from(tabsWrap.querySelectorAll('.tab')) : [];
      const tabSections = sections.filter((sec) => sec.getAttribute('data-tab') === key);
      const tabSectionId = tabSections[0] ? (tabSections[0].id || `panel-section-${key}`) : '';
      if (tabSections[0] && !tabSections[0].id) tabSections[0].id = tabSectionId;
      // Keep Advanced row open when switching into an Advanced tab; highlight Adv toggle
      if (ADVANCED_TABS.has(key)) {
        setMoreTabsOpen(true);
      }
      if (moreTabsToggle) {
        moreTabsToggle.classList.toggle('has-active-child', ADVANCED_TABS.has(key));
      }
      hoveredDockTab = null;
      requestAnimationFrame(syncPhoneDockIndicator);
      // toggle buttons
      if (tabsWrap){
        tabButtons.forEach((btn, idx)=>{
          const on = btn.getAttribute('data-tab') === key;
          btn.classList.toggle('active', on);
          btn.setAttribute('aria-selected', on ? 'true' : 'false');
          btn.setAttribute('tabindex', on ? '0' : '-1');
          if (tabSectionId) btn.setAttribute('aria-controls', tabSectionId);
          if (!btn.id) {
            const tabKey = btn.getAttribute('data-tab') || `idx${idx}`;
            btn.id = `panel-tab-${tabKey}`;
          }
        });
      }
      // toggle sections
      sections.forEach(sec=>{
        const on = sec.getAttribute('data-tab') === key;
        sec.style.display = on ? 'block' : 'none';
        sec.setAttribute('role', 'tabpanel');
        if (tabSectionId && sec.id !== tabSectionId) {
          sec.removeAttribute('aria-labelledby');
        }
      });
      if (tabSections[0]) {
        const activeTab = tabButtons.find((btn) => btn.getAttribute('data-tab') === key);
        if (activeTab) tabSections[0].setAttribute('aria-labelledby', activeTab.id);
      }
      try { panel.setAttribute('data-active-tab', key); } catch (_) {}
      mobileSliderLock?.lockAll();
      const sharedResetBtn = document.getElementById('phoneTabResetBtn');
      if (sharedResetBtn) {
        const resetLabel = TAB_DISPLAY_LABELS[key] || key.toUpperCase();
        sharedResetBtn.title = key === 'home' ? 'Reset all controls to default' : `Reset ${resetLabel} tab to default`;
        sharedResetBtn.setAttribute('aria-label', sharedResetBtn.title);
      }
      if (key === 'dev') refreshDevEcosystemStatus();
      if (contentWrapper) {
        contentWrapper.scrollTop = 0;
        try { contentWrapper.scrollTo({ top: 0, behavior: 'auto' }); } catch (_) { contentWrapper.scrollTop = 0; }
        if (toTop) {
          toTop.disabled = true;
          toTop.classList.remove('is-scrollable');
        }
      }
    }

    function setupTabHelpNotes() {
      const tabDetails = new Map();
      const firstSectionByTab = new Map();
      const lastSectionByTab = new Map();
      const intros = Array.from(panel.querySelectorAll('.panel-tab-intro'));

      sections.forEach((section) => {
        const key = section.getAttribute('data-tab');
        if (!key) return;
        if (!firstSectionByTab.has(key)) firstSectionByTab.set(key, section);
        lastSectionByTab.set(key, section);
      });

      intros.forEach((intro) => {
        const section = intro.closest('.panel-section');
        const key = section && section.getAttribute ? section.getAttribute('data-tab') : '';
        if (!key) return;
        const html = String(intro.innerHTML || '').trim();
        if (!html) return;
        if (!tabDetails.has(key)) tabDetails.set(key, []);
        tabDetails.get(key).push(html);
      });

      tabDetails.forEach((detailItems, key) => {
        const host = firstSectionByTab.get(key);
        if (!host || !detailItems.length) return;
        if (host.querySelector('.panel-tab-help')) return;

        const summary = TAB_HELP_SUMMARIES[key] || 'Quick controls for this tab.';
        const helpId = `panel-tab-help-${key}`;
        const listHtml = detailItems.map((item) => `<li>${item}</li>`).join('');

        const wrapper = document.createElement('div');
        wrapper.className = 'panel-tab-help';
        wrapper.innerHTML = `
          <div class="panel-tab-help__row">
            <span class="panel-tab-help__summary">${summary}</span>
            <button type="button" class="panel-tab-help__btn" aria-expanded="false" aria-controls="${helpId}" title="More info">?</button>
          </div>
          <div id="${helpId}" class="panel-tab-help__details" hidden>
            <ul class="panel-tab-help__list">${listHtml}</ul>
          </div>
        `;

        host.insertBefore(wrapper, host.firstChild);
        const helpBtn = wrapper.querySelector('.panel-tab-help__btn');
        const helpDetails = wrapper.querySelector('.panel-tab-help__details');
        if (helpBtn && helpDetails) {
          helpBtn.addEventListener('click', () => {
            const open = helpBtn.getAttribute('aria-expanded') === 'true';
            helpBtn.setAttribute('aria-expanded', open ? 'false' : 'true');
            helpDetails.hidden = open;
          });
        }
      });

      intros.forEach((intro) => {
        intro.hidden = true;
        intro.setAttribute('aria-hidden', 'true');
      });
    }

    // Helper: clear any inline minimized constraints (from previous versions or HTML)
    function clearMinimizedInlineStyles(){
      const props = ['width','height','padding','border-radius','overflow','right','top','left','bottom','min-width','max-width','max-height'];
      props.forEach(p => { try { panel.style.removeProperty(p); } catch(_) {} });
    }

    const PANEL_SIZE_FLOOR_PX = 120;

    function recoverCorruptedPanelSize(reloadOnFailure) {
      if (!panel || panel.classList.contains('minimized')) return false;
      const r = panel.getBoundingClientRect();
      if (r.width >= PANEL_SIZE_FLOOR_PX && r.height >= PANEL_SIZE_FLOOR_PX) return false;
      try {
        localStorage.removeItem(SETTINGS_KEY);
        localStorage.removeItem(PHONE_SIZE_KEY);
        localStorage.removeItem(EXPANDED_KEY);
        localStorage.removeItem(POS_KEY);
      } catch (_) {}
      clearMinimizedInlineStyles();
      panel.classList.remove('expanded');
      try { panel.style.removeProperty('--phone-user-scale'); } catch (_) {}
      if (sizeInput) {
        sizeInput.value = '1';
        syncPhoneUserScale(false);
      }
      lockPanelToBottomRight();
      if (reloadOnFailure) {
        window.location.reload();
        return true;
      }
      return true;
    }
    setupTabHelpNotes();
    // initial tab: start on the calm, welcoming Home tab
    activateTab('home');
    applySavedCustomRect();

    // Expose tab jump helper for Profile tray & external buttons
    window.__errlPhoneActivateTab = activateTab;

    // Wire Home tab guided jump cards & quick action shortcuts
    panel.querySelectorAll('[data-jump-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-jump-tab');
        if (target) activateTab(target);
      });
    });

    const homeZenBtn = panel.querySelector('[data-home-action="zen"]');
    const zenCheckbox = document.getElementById('zenModeToggle');
    const syncHomeZenBtn = () => {
      if (!homeZenBtn || !zenCheckbox) return;
      const on = Boolean(zenCheckbox.checked);
      homeZenBtn.classList.toggle('is-active', on);
      homeZenBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    };
    if (homeZenBtn && zenCheckbox) {
      syncHomeZenBtn();
      zenCheckbox.addEventListener('change', syncHomeZenBtn);
      homeZenBtn.addEventListener('click', () => {
        zenCheckbox.click();
        syncHomeZenBtn();
      });
    }

    const homeBurstBtn = panel.querySelector('[data-home-action="burst"]');
    if (homeBurstBtn) {
      let burstHoldTimer = null;
      let burstHoldInterval = null;
      let burstHeldFired = false;
      const fireBurst = () => {
        const burst = document.getElementById('burstBtn');
        if (burst) burst.click();
      };
      const stopBurstHold = () => {
        if (burstHoldTimer) {
          clearTimeout(burstHoldTimer);
          burstHoldTimer = null;
        }
        if (burstHoldInterval) {
          clearInterval(burstHoldInterval);
          burstHoldInterval = null;
        }
      };
      homeBurstBtn.addEventListener('pointerdown', () => {
        burstHeldFired = false;
        stopBurstHold();
        const prefersReduced =
          window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        burstHoldTimer = setTimeout(() => {
          burstHoldTimer = null;
          burstHeldFired = true;
          fireBurst();
          if (!prefersReduced) {
            burstHoldInterval = setInterval(fireBurst, 180);
          }
        }, 280);
      });
      ['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach((evt) => {
        homeBurstBtn.addEventListener(evt, stopBurstHold);
      });
      homeBurstBtn.addEventListener('click', (e) => {
        if (burstHeldFired) {
          burstHeldFired = false;
          e.preventDefault();
          return;
        }
        fireBurst();
      });
    }

    // Wire Home tab "Keep phone unlocked on return visits" checkbox
    const keepUnlockedEl = document.getElementById('phoneKeepUnlockedToggle');
    if (keepUnlockedEl) {
      const KEEP_KEY = 'errl_keep_phone_unlocked_v1';
      const DEV_KEY = 'errl_dev_unlock_v1';
      try {
        keepUnlockedEl.checked = localStorage.getItem(KEEP_KEY) === '1';
      } catch (_) {}
      keepUnlockedEl.addEventListener('change', () => {
        try {
          if (keepUnlockedEl.checked) {
            localStorage.setItem(KEEP_KEY, '1');
            if (document.body.classList.contains('errl-phone-unlocked')) {
              localStorage.setItem(DEV_KEY, 'true');
            }
          } else {
            localStorage.removeItem(KEEP_KEY);
            localStorage.removeItem(DEV_KEY);
          }
        } catch (_) {}
      });
    }

    const homeResetBtn = panel.querySelector('[data-home-action="reset"]');
    if (homeResetBtn) {
      homeResetBtn.addEventListener('click', () => {
        const reset = document.getElementById('hudResetAllDefaultsBtn');
        if (reset) reset.click();
      });
    }

    // Wire Home tab 5 real Bubble Lab mode pills <-> window.errlBubbleLab & #rbInteractionMode
    const rbModeSelect = document.getElementById('rbInteractionMode');
    const homeBubbleModeBtns = Array.from(panel.querySelectorAll('[data-home-bubble-mode]'));
    const homeBubbleModeDesc = document.getElementById('phoneHomeBubbleModeDesc');
    const BUBBLE_MODE_DESCS = {
      ambient: 'Gentle drift, pointer pull & tap ripples.',
      fling: 'Sweep to sling rising bubbles; tap to pop.',
      repel: 'Cursor & touch part rising bubbles smoothly.',
      'zero-g': 'Suspend bubbles and lazily drift in space.',
      rain: 'Slow downward oil-rain cascade past Errl.',
    };
    const syncHomeBubbleModes = () => {
      const cfg = window.errlBubbleLab && typeof window.errlBubbleLab.getConfig === 'function'
        ? window.errlBubbleLab.getConfig()
        : null;
      const modeVal = (cfg && cfg.interaction) || (rbModeSelect && rbModeSelect.value === 'classic' ? 'fling' : 'ambient');
      homeBubbleModeBtns.forEach((b) => {
        const key = b.getAttribute('data-home-bubble-mode');
        const on = key === modeVal;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      if (homeBubbleModeDesc) {
        homeBubbleModeDesc.textContent = BUBBLE_MODE_DESCS[modeVal] || BUBBLE_MODE_DESCS.ambient;
      }
    };
    if (homeBubbleModeBtns.length) {
      homeBubbleModeBtns.forEach((b) => {
        b.addEventListener('click', () => {
          const next = b.getAttribute('data-home-bubble-mode');
          if (!next) return;
          if (rbModeSelect) {
            rbModeSelect.value = next === 'fling' ? 'classic' : 'ambient';
          }
          if (window.errlBubbleLab && typeof window.errlBubbleLab.setConfig === 'function') {
            window.errlBubbleLab.setConfig({ interaction: next });
          }
          syncHomeBubbleModes();
        });
      });
      if (rbModeSelect) rbModeSelect.addEventListener('change', syncHomeBubbleModes);
      window.addEventListener('errl:bubble-lab-changed', syncHomeBubbleModes);
      setTimeout(syncHomeBubbleModes, 120);
    }

    // Wire Colors (Hue) quick layer chips <-> #hueTarget
    const hueTargetSelect = document.getElementById('hueTarget');
    const hueTargetPills = Array.from(panel.querySelectorAll('[data-hue-target-pill]'));
    const syncHueTargetPills = () => {
      if (!hueTargetSelect) return;
      const val = String(hueTargetSelect.value || 'nav');
      hueTargetPills.forEach((b) => {
        const on = b.getAttribute('data-hue-target-pill') === val;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };
    if (hueTargetSelect && hueTargetPills.length) {
      syncHueTargetPills();
      hueTargetSelect.addEventListener('change', syncHueTargetPills);
      hueTargetPills.forEach((b) => {
        b.addEventListener('click', () => {
          const next = b.getAttribute('data-hue-target-pill');
          if (!next) return;
          hueTargetSelect.value = next;
          hueTargetSelect.dispatchEvent(new Event('change', { bubbles: true }));
          syncHueTargetPills();
        });
      });
    }

    // Wire Home tab Portal Vibe buttons + dynamic Global Admin Presets <-> Scene tab
    const homePresetRow = document.getElementById('phoneHomePresetRow');
    const homeVibeBadge = document.getElementById('phoneHomeVibeBadge');
    const homePresetDesc = document.getElementById('phoneHomePresetDesc');
    const PRESET_DESCS = {
      atmospheric: 'Lava Lamp nav bubbles & Soap Pearl spheres.',
      portal: 'Classic orbital nav bubbles & Soap Pearl halos.',
    };
    const sceneAtmoBtn = document.getElementById('scenePresetAtmospheric');
    const scenePortalBtn = document.getElementById('scenePresetPortal');
    let latestSceneGlobalPresets = [];
    const syncHomePresets = (activeKey, activeLabel) => {
      if (homeVibeBadge) {
        homeVibeBadge.textContent = activeLabel
          || (activeKey === 'portal' ? 'Portal Classic' : (activeKey === 'atmospheric' ? 'Atmospheric' : 'Custom'));
      }
      if (homePresetDesc) {
        const globalMatch = typeof activeKey === 'string' && activeKey.startsWith('global:')
          ? latestSceneGlobalPresets.find((p) => `global:${p.id}` === activeKey)
          : null;
        homePresetDesc.textContent = globalMatch?.blurb
          || PRESET_DESCS[activeKey]
          || 'Custom Portal vibe — nav bubbles, stage & atmosphere.';
      }
      panel.querySelectorAll('[data-home-preset]').forEach((b) => {
        const on = activeKey != null && b.getAttribute('data-home-preset') === activeKey;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };
    const renderHomePresetRow = (activeKey = 'atmospheric', activeLabel = null) => {
      if (!homePresetRow) return;
      homePresetRow.innerHTML = '';
      const makeBtn = (key, label, title, onClick) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `phone-home__seg-btn${key === activeKey ? ' is-active' : ''}`;
        btn.setAttribute('data-home-preset', key);
        btn.setAttribute('aria-pressed', key === activeKey ? 'true' : 'false');
        btn.title = title;
        btn.textContent = label;
        btn.addEventListener('click', onClick);
        return btn;
      };
      homePresetRow.appendChild(
        makeBtn('atmospheric', 'Atmospheric', 'Current look: Lava Lamp nav & Soap Pearl spheres', () => {
          sceneAtmoBtn?.click();
          syncHomePresets('atmospheric', 'Atmospheric');
        })
      );
      homePresetRow.appendChild(
        makeBtn('portal', 'Portal Classic', 'Classic look: Orbital nav & Soap Pearl halos', () => {
          scenePortalBtn?.click();
          syncHomePresets('portal', 'Portal Classic');
        })
      );
      latestSceneGlobalPresets.slice(0, 3).forEach((p) => {
        homePresetRow.appendChild(
          makeBtn(`global:${p.id}`, `★ ${p.name}`, p.blurb || `Global preset: ${p.name}`, () => {
            if (typeof window.__errlApplySavedPresetById === 'function') {
              window.__errlApplySavedPresetById(p.id);
            }
            syncHomePresets(`global:${p.id}`, p.name);
          })
        );
      });
      syncHomePresets(activeKey, activeLabel);
    };
    renderHomePresetRow('atmospheric', 'Atmospheric');
    window.addEventListener('errl:scene-preset-applied', (ev) => {
      const id = ev?.detail?.id || null;
      const label = ev?.detail?.label || null;
      syncHomePresets(id, label);
    });
    window.addEventListener('errl:presets-updated', (ev) => {
      const list = Array.isArray(ev?.detail?.presets) ? ev.detail.presets : [];
      latestSceneGlobalPresets = list.filter((p) => p.scope === 'global');
      renderHomePresetRow(ev?.detail?.activeId ?? 'atmospheric', ev?.detail?.activeLabel ?? null);
    });

    // Wire Home tab Bubbles slider directly to window.errlBubbleLab (riseSpeed | count | scale) + legacy sync
    const bubbleSliderEl = document.getElementById('phoneHomeBubbleSlider');
    const bubbleReadoutEl = document.getElementById('phoneHomeBubbleReadout');
    const bubbleModePills = Array.from(panel.querySelectorAll('[data-home-bubble-target]'));
    const bubbleTargets = {
      riseSpeed: { label: 'Bubble rise speed', min: '0', max: '2.6', step: '0.05', fallback: 0.45, fmt: (v) => `${Number(v).toFixed(2)}×` },
      count: { label: 'Bubble count', min: '8', max: '86', step: '1', fallback: 26, fmt: (v) => `${Math.round(Number(v))}` },
      scale: { label: 'Bubble size scale', min: '0.5', max: '1.85', step: '0.05', fallback: 1.0, fmt: (v) => `${Number(v).toFixed(2)}×` },
    };
    let activeBubbleTargetId = 'riseSpeed';
    const syncBubbleProxy = () => {
      if (!bubbleSliderEl) return;
      const meta = bubbleTargets[activeBubbleTargetId] || bubbleTargets.riseSpeed;
      const cfg = window.errlBubbleLab && typeof window.errlBubbleLab.getConfig === 'function'
        ? window.errlBubbleLab.getConfig()
        : null;
      const rawVal = cfg && cfg[activeBubbleTargetId] !== undefined ? Number(cfg[activeBubbleTargetId]) : meta.fallback;
      bubbleSliderEl.min = meta.min;
      bubbleSliderEl.max = meta.max;
      bubbleSliderEl.step = meta.step;
      bubbleSliderEl.setAttribute('aria-label', meta.label);
      bubbleSliderEl.value = String(rawVal);
      if (bubbleReadoutEl) bubbleReadoutEl.textContent = meta.fmt(rawVal);
      bubbleModePills.forEach((pill) => {
        const on = pill.getAttribute('data-home-bubble-target') === activeBubbleTargetId;
        pill.classList.toggle('is-active', on);
        pill.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };
    window.__errlSyncHomeControls = () => {
      syncHomeBubbleModes();
      syncBubbleProxy();
      syncHomeZenBtn();
    };
    if (bubbleSliderEl && bubbleModePills.length) {
      bubbleModePills.forEach((pill) => {
        pill.addEventListener('click', () => {
          const next = pill.getAttribute('data-home-bubble-target');
          if (!next || !bubbleTargets[next]) return;
          activeBubbleTargetId = next;
          syncBubbleProxy();
        });
      });
      ['input', 'change'].forEach((evt) => {
        bubbleSliderEl.addEventListener(evt, () => {
          const numVal = Number(bubbleSliderEl.value);
          const meta = bubbleTargets[activeBubbleTargetId];
          if (bubbleReadoutEl && meta) bubbleReadoutEl.textContent = meta.fmt(numVal);
          if (window.errlBubbleLab && typeof window.errlBubbleLab.setConfig === 'function') {
            window.errlBubbleLab.setConfig({ [activeBubbleTargetId]: numVal });
          }
          // Mirror legacy hidden IDs for reset/preset compatibility
          if (activeBubbleTargetId === 'riseSpeed') {
            const el = document.getElementById('rbSpeed');
            if (el) el.value = String(Math.min(2.2, Math.max(0, numVal)));
          } else if (activeBubbleTargetId === 'scale') {
            const el = document.getElementById('rbScale');
            if (el) el.value = String(Math.min(1.5, Math.max(0.6, numVal)));
          } else if (activeBubbleTargetId === 'count') {
            const el = document.getElementById('rbDensity');
            if (el) el.value = String(Math.min(1.8, Math.max(0, numVal / 26)).toFixed(2));
          }
        });
      });
      window.addEventListener('errl:bubble-lab-changed', syncBubbleProxy);
      setTimeout(syncBubbleProxy, 120);
    }

    panel.querySelectorAll('[data-home-proxy]').forEach((proxy) => {
      if (proxy === bubbleSliderEl) return;
      const targetId = proxy.getAttribute('data-home-proxy');
      const real = targetId ? document.getElementById(targetId) : null;
      if (!real) return;
      proxy.value = real.value;
      proxy.addEventListener('input', () => {
        real.value = proxy.value;
        real.dispatchEvent(new Event('input', { bubbles: true }));
      });
      proxy.addEventListener('change', () => {
        real.value = proxy.value;
        real.dispatchEvent(new Event('change', { bubbles: true }));
      });
      real.addEventListener('input', () => {
        if (proxy.value !== real.value) proxy.value = real.value;
      });
      real.addEventListener('change', () => {
        if (proxy.value !== real.value) proxy.value = real.value;
      });
    });
    // tab clicks
    if (tabsWrap){
      tabsWrap.addEventListener('click', (e)=>{
        const t = e.target.closest('.tab');
        if (!t) return;
        const key = t.getAttribute('data-tab');
        if (key) activateTab(key);
      });
      tabsWrap.addEventListener('keydown', (e)=>{
        // Only cycle through tabs that are currently unlocked and visible for this access tier
        const tabs = Array.from(tabsWrap.querySelectorAll('.tab:not([hidden])')).filter((btn) => btn.offsetParent !== null);
        if (!tabs.length) return;
        const current = e.target && e.target.closest ? e.target.closest('.tab') : null;
        const currentIdx = current ? tabs.indexOf(current) : -1;
        if (currentIdx < 0) return;
        let nextIdx = -1;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          nextIdx = (currentIdx + 1) % tabs.length;
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          nextIdx = (currentIdx - 1 + tabs.length) % tabs.length;
        } else if (e.key === 'Home') {
          nextIdx = 0;
        } else if (e.key === 'End') {
          nextIdx = tabs.length - 1;
        }
        if (nextIdx < 0) return;
        e.preventDefault();
        const nextTab = tabs[nextIdx];
        const key = nextTab && nextTab.getAttribute('data-tab');
        if (!key) return;
        activateTab(key);
        nextTab.focus();
      });
    }

    // Helper function to minimize the panel
    function minimizePanel() {
      expanded = false;
      panel.classList.remove('expanded');
      try { localStorage.setItem(EXPANDED_KEY, '0'); } catch(_) {}
      panel.classList.add('minimized');
      panel.setAttribute('aria-expanded', 'false');
      panel.setAttribute('role', 'button');
      panel.setAttribute('tabindex', '0');
      panel.setAttribute('title', 'Open Errl Phone');
      try { panel.style.removeProperty('--phone-user-scale'); } catch (_) {}
      clearMinimizedInlineStyles();
      lockPanelToBottomRight();
      if (toTop) {
        toTop.disabled = true;
        toTop.classList.remove('is-scrollable');
      }
      mobileSliderLock?.lockAll();
      try { localStorage.setItem('errl_phone_min', '1'); } catch(_) {}
      try { window.dispatchEvent(new CustomEvent('errl:score-hud-sync')); } catch (_) {}
    }

    // Helper function to restore the panel
    function restorePanel() {
      panel.classList.remove('minimized');
      panel.setAttribute('aria-expanded', 'true');
      panel.removeAttribute('role');
      panel.removeAttribute('tabindex');
      panel.removeAttribute('title');
      clearMinimizedInlineStyles();
      applyDefaultPhoneScaleIfNeeded();
      if (!expanded) lockPanelToBottomRight();
      // Show content again (CSS handles layout)
      const tabsEl = panel.querySelector('.panel-tabs');
      if (tabsEl) tabsEl.style.display = '';
      // Activate default tab to show content immediately (this will handle section visibility)
      // Use setTimeout to ensure CSS has updated after removing minimized class
      setTimeout(() => {
        const curTab = panel.getAttribute('data-active-tab') || 'home';
        activateTab(curTab);
        syncPhoneUserScale(false);
        recoverCorruptedPanelSize(false);
        if (!expanded) lockPanelToBottomRight();
        mobileSliderLock?.sync();
      }, 0);
      try { localStorage.setItem('errl_phone_min', '0'); } catch(_) {}
      try { window.dispatchEvent(new CustomEvent('errl:score-hud-sync')); } catch (_) {}
    }

    // minimize toggle - minimize to bottom right corner
    if (minBtn){
      minBtn.addEventListener('click', (e)=>{
        e.stopPropagation();
        if (panel.classList.contains('minimized')) {
          restorePanel();
        } else {
          minimizePanel();
        }
      });
    }

    // close button - toggle minimize/restore
    if (closeBtn){
      closeBtn.addEventListener('click', (e)=>{
        e.stopPropagation();
        e.preventDefault();
        if (panel.classList.contains('minimized')) {
          restorePanel();
        } else {
          minimizePanel();
        }
      });
    }

    // Expose jump helper so the bottom-left Comfort popover can link directly to HUD Accessibility.
    window.__errlOpenPhoneToHudA11y = () => {
      try {
        document.body.classList.remove('errl-phone-hidden');
        document.body.classList.add('errl-phone-unlocked');
      } catch (_) {}
      if (panel.classList.contains('minimized')) restorePanel();
      activateTab('hud');
      requestAnimationFrame(() => {
        const a11yAcc = document.getElementById('hudA11yAccordion');
        if (a11yAcc) a11yAcc.open = true;
        const a11yRow = document.getElementById('prefReduce')?.closest('.phone-accordion, .panel-section');
        if (a11yRow && typeof a11yRow.scrollIntoView === 'function') {
          a11yRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    };

    // expand button - toggle expanded/floating mode; when expanded, dragging it moves the phone freely
    let expandDragMoved = false;
    if (expandBtn){
      expandBtn.addEventListener('click', (e)=>{
        e.stopPropagation();
        e.preventDefault();
        if (expandDragMoved) {
          expandDragMoved = false;
          return;
        }
        if (panel.classList.contains('minimized')) restorePanel();
        expanded = !expanded;
        applyExpandedState();
      });
    }
    // restore from minimized when interacting with the bubble
    function openMinimizedPanel(e) {
      if (!panel.classList.contains('minimized')) return;
      if (!document.body.classList.contains('errl-phone-unlocked')) return;
      const hit = e.target && e.target.closest ? e.target.closest('#errlPanel') : null;
      if (!hit) return;
      e.preventDefault();
      e.stopPropagation();
      restorePanel();
    }
    panel.addEventListener('click', openMinimizedPanel);
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openMinimizedPanel(e);
      }
    });

    // Keep the main phone panel locked to the corner.
    expanded = false;
    applyExpandedState();
    if (!expanded) lockPanelToBottomRight();
    function selfHealPhoneIfTiny() {
      if (panel.classList.contains('minimized')) return;
      const r = panel.getBoundingClientRect();
      if (r.width >= 100 && r.height >= 100) return;
      try {
        const b = getBundle();
        if (b && b.ui) {
          b.ui.errlPhonePanelSize = '1';
          setBundle(b);
        }
        localStorage.removeItem('errl_phone_expanded_v1');
        localStorage.removeItem('errl_phone_expanded_pos_v1');
        localStorage.removeItem(PHONE_SIZE_KEY);
      } catch (_) {}
      if (sizeInput) {
        sizeInput.value = '1';
        sizeInput.dispatchEvent(new Event('input', { bubbles: true }));
      } else {
        panel.style.setProperty('--phone-user-scale', '1');
      }
      clearMinimizedInlineStyles();
      panel.classList.remove('expanded');
      expanded = false;
      try { localStorage.setItem(EXPANDED_KEY, '0'); } catch (_) {}
      applyExpandedState();
      lockPanelToBottomRight();
    }
    function syncCoarsePointerClass() {
      try {
        const coarse =
          (window.matchMedia('(max-width: 520px)').matches ||
            window.matchMedia('(pointer: coarse)').matches);
        panel.classList.toggle('errl-panel--coarse', !!coarse);
      } catch (_) {}
    }
    syncCoarsePointerClass();
    window.addEventListener('resize', () => {
      syncCoarsePointerClass();
      if (expanded) enforcePanelInViewport(10);
      else lockPanelToBottomRight();
    });
    requestAnimationFrame(() => {
      if (panel.classList.contains('minimized') || !expanded) lockPanelToBottomRight();
      selfHealPhoneIfTiny();
    });
    setTimeout(selfHealPhoneIfTiny, 500);

    // Drag handle: touching or clicking the top rainbow vibe bar moves the phone anywhere at any size (double-click to dock)
    let dragHandleEl = null;
    function onDown(e){
      if (panel.classList.contains('minimized')) return;
      if (e && e.button && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      dragging = true;
      dragHandleEl = e.currentTarget || vibeBar;
      dragPid = e.pointerId;
      expandDragMoved = false;
      const r = panel.getBoundingClientRect();
      dragSX = e.clientX;
      dragSY = e.clientY;
      startLeft = r.left;
      startTop = r.top;
      if (!expanded) {
        expanded = true;
        panel.classList.add('expanded');
      }
      undockFromCorner();
      try { dragHandleEl && dragHandleEl.setPointerCapture && dragHandleEl.setPointerCapture(e.pointerId); } catch(_) {}
      panel.classList.add('dragging');
    }
    function onMove(e){
      if (!dragging) return;
      if (e.pointerId !== dragPid) return;
      const dx = e.clientX - dragSX;
      const dy = e.clientY - dragSY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        expandDragMoved = true;
      }
      panel.style.left = Math.round(startLeft + dx) + 'px';
      panel.style.top = Math.round(startTop + dy) + 'px';
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
      enforcePanelInViewport(10);
    }
    function onUp(e){
      if (!dragging) return;
      if (e.pointerId !== dragPid) return;
      dragging = false;
      panel.classList.remove('dragging');
      try { dragHandleEl && dragHandleEl.releasePointerCapture && dragHandleEl.releasePointerCapture(e.pointerId); } catch(_) {}
      dragHandleEl = null;
      requestAnimationFrame(syncPhoneDockIndicator);
    }
    if (vibeBar){
      vibeBar.addEventListener('pointerdown', onDown);
      vibeBar.addEventListener('dblclick', (e) => {
        if (panel.classList.contains('minimized')) return;
        e.preventDefault();
        e.stopPropagation();
        expanded = false;
        panel.classList.remove('expanded');
        lockPanelToBottomRight();
        requestAnimationFrame(syncPhoneDockIndicator);
      });
      if (expandBtn) expandBtn.addEventListener('pointerdown', onDown);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    }

    // scroll-to-top button - use content wrapper for scrolling
    function isolatePanelScroll(el) {
      if (!el) return;
      const stop = (e) => {
        e.stopPropagation();
      };
      el.addEventListener('wheel', stop, { passive: false, capture: true });
      el.addEventListener('touchmove', stop, { passive: false, capture: true });
    }
    isolatePanelScroll(panel);
    isolatePanelScroll(contentWrapper);

    if (contentWrapper) {
      const syncScrollTopBtn = () => {
        if (!toTop) return;
        const canScrollUp = contentWrapper.scrollTop > 40;
        toTop.disabled = !canScrollUp;
        toTop.classList.toggle('is-scrollable', canScrollUp);
      };
      contentWrapper.addEventListener('scroll', syncScrollTopBtn);
      syncScrollTopBtn();
      if (toTop){
        toTop.addEventListener('click', (e)=>{
          e.stopPropagation();
          if (toTop.disabled) return;
          contentWrapper.scrollTo({ top: 0, behavior: 'smooth' });
        });
      }
    }
}
