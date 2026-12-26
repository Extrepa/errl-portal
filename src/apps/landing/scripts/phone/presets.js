/**
 * Hue layer applier helper, Paint/Pin tour banner, and GL mood buttons.
 * Legacy clean/epic/trippy & slot1..3 preset DOM removed in favor of Scene tab full-scene presets.
 */
import { getBundle } from './state-bundle.js';

const $ = (id) => document.getElementById(id);

export function initPhonePresets({
  settingsReady,
  updateBundle,
  isHistoryReady,
  markHistoryBaseline,
  on,
}) {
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
