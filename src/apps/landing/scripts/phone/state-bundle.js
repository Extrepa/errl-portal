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
import { serializeCompactBubbleLab } from '../landing/bubble-lab-config.js';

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
      if (bundle.bubbleLab && typeof bundle.bubbleLab === 'object') {
        compact.bl = serializeCompactBubbleLab(bundle.bubbleLab);
      }
      const host = (window.location && window.location.hostname ? window.location.hostname : '').toLowerCase();
      const domainAttr = host === 'errl.wtf' || host.endsWith('.errl.wtf') ? '; Domain=.errl.wtf' : '';
      const secureAttr = window.location && window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = FX_COOKIE_NAME + '=' + encodeURIComponent(JSON.stringify(compact)) + '; Path=/; Max-Age=31536000; SameSite=Lax' + domainAttr + secureAttr;
    }catch(_){}
  }


let memDefaultBundle = null;
let memSavedBaseline = null;
let memWorkingBundle = null;

function cloneBundleObj(obj) {
  if (!obj || typeof obj !== 'object') return null;
  try {
    return JSON.parse(JSON.stringify(obj));
  } catch (_) {
    return { ...obj };
  }
}

function canonicalizeForCompare(val) {
  if (Array.isArray(val)) return val.map(canonicalizeForCompare);
  if (val && typeof val === 'object') {
    const out = {};
    Object.keys(val).sort().forEach((k) => {
      if (val[k] !== undefined) out[k] = canonicalizeForCompare(val[k]);
    });
    return out;
  }
  return val;
}

function comparableBundleJson(bundle) {
  const c = cloneBundleObj(normalizeBundle(bundle)) || {};
  delete c.userCustomized;
  return JSON.stringify(canonicalizeForCompare(c));
}

function emitDraftDirty() {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent('errl:draft-dirty-changed', {
        detail: { dirty: isBundleDirty() },
      })
    );
  } catch (_) {}
}

export function hasStoredUserBundle(){
    const stored = readJson(SETTINGS_KEY);
    return Boolean(stored && typeof stored === 'object' && stored.userCustomized !== false);
  }

export function isBundleDirty(){
    if (!memWorkingBundle || !memSavedBaseline) return false;
    return comparableBundleJson(memWorkingBundle) !== comparableBundleJson(memSavedBaseline);
  }

export function setDefaultBundle(bundle){
    const normalized = normalizeBundle(cloneBundleObj(bundle));
    memDefaultBundle = normalized;
    if (!hasStoredUserBundle()) {
      const wasDirty = isBundleDirty();
      memSavedBaseline = cloneBundleObj(normalized);
      if (!memWorkingBundle || !wasDirty) {
        memWorkingBundle = cloneBundleObj(normalized);
      }
      syncCompactFxCookie(normalized);
    }
    emitDraftDirty();
    return normalized;
  }

export function getBundle(){
    if (memWorkingBundle) {
      return normalizeBundle(cloneBundleObj(memWorkingBundle));
    }
    const stored = readJson(SETTINGS_KEY);
    if (stored && typeof stored === 'object') {
      const norm = normalizeBundle(stored);
      memSavedBaseline = cloneBundleObj(norm);
      memWorkingBundle = cloneBundleObj(norm);
      return normalizeBundle(cloneBundleObj(norm));
    }
    if (memDefaultBundle) {
      const norm = normalizeBundle(cloneBundleObj(memDefaultBundle));
      memSavedBaseline = cloneBundleObj(norm);
      memWorkingBundle = cloneBundleObj(norm);
      return normalizeBundle(cloneBundleObj(norm));
    }
    const empty = normalizeBundle(null);
    memSavedBaseline = cloneBundleObj(empty);
    memWorkingBundle = cloneBundleObj(empty);
    return normalizeBundle(cloneBundleObj(empty));
  }

export function setBundle(bundle, { persist = false } = {}){
    const normalized = normalizeBundle(cloneBundleObj(bundle));
    memWorkingBundle = cloneBundleObj(normalized);
    let ok = true;
    if (persist) {
      normalized.userCustomized = true;
      memSavedBaseline = cloneBundleObj(normalized);
      memWorkingBundle = cloneBundleObj(normalized);
      ok = writeJson(SETTINGS_KEY, normalized);
      syncCompactFxCookie(normalized);
      try {
        const api = window.errlSceneControls;
        if (api && typeof api.reloadFromStorage === 'function') api.reloadFromStorage();
      } catch (_) {}
      if (typeof window !== 'undefined') {
        try {
          window.dispatchEvent(new CustomEvent('errl:settings-saved', { detail: { bundle: cloneBundleObj(normalized) } }));
        } catch (_) {}
      }
    }
    emitDraftDirty();
    return ok;
  }

export function commitBundleToStorage(bundle){
    return setBundle(bundle || getBundle(), { persist: true });
  }

export function markBundleClean(){
    if (!memWorkingBundle) {
      getBundle();
    }
    memSavedBaseline = cloneBundleObj(memWorkingBundle);
    emitDraftDirty();
  }

export function clearStoredUserBundle(){
    try { localStorage.removeItem(SETTINGS_KEY); } catch (_) {}
    const base = memDefaultBundle ? normalizeBundle(cloneBundleObj(memDefaultBundle)) : normalizeBundle(null);
    memSavedBaseline = cloneBundleObj(base);
    memWorkingBundle = cloneBundleObj(base);
    syncCompactFxCookie(base);
    emitDraftDirty();
    return base;
  }

if (typeof window !== 'undefined') {
  window.__errlGetCurrentBundle = getBundle;
  window.__errlIsBundleDirty = isBundleDirty;
  window.__errlCommitBundle = commitBundleToStorage;
  window.__errlMarkBundleClean = markBundleClean;
}
