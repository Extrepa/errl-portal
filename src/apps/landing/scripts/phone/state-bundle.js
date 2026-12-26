/**
 * Unified settings bundle, localStorage helpers, and cross-subdomain Forum FX cookie sync.
 * Extracted from portal-app.js. Preserves the Forum errl_fx_v1 cookie contract verbatim.
 */
import {
  PORTAL_LAYOUT_VERSION,
  PHONE_PANEL_SIZE_MIN,
  PHONE_PANEL_SIZE_MAX,
  STORAGE_KEYS,
  FX_COOKIE_NAME,
} from '../portal-constants.js';

export const SETTINGS_KEY = STORAGE_KEYS.SETTINGS;

export function normalizeBundle(bundle){
    const b = (bundle && typeof bundle === 'object') ? bundle : {};
    if (typeof b.version !== 'number') b.version = PORTAL_LAYOUT_VERSION;
    if (!b.ui || typeof b.ui !== 'object') b.ui = {};
    if (!b.hue || typeof b.hue !== 'object') b.hue = {};
    if (!b.hue.layers || typeof b.hue.layers !== 'object') b.hue.layers = {};
    if (!b.nav || typeof b.nav !== 'object') b.nav = {};
    if (!b.nav.goo || typeof b.nav.goo !== 'object') b.nav.goo = {};
    if (!b.scene || typeof b.scene !== 'object') {
      b.scene = {
        navRenderMode: 'dom',
        preset: 'atmospheric',
        sculpture: { scrollInfluence: 0.85 },
      };
    } else {
      b.scene.navRenderMode = 'dom';
      if (b.scene.preset === 'metaball') b.scene.preset = 'atmospheric';
      delete b.scene.metaball;
      if (!b.scene.sculpture || typeof b.scene.sculpture !== 'object') {
        b.scene.sculpture = { scrollInfluence: 0.85 };
      } else if (typeof b.scene.sculpture.scrollInfluence !== 'number') {
        b.scene.sculpture.scrollInfluence = 0.85;
      }
    }
    if (!b.customPresets || !Array.isArray(b.customPresets)) b.customPresets = [null, null, null];
    while (b.customPresets.length < 3) b.customPresets.push(null);
    if (b.customPresets.length > 3) b.customPresets = b.customPresets.slice(0, 3);
    if (b.ui.errlPhonePanelSize !== undefined && b.ui.errlPhonePanelSize !== '') {
      const n = parseFloat(String(b.ui.errlPhonePanelSize));
      if (!Number.isFinite(n)) {
        delete b.ui.errlPhonePanelSize;
      } else {
        const c = Math.min(PHONE_PANEL_SIZE_MAX, Math.max(PHONE_PANEL_SIZE_MIN, n));
        b.ui.errlPhonePanelSize = String(c);
      }
    }
    if (b.bubbleLab && typeof b.bubbleLab !== 'object') {
      delete b.bubbleLab;
    }
    if (b.nav && b.nav.lab && typeof b.nav.lab !== 'object') {
      delete b.nav.lab;
    }
    return b;
  }


export function readJson(key){
    try{
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw);
    }catch(_){
      return null;
    }
  }

export function writeJson(key, value){
    try{
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    }catch(_){
      return false;
    }
  }


export function syncCompactFxCookie(bundle){
    try{
      if (typeof document === 'undefined' || !bundle || typeof bundle !== 'object') return;
      const bgHue = bundle.hue && bundle.hue.layers ? bundle.hue.layers.background : null;
      const rbHue = bundle.hue && bundle.hue.layers ? bundle.hue.layers.riseBubbles : null;
      const rb = bundle.rb || {};
      const ui = bundle.ui || {};
      const hueDeg = bgHue && Number.isFinite(Number(bgHue.hue)) ? Math.round(((Number(bgHue.hue) % 360) + 360) % 360) : 0;
      const sat = bgHue && Number.isFinite(Number(bgHue.saturation)) ? Number(bgHue.saturation) : 1;
      const intensity = bgHue && Number.isFinite(Number(bgHue.intensity)) ? Number(bgHue.intensity) : 1;
      const compact = {
        h: hueDeg,
        s: Math.round(Math.max(0, Math.min(2.6, sat)) * 100),
        b: Math.round(100 + (0.05 + 0.25 * intensity) * 10),
        he: bgHue && bgHue.enabled ? 1 : 0,
        vg: ui.bgVignette === '0' || ui.bgVignette === false ? 0 : 1,
        st: ui.bgStars === '0' || ui.bgStars === false ? 0 : 1,
        rb: bundle.flags && bundle.flags.risingBubbles === false ? 0 : 1,
        rbm: typeof rb.interactionMode === 'string' ? rb.interactionMode : 'ambient',
        rbs: Number.isFinite(Number(rb.speed)) ? Number(rb.speed) : 1,
        rbd: Number.isFinite(Number(rb.density)) ? Number(rb.density) : 1,
        rba: Number.isFinite(Number(rb.alpha)) ? Number(rb.alpha) : 0.95,
        rbw: Number.isFinite(Number(rb.wobble)) ? Number(rb.wobble) : 1,
        rbat: rb.attract === false ? 0 : 1,
        rbrip: rb.ripples === false ? 0 : 1,
        rbh: rbHue && rbHue.enabled && Number.isFinite(Number(rbHue.hue)) ? Math.round(((Number(rbHue.hue) % 360) + 360) % 360) : null,
        pr: (bundle.scene && typeof bundle.scene.preset === 'string') ? bundle.scene.preset : 'atmospheric',
      };
      const host = (window.location && window.location.hostname ? window.location.hostname : '').toLowerCase();
      const domainAttr = host === 'errl.wtf' || host.endsWith('.errl.wtf') ? '; Domain=.errl.wtf' : '';
      const secureAttr = window.location && window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = FX_COOKIE_NAME + '=' + encodeURIComponent(JSON.stringify(compact)) + '; Path=/; Max-Age=31536000; SameSite=Lax' + domainAttr + secureAttr;
    }catch(_){}
  }


let memDefaultBundle = null;

function cloneBundleObj(obj) {
  if (!obj || typeof obj !== 'object') return null;
  try {
    return JSON.parse(JSON.stringify(obj));
  } catch (_) {
    return { ...obj };
  }
}

export function hasStoredUserBundle(){
    return Boolean(readJson(SETTINGS_KEY));
  }

export function setDefaultBundle(bundle){
    const normalized = normalizeBundle(cloneBundleObj(bundle));
    memDefaultBundle = normalized;
    if (!hasStoredUserBundle()) {
      syncCompactFxCookie(normalized);
    }
    return normalized;
  }

export function getBundle(){
    const stored = readJson(SETTINGS_KEY);
    if (stored && typeof stored === 'object') {
      return normalizeBundle(stored);
    }
    if (memDefaultBundle) {
      return normalizeBundle(cloneBundleObj(memDefaultBundle));
    }
    return normalizeBundle(null);
  }

export function setBundle(bundle){
    const normalized = normalizeBundle(bundle);
    memDefaultBundle = cloneBundleObj(normalized);
    if (typeof window !== 'undefined' && window.__errlHistorySkip && !hasStoredUserBundle()) {
      syncCompactFxCookie(normalized);
      return true;
    }
    const ok = writeJson(SETTINGS_KEY, normalized);
    syncCompactFxCookie(normalized);
    try {
      const api = window.errlSceneControls;
      if (api && typeof api.reloadFromStorage === 'function') api.reloadFromStorage();
    } catch (_) {}
    return ok;
  }
