/**
 * Nav bubble skins: procedural SVG orbs, globbed user overrides, uploads, and skin pack strip.
 * Extracted from portal-app.js — see docs/PORTAL_MAP.md.
 */
import { getBundle, readJson, writeJson } from '../phone/state-bundle.js';

const $ = (id) => document.getElementById(id);

export function initNavSkins({ on, updateBundle, syncDesignNavFromStorage, writeShowDesignNav }) {
  // Rotate Skins - procedural iridescent SVG orb skins (plus globbed user overrides)
  const userSkinGlob = import.meta.glob('../../../../shared/assets/shared/orb-skins/**/*.{png,jpg,jpeg,webp,avif,gif,svg}', {
    eager: true,
    import: 'default',
    query: '?url'
  });
  const userSkins = Object.values(userSkinGlob);
  function makeOrbSkinSvgDataUrl(c1, c2, c3, ringColor){
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><defs><radialGradient id="g" cx="35%" cy="30%" r="72%"><stop offset="0%" stop-color="#ffffff" stop-opacity="0.92"/><stop offset="22%" stop-color="${c1}" stop-opacity="0.88"/><stop offset="62%" stop-color="${c2}" stop-opacity="0.72"/><stop offset="100%" stop-color="${c3}" stop-opacity="0.94"/></radialGradient></defs><circle cx="128" cy="128" r="122" fill="url(#g)" stroke="${ringColor}" stroke-width="8"/><ellipse cx="86" cy="76" rx="34" ry="20" transform="rotate(-24 86 76)" fill="#ffffff" fill-opacity="0.48"/><circle cx="176" cy="176" r="18" fill="${c1}" fill-opacity="0.38"/></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }
  const BUILTIN_SKIN_URLS = {
    orb: makeOrbSkinSvgDataUrl('#34e1ff', '#7c4dff', '#0b1024', '#ff34f5'),
    sheetRainbow: makeOrbSkinSvgDataUrl('#00f5ff', '#ff2ef5', '#fbbf24', '#00ff9d'),
    sheetPink: makeOrbSkinSvgDataUrl('#ff7ae5', '#ff2ef5', '#3b0764', '#ffd166'),
    prismMint: makeOrbSkinSvgDataUrl('#00ff9d', '#00f5ff', '#072a38', '#a855f7'),
    solarDrip: makeOrbSkinSvgDataUrl('#fbbf24', '#ff4d94', '#1f0b2e', '#00f5ff'),
    violetGoo: makeOrbSkinSvgDataUrl('#a855f7', '#6366f1', '#090d24', '#34e1ff'),
  };
  const defaultSkins = Object.values(BUILTIN_SKIN_URLS);
  const skinFiles = [...new Set([...userSkins, ...defaultSkins])];
  skinFiles.push(null); // null = procedural fallback
  const NAV_SKIN_KEY = 'errl_nav_skin_pref_v1';
  const NAV_MAX_UPLOAD_BYTES = 1_500_000;
  const NAV_MAX_IMAGE_DIM = 2048;
  const navSkinTarget = $("navSkinTarget");
  const navSkinPreset = $("navSkinPreset");
  const navSkinApply = $("navSkinApply");
  const navSkinUpload = $("navSkinUpload");
  const navSkinReset = $("navSkinReset");
  const navPresetMap = {
    orb: BUILTIN_SKIN_URLS.orb,
    sheetRainbow: BUILTIN_SKIN_URLS.sheetRainbow,
    sheetPink: BUILTIN_SKIN_URLS.sheetPink,
    prismMint: BUILTIN_SKIN_URLS.prismMint,
    solarDrip: BUILTIN_SKIN_URLS.solarDrip,
    violetGoo: BUILTIN_SKIN_URLS.violetGoo,
    proc: null
  };
  const navSkinStatusEl = $("navSkinStatus");
  let activeSkinFileName = '';

  function getActiveSkinRecordForTarget() {
    const bundle = getBundle();
    const nav = bundle.nav || {};
    const targetKey = getNavApplyTargetKey();
    if (targetKey && nav.skinMode === 'perBubble' && nav.bubbleSkins && nav.bubbleSkins[targetKey]) {
      return nav.bubbleSkins[targetKey];
    }
    return nav.skin || { kind: 'proc', url: null, preset: 'proc' };
  }

  function syncSkinPackUiState() {
    const rec = getActiveSkinRecordForTarget();
    const activePreset = rec && rec.kind !== 'proc' ? (rec.preset || '') : '';
    const strip = document.getElementById('navSkinPackStrip');
    if (strip) {
      strip.querySelectorAll('.nav-skin-pack-btn').forEach((btn) => {
        const isAct = Boolean(activePreset) && btn.dataset.pack === activePreset;
        btn.classList.toggle('is-active', isAct);
        btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
      });
    }
    if (navSkinStatusEl) {
      if (!rec || rec.kind === 'proc' || !rec.url) {
        navSkinStatusEl.textContent = 'Default';
      } else if (rec.preset === 'upload') {
        navSkinStatusEl.textContent = activeSkinFileName || 'Custom image';
      } else {
        const labels = {
          orb: 'Orb',
          sheetRainbow: 'Rainbow',
          sheetPink: 'Pink',
          prismMint: 'Mint',
          solarDrip: 'Solar',
          violetGoo: 'Violet',
          random: 'Random',
        };
        navSkinStatusEl.textContent = labels[rec.preset] || 'Custom';
      }
    }
    const targetBar = document.getElementById('navSkinTargetBar');
    if (targetBar && navSkinTarget) {
      const val = navSkinTarget.value || '__all__';
      targetBar.querySelectorAll('[data-skin-target]').forEach((btn) => {
        const on = btn.getAttribute('data-skin-target') === val;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
  }

  function resolveLandingAssetUrl(relPath){
    if (!relPath || typeof relPath !== 'string') return null;
    if (/^(data:|https?:|blob:)/i.test(relPath)) return relPath;
    try { return new URL(relPath, import.meta.url).href; }
    catch(_) { return relPath; }
  }

  function clampDataUrlForStorage(url){
    return url && url.length <= 120000 ? url : null;
  }

  function displayUrlForRecord(rec){
    if (!rec || rec.kind === 'proc' || !rec.url) return null;
    const u = String(rec.url);
    return /^(https?:|data:|blob:)/i.test(u) ? u : resolveLandingAssetUrl(u);
  }

  function applySkinToBubbleEl(bubble, displayUrl){
    if (!bubble) return;
    if (!displayUrl) {
      bubble.classList.remove('has-custom-media');
      bubble.style.removeProperty('--navBubbleMedia');
      return;
    }
    bubble.classList.add('has-custom-media');
    bubble.style.setProperty('--navBubbleMedia', `url("${displayUrl}")`);
  }

  function glOrbArgsForRecord(rec){
    if (!rec || rec.kind === 'proc' || !rec.url) return { kind: 'proc', url: null };
    return { kind: 'custom', url: displayUrlForRecord(rec) };
  }

  function syncBackgroundBubbleLayersFromGlobal(displayUrl){
    if (!window.errlGLLoaded || !window.errlGLSetBubblesLayerTexture) return;
    const mode = displayUrl ? 'custom' : 'proc';
    for (let i = 0; i < 6; i++) {
      window.errlGLSetBubblesLayerTexture(i, mode, displayUrl || null);
    }
  }

  function paintNavSkins(){
    const bundle = getBundle();
    const nav = bundle.nav || {};
    const mode = nav.skinMode === 'perBubble' ? 'perBubble' : 'global';
    const domBubbles = Array.from(document.querySelectorAll('.nav-orbit .bubble'));
    const globalSkin = nav.skin && typeof nav.skin === 'object' ? nav.skin : { kind: 'proc', url: null, preset: null };
    const per = (nav.bubbleSkins && typeof nav.bubbleSkins === 'object') ? nav.bubbleSkins : {};

    if (mode === 'global') {
      const disp = displayUrlForRecord(globalSkin);
      syncBackgroundBubbleLayersFromGlobal(disp);
      const orbArgs = glOrbArgsForRecord(globalSkin);
      domBubbles.forEach((bubble) => {
        applySkinToBubbleEl(bubble, disp);
      });
      if (window.errlGLLoaded && window.errlGLSetOrbTexture) {
        const vis = (typeof window.__errlGetVisibleNavBubbles === 'function') ? window.__errlGetVisibleNavBubbles() : domBubbles;
        vis.forEach((bubble, i) => {
          window.errlGLSetOrbTexture(i, orbArgs.kind, orbArgs.url);
        });
      }
    } else {
      syncBackgroundBubbleLayersFromGlobal(null);
      domBubbles.forEach((bubble) => {
        const key = (bubble.getAttribute && bubble.getAttribute('data-nav-bubble-key')) || '';
        const rec = (key && per[key] && typeof per[key] === 'object') ? per[key] : { kind: 'proc', url: null };
        const disp = displayUrlForRecord(rec);
        applySkinToBubbleEl(bubble, disp);
      });
      if (window.errlGLLoaded && window.errlGLSetOrbTexture) {
        const vis = (typeof window.__errlGetVisibleNavBubbles === 'function') ? window.__errlGetVisibleNavBubbles() : domBubbles;
        vis.forEach((bubble, i) => {
          const key = (bubble.getAttribute && bubble.getAttribute('data-nav-bubble-key')) || '';
          const rec = (key && per[key] && typeof per[key] === 'object') ? per[key] : { kind: 'proc', url: null };
          const orbArgs = glOrbArgsForRecord(rec);
          window.errlGLSetOrbTexture(i, orbArgs.kind, orbArgs.url);
        });
      }
    }
  }

  window.__errlRefreshNavSkins = () => { paintNavSkins(); syncSkinPackUiState(); };
  window.__errlClearNavSkinsForPalette = () => {
    const bundle = getBundle();
    const nav = bundle.nav || {};
    const hasCustom =
      (nav.skin && nav.skin.kind === 'custom' && nav.skin.url) ||
      (nav.skinMode === 'perBubble' && nav.bubbleSkins && Object.keys(nav.bubbleSkins).length > 0);
    if (!hasCustom) return;
    activeSkinFileName = '';
    updateBundle((b) => {
      b.nav = b.nav || {};
      b.nav.skinMode = 'global';
      b.nav.skin = { kind: 'proc', url: null, preset: 'proc' };
      b.nav.bubbleSkins = {};
    });
    paintNavSkins();
    syncSkinPackUiState();
  };
  try {
    window.errlSetDesignNavVisibility = function(visible) {
      writeShowDesignNav(!!visible);
      syncDesignNavFromStorage();
    };
    window.__errlSyncDesignNavFromStorage = syncDesignNavFromStorage;
    syncDesignNavFromStorage();
  } catch (_) {}

  function persistLegacyNavJson(){
    // Skin edits stay in the in-memory draft bundle until the user clicks Save.
  }

  window.addEventListener('errl:settings-saved', () => {
    const nav = getBundle().nav || {};
    if (nav.skinMode === 'perBubble') return;
    try {
      if (!nav.skin || nav.skin.kind === 'proc' || !nav.skin.url) {
        localStorage.removeItem(NAV_SKIN_KEY);
      } else {
        writeJson(NAV_SKIN_KEY, nav.skin);
      }
    } catch (_) {}
  });

  function getNavApplyTargetKey(){
    const v = navSkinTarget && navSkinTarget.value;
    if (!v || v === '__all__') return null;
    return v;
  }

  function skinRecordFromPresetKey(presetKey){
    if (presetKey === 'random') {
      const randomSkin = skinFiles[Math.floor(Math.random() * skinFiles.length)];
      if (!randomSkin) return { kind: 'proc', url: null, preset: 'proc' };
      return { kind: 'custom', url: randomSkin, preset: 'random' };
    }
    const raw = Object.prototype.hasOwnProperty.call(navPresetMap, presetKey) ? navPresetMap[presetKey] : null;
    if (!raw) return { kind: 'proc', url: null, preset: 'proc' };
    return { kind: 'custom', url: raw, preset: presetKey };
  }

  function applyNavPresetOrRandom(presetKey){
    const rec = skinRecordFromPresetKey(presetKey);
    const targetKey = getNavApplyTargetKey();
    if (!targetKey) {
      updateBundle((b)=>{
        b.nav = b.nav || {};
        b.nav.skinMode = 'global';
        b.nav.bubbleSkins = {};
        b.nav.skin = {
          kind: rec.kind,
          url: clampDataUrlForStorage(rec.url),
          preset: rec.preset
        };
      });
    } else {
      updateBundle((b)=>{
        b.nav = b.nav || {};
        b.nav.skinMode = 'perBubble';
        b.nav.bubbleSkins = { ...(b.nav.bubbleSkins || {}) };
        b.nav.bubbleSkins[targetKey] = {
          kind: rec.kind,
          url: clampDataUrlForStorage(rec.url),
          preset: rec.preset
        };
      });
    }
    paintNavSkins();
    persistLegacyNavJson();
    syncSkinPackUiState();
  }

  function validateDecodedImageSize(dataUrl, cb){
    const img = new Image();
    img.onload = ()=>{
      const ok = img.naturalWidth <= NAV_MAX_IMAGE_DIM && img.naturalHeight <= NAV_MAX_IMAGE_DIM;
      cb(ok ? null : `Image is too large (${img.naturalWidth}x${img.naturalHeight}). Max side ${NAV_MAX_IMAGE_DIM}px.`);
    };
    img.onerror = ()=>{ cb('Could not read image.'); };
    img.src = dataUrl;
  }

  on($("rotateSkins"), 'click', ()=>{
    window.enableErrlGL && window.enableErrlGL();
    if (skinFiles.length === 0) return;
    if (navSkinPreset) navSkinPreset.value = 'random';
    applyNavPresetOrRandom('random');
  });

  on(navSkinApply, 'click', ()=>{
    if (!navSkinPreset) return;
    const preset = navSkinPreset.value || 'random';
    applyNavPresetOrRandom(preset === 'random' ? 'random' : preset);
  });

  on(navSkinReset, 'click', ()=>{
    const targetKey = getNavApplyTargetKey();
    if (!targetKey) {
      updateBundle((b)=>{
        b.nav = b.nav || {};
        b.nav.skinMode = 'global';
        b.nav.skin = { kind: 'proc', url: null, preset: 'proc' };
        b.nav.bubbleSkins = {};
      });
    } else {
      updateBundle((b)=>{
        b.nav = b.nav || {};
        b.nav.skinMode = 'perBubble';
        b.nav.bubbleSkins = { ...(b.nav.bubbleSkins || {}) };
        delete b.nav.bubbleSkins[targetKey];
        if (!Object.keys(b.nav.bubbleSkins).length) {
          b.nav.skinMode = 'global';
          b.nav.skin = { kind: 'proc', url: null, preset: 'proc' };
          b.nav.bubbleSkins = {};
        }
      });
    }
    activeSkinFileName = '';
    paintNavSkins();
    persistLegacyNavJson();
    syncSkinPackUiState();
    if (navSkinPreset) navSkinPreset.value = 'proc';
    if (navSkinUpload) navSkinUpload.value = '';
  });

  on(navSkinTarget, 'change', syncSkinPackUiState);
  const skinTargetBar = document.getElementById('navSkinTargetBar');
  if (skinTargetBar && navSkinTarget) {
    skinTargetBar.addEventListener('click', (e) => {
      const btn = e.target && e.target.closest ? e.target.closest('[data-skin-target]') : null;
      if (!btn) return;
      const val = btn.getAttribute('data-skin-target') || '__all__';
      navSkinTarget.value = val;
      navSkinTarget.dispatchEvent(new Event('change', { bubbles: true }));
      syncSkinPackUiState();
    });
  }

  on(navSkinUpload, 'change', ()=>{
    const file = navSkinUpload && navSkinUpload.files && navSkinUpload.files[0];
    if (!file) return;
    if (file.size > NAV_MAX_UPLOAD_BYTES) {
      alert('Image is too large. Please use a file under 1.5MB.');
      navSkinUpload.value = '';
      return;
    }
    if (!/^image\//.test(file.type || '')) {
      alert('Unsupported file type. Please upload an image or GIF.');
      navSkinUpload.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      validateDecodedImageSize(dataUrl, (errMsg)=>{
        if (errMsg) {
          alert(errMsg);
          navSkinUpload.value = '';
          return;
        }
        const targetKey = getNavApplyTargetKey();
        const slot = { kind: 'custom', url: clampDataUrlForStorage(dataUrl), preset: 'upload' };
        if (!targetKey) {
          updateBundle((b)=>{
            b.nav = b.nav || {};
            b.nav.skinMode = 'global';
            b.nav.bubbleSkins = {};
            b.nav.skin = slot;
          });
        } else {
          updateBundle((b)=>{
            b.nav = b.nav || {};
            b.nav.skinMode = 'perBubble';
            b.nav.bubbleSkins = { ...(b.nav.bubbleSkins || {}) };
            b.nav.bubbleSkins[targetKey] = slot;
          });
        }
        activeSkinFileName = String(file.name || '').slice(0, 18);
        paintNavSkins();
        persistLegacyNavJson();
        syncSkinPackUiState();
        if (navSkinPreset) navSkinPreset.value = 'random';
      });
    };
    reader.readAsDataURL(file);
  });

  (function loadSavedNavSkin(){
    const bundle = getBundle();
    const nav = bundle.nav || {};
    if (nav.skinMode === 'perBubble' && nav.bubbleSkins && Object.keys(nav.bubbleSkins).length) {
      paintNavSkins();
      return;
    }
    const saved = readJson(NAV_SKIN_KEY);
    const bundled = nav.skin && typeof nav.skin === 'object' ? nav.skin : null;
    const src = bundled && typeof bundled === 'object' ? bundled : saved;
    if (!src || typeof src !== 'object' || (!saved && !bundled?.url)) {
      paintNavSkins();
      syncSkinPackUiState();
      return;
    }
    const kind = src.kind === 'proc' ? 'proc' : 'custom';
    const url = (kind === 'custom' && src.url) ? src.url : null;
    if (saved) {
      updateBundle((b)=>{
        b.nav = b.nav || {};
        b.nav.skinMode = 'global';
        b.nav.bubbleSkins = {};
        b.nav.skin = { kind, url: clampDataUrlForStorage(url), preset: src.preset || null };
      });
    }
    paintNavSkins();
    syncSkinPackUiState();
    if (navSkinPreset && src.preset && navSkinPreset.querySelector(`option[value="${src.preset}"]`)) {
      navSkinPreset.value = src.preset;
    }
  })();

  (function mountNavSkinPacks(){
    const strip = document.getElementById('navSkinPackStrip');
    if (!strip) return;
    fetch('./apps/landing/config/nav-skin-packs.json', { cache: 'no-cache' })
      .then((r)=> (r.ok ? r.json() : []))
      .then((list)=>{
        if (!Array.isArray(list)) return;
        strip.innerHTML = '';
        list.forEach((pack)=>{
          if (!pack || !pack.preset) return;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'nav-skin-pack-btn';
          btn.title = pack.label || pack.preset;
          btn.dataset.pack = pack.preset;
          btn.setAttribute('aria-pressed', 'false');
          const builtinUrl = BUILTIN_SKIN_URLS[pack.preset];
          const rel = pack.thumb && String(pack.thumb);
          const thumbSrc = rel ? resolveLandingAssetUrl(rel) : (builtinUrl || null);
          if (thumbSrc) {
            const img = document.createElement('img');
            img.className = 'nav-skin-pack-thumb';
            img.alt = '';
            img.loading = 'lazy';
            img.src = thumbSrc;
            btn.appendChild(img);
          }
          const lab = document.createElement('span');
          lab.className = 'nav-skin-pack-label';
          lab.textContent = pack.label || pack.preset;
          btn.appendChild(lab);
          btn.addEventListener('click', ()=>{
            activeSkinFileName = '';
            if (navSkinPreset) navSkinPreset.value = pack.preset === 'random' ? 'random' : pack.preset;
            applyNavPresetOrRandom(pack.preset === 'random' ? 'random' : pack.preset);
            // Make sure palette override yields to chosen custom skin
            if (window.errlNavLab && typeof window.errlNavLab.setConfig === 'function') {
              const nl = window.errlNavLab.getConfig();
              if (nl && nl.styleEnabled) window.errlNavLab.setConfig({ styleEnabled: false });
            }
          });
          strip.appendChild(btn);
        });
        syncSkinPackUiState();
      })
      .catch(()=>{ try { strip.innerHTML = ''; } catch(_) {} });
  })();
}
