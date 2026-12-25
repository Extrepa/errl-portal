/**
 * Phone quick style presets, custom preset slots, pin tour banner, and GL mood buttons.
 * Extracted from portal-app.js — see docs/PORTAL_MAP.md.
 */
import { getBundle } from './state-bundle.js';

const $ = (id) => document.getElementById(id);

export function initPhonePresets({
  applyUiSnapshot,
  deepMerge,
  settingsReady,
  snapshotUiControls,
  updateBundle,
  isHistoryReady,
  markHistoryBaseline,
  on,
}) {
  // Quick style presets (clean/epic/trippy)
  (function presets(){
    const PRESET_KEY = 'errl_portal_last_preset_v1';
    const statusEl = $("presetStatus");
    const cleanBtn = $("presetClean");
    const epicBtn = $("presetEpic");
    const trippyBtn = $("presetTrippy");
    const btnMap = { clean: cleanBtn, epic: epicBtn, trippy: trippyBtn };

    function setControlValue(id, value){
      const el = document.getElementById(id);
      if (!el) return;
      if (el.type === 'checkbox') {
        el.checked = !!value;
        el.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        el.value = String(value);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    function markActive(name){
      Object.keys(btnMap).forEach((k)=>{
        const btn = btnMap[k];
        if (!btn) return;
        btn.classList.toggle('active', k === name);
      });
    }
    function setStatus(text){
      if (statusEl) statusEl.textContent = text;
    }
    function applyPreset(name){
      if (!window.confirm('Apply scene preset? This changes multiple systems (Rising Bubbles, Nav, Hue). Use Undo in the panel footer to revert.')) return;
      if (name === 'clean') {
        setControlValue('rbWobble', '0.40');
        setControlValue('rbFreq', '0.55');
        setControlValue('rbAlpha', '0.65');
        setControlValue('navFlow', '0.45');
        setControlValue('navWiggle', '0.30');
        setControlValue('hueEnabled', false);
      } else if (name === 'epic') {
        setControlValue('rbWobble', '1.10');
        setControlValue('rbFreq', '1.05');
        setControlValue('rbAlpha', '0.90');
        setControlValue('navFlow', '1.35');
        setControlValue('navWiggle', '0.72');
        setControlValue('hueEnabled', true);
        setControlValue('hueTarget', 'nav');
        setControlValue('hueInt', '0.75');
      } else if (name === 'trippy') {
        setControlValue('rbWobble', '1.55');
        setControlValue('rbFreq', '1.40');
        setControlValue('rbAlpha', '0.94');
        setControlValue('navFlow', '1.70');
        setControlValue('navWiggle', '0.88');
        setControlValue('hueEnabled', true);
        setControlValue('hueTarget', 'riseBubbles');
        setControlValue('hueInt', '1.00');
        setControlValue('hueSat', '1.60');
      }
      markActive(name);
      setStatus(`Preset applied: ${name[0].toUpperCase()}${name.slice(1)}`);
      try { localStorage.setItem(PRESET_KEY, name); } catch(_) {}
    }

    on(cleanBtn, 'click', ()=> applyPreset('clean'));
    on(epicBtn, 'click', ()=> applyPreset('epic'));
    on(trippyBtn, 'click', ()=> applyPreset('trippy'));
    const last = (() => { try { return localStorage.getItem(PRESET_KEY) || ''; } catch(_) { return ''; } })();
    if (last && btnMap[last]) {
      markActive(last);
      setStatus(`Last preset: ${last[0].toUpperCase()}${last.slice(1)} (tap to re-apply).`);
    }
  })();

  (function customPresetSlots(){
    function captureSnapshot(){
      const H = window.ErrlHueController;
      const hueLayers = (H && H.layers)
        ? JSON.parse(JSON.stringify(H.layers))
        : JSON.parse(JSON.stringify((getBundle().hue && getBundle().hue.layers) || {}));
      const nav = getBundle().nav || {};
      return {
        ui: snapshotUiControls(),
        rb: { ...(getBundle().rb || {}) },
        hue: { layers: hueLayers },
        nav: {
          skinMode: nav.skinMode,
          skin: nav.skin ? { ...nav.skin } : { kind: 'proc', url: null, preset: 'proc' },
          bubbleSkins: JSON.parse(JSON.stringify(nav.bubbleSkins || {})),
          goo: JSON.parse(JSON.stringify(nav.goo || {}))
        }
      };
    }
    function applyHueLayers(layers){
      const H = window.ErrlHueController;
      if (!H || !layers || typeof layers !== 'object') return;
      Object.keys(H.layers).forEach((k)=>{
        const L = layers[k];
        if (!L || typeof L !== 'object') return;
        if (typeof H.setEnabled === 'function') H.setEnabled(!!L.enabled, k);
        if (typeof H.setHue === 'function') H.setHue(+L.hue, k);
        if (typeof H.setSaturation === 'function') H.setSaturation(+L.saturation, k);
        if (typeof H.setIntensity === 'function') H.setIntensity(+L.intensity, k);
      });
      if (typeof H.applyAllCSS === 'function') H.applyAllCSS();
      if (typeof H.persist === 'function') H.persist();
    }
    try { window.__errlApplyHueLayers = applyHueLayers; } catch (_) {}
    function applySnapshot(snap){
      if (!snap) return;
      updateBundle((b)=>{
        if (snap.rb) b.rb = { ...snap.rb };
        if (snap.hue && snap.hue.layers) {
          b.hue = b.hue || {};
          b.hue.layers = JSON.parse(JSON.stringify(snap.hue.layers));
        }
        if (snap.nav) b.nav = deepMerge(b.nav || { goo: {} }, snap.nav);
      });
      if (snap.ui) applyUiSnapshot(snap.ui);
      if (window.__errlApplyRbBundle && snap.rb) window.__errlApplyRbBundle(snap.rb);
      applyHueLayers(snap.hue && snap.hue.layers);
      if (window.__errlRefreshNavSkins) window.__errlRefreshNavSkins();
    }
    function wireSlot(zero){
      const idx = zero + 1;
      const nameEl = document.getElementById(`customPresetSlot${idx}Name`);
      const saveEl = document.getElementById(`customPresetSlot${idx}Save`);
      const applyEl = document.getElementById(`customPresetSlot${idx}Apply`);
      const clearEl = document.getElementById(`customPresetSlot${idx}Clear`);
      if (!saveEl || !applyEl || !clearEl) return;
      on(saveEl, 'click', ()=>{
        const snap = captureSnapshot();
        const label = (nameEl && nameEl.value && String(nameEl.value).trim()) || `Slot ${idx}`;
        updateBundle((b)=>{
          b.customPresets = b.customPresets || [null, null, null];
          b.customPresets[zero] = { name: label, snap };
        });
        if (nameEl) nameEl.value = label;
        const st = document.getElementById('presetStatus');
        if (st) st.textContent = `Saved custom preset: ${label}`;
      });
      on(applyEl, 'click', ()=>{
        if (!window.confirm('Apply custom preset from this slot? This overwrites many panel and effect settings. Use Undo to revert.')) return;
        const b = getBundle();
        const slot = b.customPresets && b.customPresets[zero];
        if (!slot || !slot.snap) {
          const st = document.getElementById('presetStatus');
          if (st) st.textContent = `Slot ${idx} is empty.`;
          return;
        }
        applySnapshot(slot.snap);
        const st = document.getElementById('presetStatus');
        if (st) st.textContent = `Applied custom preset: ${slot.name || ('Slot ' + idx)}`;
      });
      on(clearEl, 'click', ()=>{
        updateBundle((b)=>{
          b.customPresets = b.customPresets || [null, null, null];
          b.customPresets[zero] = null;
        });
        if (nameEl) nameEl.value = '';
        const st = document.getElementById('presetStatus');
        if (st) st.textContent = `Cleared slot ${idx}.`;
      });
    }
    function hydrateNames(){
      const b = getBundle();
      if (!b.customPresets) return;
      for (let i = 0; i < 3; i++) {
        const slot = b.customPresets[i];
        const nameEl = document.getElementById(`customPresetSlot${i + 1}Name`);
        if (nameEl && slot && slot.name) nameEl.value = slot.name;
      }
    }
    wireSlot(0); wireSlot(1); wireSlot(2);
    hydrateNames();
  })();

  (function pinTourBanner(){
    const banner = document.getElementById('pinTourBanner');
    const dismiss = document.getElementById('pinTourDismiss');
    const showBtn = document.getElementById('pinTourShow');
    if (!banner) return;
    banner.hidden = true;
    on(dismiss, 'click', ()=>{ banner.hidden = true; });
    on(showBtn, 'click', ()=>{ banner.hidden = !banner.hidden; });
  })();

  (function glMoodButtons(){
    const buttons = Array.from(document.querySelectorAll('[data-gl-mood]'));
    function setActiveVisual(name){
      buttons.forEach((btn)=>{
        const on = (btn.getAttribute('data-gl-mood') || 'off') === name;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    function applyMood(name, { persist = true, activateGL = true } = {}){
      const mood = ['off', 'calm', 'neon', 'alert'].includes(name) ? name : 'off';
      setActiveVisual(mood);
      if (activateGL && mood !== 'off' && window.enableErrlGL) {
        window.enableErrlGL();
      }
      const tryGL = (attempt)=>{
        if (typeof window.errlGLSetMood === 'function') {
          window.errlGLSetMood(mood);
          return;
        }
        if (attempt > 30) return;
        setTimeout(()=> tryGL(attempt + 1), 120);
      };
      if (mood !== 'off' || window.errlGLLoaded) tryGL(0);
      if (persist) {
        updateBundle((b)=>{
          b.ui = b.ui || {};
          b.ui.glMood = mood;
        });
      }
    }
    buttons.forEach((btn)=>{
      on(btn, 'click', ()=>{
        if (!isHistoryReady()) markHistoryBaseline();
        const name = btn.getAttribute('data-gl-mood') || 'off';
        applyMood(name, { persist: true, activateGL: true });
      });
    });
    function syncFromBundle(){
      const saved = (getBundle().ui && getBundle().ui.glMood) || 'off';
      applyMood(String(saved), { persist: false, activateGL: saved !== 'off' });
    }
    window.__errlSyncGlMoodFromBundle = syncFromBundle;
    settingsReady.then(() => syncFromBundle()).catch(() => setActiveVisual('off'));
  })();

}
