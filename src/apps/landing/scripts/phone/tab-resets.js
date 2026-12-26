/**
 * Per-tab Reset buttons, custom base underlay, and preset unlock gates.
 * Extracted from portal-app.js — see docs/PORTAL_MAP.md.
 */
import { PORTAL_LAYOUT_VERSION, STORAGE_KEYS } from '../portal-constants.js';

const SETTINGS_KEY = STORAGE_KEYS.SETTINGS;
const $ = (id) => document.getElementById(id);

export function initTabResets({ settingsReady, applyUiSnapshot, getBundle, setBundle, updateBundle, on, clamp, loadRepoDefaults }) {
    /* Score HUD / reducer removed — ambient RB default (see cinematic redesign) */
    function applyCustomBaseFromBundle() {
      const u = (getBundle().ui) || {};
      const url = u.customBaseDataUrl;
      const el = document.getElementById('errlCustomBaseBg');
      if (!el) return;
      if (url && String(url).length < 3e6) {
        el.style.backgroundImage = 'url(' + JSON.stringify(String(url)) + ')';
        el.style.backgroundSize = 'cover';
        el.style.backgroundPosition = 'center';
        el.hidden = false;
      } else {
        el.style.backgroundImage = '';
        el.hidden = true;
      }
    }
    window.__errlApplyCustomBase = applyCustomBaseFromBundle;
    function syncPresetGates() {
      const a = document.getElementById('hudUnlockPresetScenes');
      const b = document.getElementById('hudUnlockMyPresets');
      const b1 = document.getElementById('hudPresetScenesBody');
      const h1 = document.getElementById('hudPresetScenesHead');
      const b2 = document.getElementById('hudMyPresetsBody');
      const h2 = document.getElementById('hudMyPresetsHead');
      const on1 = a && a.checked;
      const on2 = b && b.checked;
      if (b1) b1.style.display = on1 ? 'block' : 'none';
      if (h1) h1.style.display = on1 ? 'block' : 'none';
      if (b2) b2.style.display = on2 ? 'block' : 'none';
      if (h2) h2.style.display = on2 ? 'block' : 'none';
    }
    const RESET_TAB_LABELS = {
      home: 'Home', errl: 'Errl', rb: 'Bubbles', scene: 'Scene', paint: 'Paint', pin: 'Paint',
      hud: 'Prefs', bg: 'BG & FX', hue: 'Color', nav: 'Nav Bubbles', glb: 'GL Particles', dev: 'Dev',
    };
    async function applyRepoTabReset(tab) {
      const t = String(tab).toLowerCase();
      if (t === 'home') {
        if (typeof window.__errlResetAllToAtmospheric === 'function') {
          window.__errlResetAllToAtmospheric();
        }
        return;
      }
      const repo = typeof loadRepoDefaults === 'function' ? await loadRepoDefaults() : null;
      if (!repo) { try { alert('Defaults not available.'); } catch (_) {} return; }
      const confirmLabel = RESET_TAB_LABELS[tab] || String(tab).toUpperCase();
      if (!window.confirm('Reset ' + confirmLabel + ' controls to Atmospheric default in this browser?')) return;
      const withDormantSkip = (fn) => {
        const prevSkip = window.__errlHistorySkip;
        window.__errlHistorySkip = true;
        try { fn(); } finally {
          if (prevSkip) window.__errlHistorySkip = prevSkip;
          else delete window.__errlHistorySkip;
        }
      };

      if (t === 'rb' && repo.rb) {
        try { window.__errlStopRBAnimation && window.__errlStopRBAnimation(); } catch (_) {}
        try { window.__errlPauseAllSliderAnims && window.__errlPauseAllSliderAnims(); } catch (_) {}
        try { window.errlBubbleLab && window.errlBubbleLab.resetToDefault(); } catch (_) {}
        const rbr = { ...repo.rb, interactionMode: repo.rb.interactionMode || 'ambient' };
        updateBundle((B) => { B.rb = rbr; });
        const ids = ['rbSpeed', 'rbDensity', 'rbScale', 'rbAlpha', 'rbWobble', 'rbFreq', 'rbMin', 'rbMax', 'rbSizeHz', 'rbJumboPct', 'rbJumboScale', 'rbAttract', 'rbAttractIntensity', 'rbRipples', 'rbRippleIntensity', 'rbInteractionMode', 'rbAdvAnimSpeed'];
        const u = {};
        ids.forEach((id) => { if (repo.ui && repo.ui[id] !== undefined) u[id] = repo.ui[id]; });
        u.rbInteractionMode = (repo.ui && repo.ui.rbInteractionMode) || rbr.interactionMode || 'ambient';
        applyUiSnapshot(u);
        if (window.__errlApplyRbBundle) window.__errlApplyRbBundle(getBundle().rb);
        return;
      }
      if (t === 'glb' && repo.gl && repo.gl.bubbles) {
        updateBundle((B) => {
          B.gl = B.gl || {};
          B.gl.bubbles = { ...repo.gl.bubbles };
        });
        withDormantSkip(() => {
          applyUiSnapshot({ bgSpeed: repo.ui.bgSpeed, bgDensity: repo.ui.bgDensity, glAlpha: repo.ui.glAlpha });
        });
        if (window.errlGLLoaded && window.errlGLSetBubbles) {
          window.errlGLSetBubbles({ ...repo.gl.bubbles, alpha: 0 });
        }
        return;
      }
      if (t === 'bg') {
        withDormantSkip(() => {
          applyUiSnapshot({
            glOverlayAlpha: repo.ui.glOverlayAlpha,
            glOverlayDX: repo.ui.glOverlayDX,
            glOverlayDY: repo.ui.glOverlayDY,
            bgSpeed: repo.ui.bgSpeed,
            bgDensity: repo.ui.bgDensity,
            glAlpha: repo.ui.glAlpha,
          });
        });
        applyUiSnapshot({
          shimmerToggle: repo.ui.shimmerToggle,
          vignetteToggle: repo.ui.vignetteToggle,
        });
        if (window.errlGLLoaded && window.errlGLSetOverlay) {
          window.errlGLSetOverlay({ alpha: 0, dx: Number(repo.ui.glOverlayDX || 24), dy: Number(repo.ui.glOverlayDY || 18) });
        }
        if (repo.gl && repo.gl.bubbles) {
          updateBundle((B) => {
            B.gl = B.gl || {};
            B.gl.bubbles = { ...repo.gl.bubbles };
          });
          if (window.errlGLLoaded && window.errlGLSetBubbles) {
            window.errlGLSetBubbles({ ...repo.gl.bubbles, alpha: 0 });
          }
        }
        if (repo.hue) {
          try {
            if (window.ErrlHueController) {
              window.ErrlHueController.pauseTimeline && window.ErrlHueController.pauseTimeline();
              window.ErrlHueController.stopAnimation && window.ErrlHueController.stopAnimation();
            }
          } catch (_) {}
          updateBundle((B) => { B.hue = JSON.parse(JSON.stringify(repo.hue)); });
          if (window.__errlApplyHueLayers && repo.hue.layers) window.__errlApplyHueLayers(repo.hue.layers);
          withDormantSkip(() => {
            applyUiSnapshot({
              hueTarget: (repo.ui && repo.ui.hueTarget) || 'nav',
              hueEnabled: false,
              hueShift: (repo.ui && repo.ui.hueShift) || '0',
              hueSat: (repo.ui && repo.ui.hueSat) || '1',
              hueInt: (repo.ui && repo.ui.hueInt) || '1',
              hueTimeline: '0',
            });
          });
        }
        updateBundle((B) => { B.ui = B.ui || {}; delete B.ui.customBaseDataUrl; });
        applyCustomBaseFromBundle();
        return;
      }
      if (t === 'errl' && repo.goo) {
        try { window.__errlStopGooAuto && window.__errlStopGooAuto(); } catch (_) {}
        try { window.__errlStopNavGradient && window.__errlStopNavGradient(); } catch (_) {}
        updateBundle((B) => { B.goo = JSON.parse(JSON.stringify(repo.goo)); });
        applyUiSnapshot({
          errlSize: repo.ui.errlSize,
          errlOutlineThickness: repo.ui.errlOutlineThickness,
          classicGooEnabled: repo.ui.classicGooEnabled,
          classicGooStrength: repo.ui.classicGooStrength,
          classicGooWobble: repo.ui.classicGooWobble,
          classicGooSpeed: repo.ui.classicGooSpeed,
          classicGooStrengthAuto: repo.ui.classicGooStrengthAuto,
          classicGooWobbleAuto: repo.ui.classicGooWobbleAuto,
          classicGooSpeedAuto: repo.ui.classicGooSpeedAuto,
          classicGooAutoSpeed: repo.ui.classicGooAutoSpeed,
          classicGooMouseReact: repo.ui.classicGooMouseReact,
        });
        withDormantSkip(() => {
          applyUiSnapshot({
            navWiggle: repo.ui.navWiggle,
            navFlow: repo.ui.navFlow,
            navGrip: repo.ui.navGrip,
            navDrip: repo.ui.navDrip,
            navVisc: repo.ui.navVisc
          });
        });
        if (window.errlGLLoaded && window.errlGLSetGoo) {
          window.errlGLSetGoo({ speed: 0, visible: false });
        }
        return;
      }
      if (t === 'nav' && repo.ui) {
        try { localStorage.removeItem('errl_nav_skin_pref_v1'); } catch (_) {}
        try { window.errlNavLab && window.errlNavLab.resetToDefault(); } catch (_) {}
        updateBundle((B) => {
          B.nav = { goo: {}, skin: { kind: 'proc' }, skinMode: 'all', bubbleSkins: {} };
        });
        applyUiSnapshot({
          navOrbitSpeed: repo.ui.navOrbitSpeed,
          navRadius: repo.ui.navRadius,
          navOrbSize: repo.ui.navOrbSize,
          glOrbsToggle: repo.ui.glOrbsToggle
        });
        if (window.errlGLLoaded && window.errlGLShowOrbs) {
          window.errlGLShowOrbs(false);
        }
        if (window.__errlRefreshNavSkins) window.__errlRefreshNavSkins();
        return;
      }
      if (t === 'scene' && repo.scene) {
        try { localStorage.removeItem('errl_scene_last_preset_v1'); } catch (_) {}
        updateBundle((B) => { B.scene = JSON.parse(JSON.stringify(repo.scene)); });
        if (window.errlSceneControls && typeof window.errlSceneControls.reloadFromStorage === 'function') {
          window.errlSceneControls.reloadFromStorage();
        }
        applyUiSnapshot({
          rbInteractionMode: (repo.ui && repo.ui.rbInteractionMode) || 'ambient',
          rbWobble: repo.ui.rbWobble,
          rbFreq: repo.ui.rbFreq,
          rbAlpha: repo.ui.rbAlpha,
          navOrbitSpeed: repo.ui.navOrbitSpeed,
          navRadius: repo.ui.navRadius,
          hueEnabled: repo.ui.hueEnabled,
          shimmerToggle: repo.ui.shimmerToggle,
          vignetteToggle: repo.ui.vignetteToggle,
        });
        try { window.dispatchEvent(new CustomEvent('errl:scene-preset-reset')); } catch (_) {}
        return;
      }
      if (t === 'paint' || t === 'pin') {
        const resetBtn = document.querySelector('[data-colorizer-action="reset"]');
        if (resetBtn) resetBtn.click();
        return;
      }
      if (t === 'hue' && repo.hue) {
        try {
          if (window.ErrlHueController) {
            window.ErrlHueController.pauseTimeline && window.ErrlHueController.pauseTimeline();
            window.ErrlHueController.stopAnimation && window.ErrlHueController.stopAnimation();
          }
        } catch (_) {}
        updateBundle((B) => { B.hue = JSON.parse(JSON.stringify(repo.hue)); });
        if (window.__errlApplyHueLayers && repo.hue.layers) window.__errlApplyHueLayers(repo.hue.layers);
        withDormantSkip(() => {
          applyUiSnapshot({
            hueTarget: (repo.ui && repo.ui.hueTarget) || 'nav',
            hueEnabled: false,
            hueShift: (repo.ui && repo.ui.hueShift) || '0',
            hueSat: (repo.ui && repo.ui.hueSat) || '1',
            hueInt: (repo.ui && repo.ui.hueInt) || '1',
            hueTimeline: '0'
          });
        });
        return;
      }
      if (t === 'hud' && repo.ui) {
        try {
          localStorage.removeItem('errl_phone_size_v1');
          localStorage.removeItem('errl_phone_mobile_large_v1');
          localStorage.removeItem('errl_portal_last_preset_v1');
        } catch (_) {}
        updateBundle((B) => {
          B.ui = B.ui || {};
          B.ui.glMood = 'off';
          B.ui.zenModeToggle = false;
          delete B.ui.errlPhonePanelSize;
          B.ui.errlPhoneMobileLarge = false;
        });
        applyUiSnapshot({
          zenModeToggle: false,
          errlPhoneMobileLarge: false,
          audioEnabled: repo.ui.audioEnabled, audioMaster: repo.ui.audioMaster, audioBass: repo.ui.audioBass,
          prefReduce: repo.ui.prefReduce, prefContrast: repo.ui.prefContrast, prefInvert: repo.ui.prefInvert
        });
        const ps = document.getElementById('presetStatus');
        if (ps) ps.textContent = 'No preset applied yet.';
        if (window.__errlSyncGlMoodFromBundle) window.__errlSyncGlMoodFromBundle();
        if (window.__errlSyncZenFromBundle) window.__errlSyncZenFromBundle();
        return;
      }
      if (t === 'dev' && repo.ui) {
        applyUiSnapshot({ portalShowDesignNav: !!repo.ui.portalShowDesignNav });
        return;
      }
    }
    window.__errlResetTab = (tab) => applyRepoTabReset(tab);
    let repoTabResetInFlight = false;
    function bindRepoTabResetButtons() {
      const buttons = Array.from(document.querySelectorAll('[data-tab-reset]'));
      buttons.forEach((btn) => {
        btn.addEventListener('click', async () => {
          const tab = btn.getAttribute('data-tab-reset');
          if (!tab || repoTabResetInFlight) return;
          repoTabResetInFlight = true;
          btn.disabled = true;
          try {
            await applyRepoTabReset(tab);
            if (typeof window.__errlSyncHomeControls === 'function') window.__errlSyncHomeControls();
          } finally {
            btn.disabled = false;
            repoTabResetInFlight = false;
          }
        });
      });
      const sharedResetBtn = document.getElementById('phoneTabResetBtn');
      if (sharedResetBtn) {
        sharedResetBtn.addEventListener('click', async () => {
          if (repoTabResetInFlight) return;
          const panel = document.getElementById('errlPanel');
          const tab = (panel && panel.getAttribute('data-active-tab')) || 'home';
          repoTabResetInFlight = true;
          sharedResetBtn.disabled = true;
          try {
            await applyRepoTabReset(tab);
            if (typeof window.__errlSyncHomeControls === 'function') window.__errlSyncHomeControls();
          } finally {
            sharedResetBtn.disabled = false;
            repoTabResetInFlight = false;
          }
        });
      }
    }
    bindRepoTabResetButtons();
    const up = document.getElementById('errlCustomBaseUpload');
    if (up) {
      on(up, 'change', (e) => {
        const f = e.target && e.target.files && e.target.files[0];
        if (!f) return;
        if (f.size > 2.5e6) { try { alert('Image too large; try a smaller file.'); } catch (_) {} return; }
        const rdr = new FileReader();
        rdr.onload = () => {
          const u = rdr.result;
          updateBundle((B) => { B.ui = B.ui || {}; B.ui.customBaseDataUrl = u; });
          applyCustomBaseFromBundle();
        };
        rdr.readAsDataURL(f);
      });
    }
    const clr = document.getElementById('errlCustomBaseClear');
    if (clr) {
      on(clr, 'click', () => {
        const up2 = document.getElementById('errlCustomBaseUpload');
        if (up2) up2.value = '';
        updateBundle((B) => { if (B.ui) delete B.ui.customBaseDataUrl; });
        applyCustomBaseFromBundle();
      });
    }
    const g1 = document.getElementById('hudUnlockPresetScenes');
    const g2 = document.getElementById('hudUnlockMyPresets');
    if (g1) on(g1, 'change', () => { updateBundle((B) => { B.ui = B.ui || {}; B.ui.hudUnlockPresetScenes = !!g1.checked; }); syncPresetGates(); });
    if (g2) on(g2, 'change', () => { updateBundle((B) => { B.ui = B.ui || {}; B.ui.hudUnlockMyPresets = !!g2.checked; }); syncPresetGates(); });
    settingsReady.then(() => {
      applyCustomBaseFromBundle();
      const bu = (getBundle().ui) || {};
      if (g1) g1.checked = !!bu.hudUnlockPresetScenes;
      if (g2) g2.checked = !!bu.hudUnlockMyPresets;
      syncPresetGates();
      const m = document.getElementById('rbInteractionMode');
      const d = document.getElementById('rbDensity');
      if (m && d && m.value === 'collect') d.setAttribute('max', '2.5');
    });

}
