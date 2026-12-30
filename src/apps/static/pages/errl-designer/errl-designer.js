// --- Errl Pin Designer v0.5-embedded ---
const pinSupportsMessaging = typeof window !== 'undefined' && window.parent && window.parent !== window;
const pinTextEncoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
const pinTextDecoder = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null;

function pinEncodeSnapshot(snapshot){
  const json = JSON.stringify(snapshot);
  if (!pinTextEncoder) {
    return `data:application/json;base64,${btoa(unescape(encodeURIComponent(json)))}`;
  }
  const bytes = pinTextEncoder.encode(json);
  let binary = '';
  bytes.forEach((byte)=>{ binary += String.fromCharCode(byte); });
  return `data:application/json;base64,${btoa(binary)}`;
}

function pinDecodeSnapshot(dataUrl){
  if (!dataUrl) throw new Error('Missing design data');
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  if (!pinTextDecoder) {
    return JSON.parse(decodeURIComponent(escape(binary)));
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return JSON.parse(pinTextDecoder.decode(bytes));
}

function pinFormatTimestamp(value){
  if (!value) return '';
  try {
    return new Date(value).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch (err) {
    return '';
  }
}

const ERRL_LIBRARY_STORAGE_KEY = 'errl_designer_library_v1';
const ERRL_PREV_HOME_KEY = 'errlDesignerPrevHomeSvg';
const ERRL_PREV_FORUM_KEY = 'errlDesignerPrevForumSvg';
const ACCESSORIES_ENABLED = false;
const FORUM_FACE_CENTER = { cx: 561.5, cy: 682.5 };

const BUILTIN_LIBRARY_EXAMPLES = [
  {
    id: 'builtin-classic-void',
    name: 'Classic Void Errl',
    builtIn: true,
    updatedAt: '2026-01-01T00:00:00.000Z',
    presetState: {
      plating: '#0a0a0c',
      outlineW: '8',
      selected: 'body',
      wires: { body: 6, face: 6, eyeL: 5, eyeR: 5, mouth: 5 },
      regions: {
        body: { finish: 'solid', color: '#7b5cff' },
        face: { finish: 'solid', color: '#ffffff' },
        eyeL: { finish: 'solid', color: '#000000' },
        eyeR: { finish: 'solid', color: '#000000' },
        mouth: { finish: 'solid', color: '#000000' },
      },
    },
  },
  {
    id: 'builtin-neon-cyber',
    name: 'Neon Cyber Drip',
    builtIn: true,
    updatedAt: '2026-01-01T00:00:00.000Z',
    presetState: {
      plating: '#11a39a',
      outlineW: '8',
      selected: 'body',
      wires: { body: 6, face: 6, eyeL: 5, eyeR: 5, mouth: 5 },
      regions: {
        body: { finish: 'glow', color: '#06b6d4' },
        face: { finish: 'solid', color: '#0f172a' },
        eyeL: { finish: 'glow', color: '#ff34f5' },
        eyeR: { finish: 'glow', color: '#ff34f5' },
        mouth: { finish: 'glow', color: '#34e1ff' },
      },
    },
  },
  {
    id: 'builtin-glitter-stardust',
    name: 'Glitter Stardust',
    builtIn: true,
    updatedAt: '2026-01-01T00:00:00.000Z',
    presetState: {
      plating: '#6a43ff',
      outlineW: '9',
      selected: 'body',
      wires: { body: 6, face: 6, eyeL: 5, eyeR: 5, mouth: 5 },
      regions: {
        body: { finish: 'glitter', color: '#8b5cf6' },
        face: { finish: 'solid', color: '#f8fafc' },
        eyeL: { finish: 'solid', color: '#eab308' },
        eyeR: { finish: 'solid', color: '#eab308' },
        mouth: { finish: 'solid', color: '#e879f9' },
      },
    },
  },
  {
    id: 'builtin-sunset-ember',
    name: 'Sunset Ember',
    builtIn: true,
    updatedAt: '2026-01-01T00:00:00.000Z',
    presetState: {
      plating: '#e0b84a',
      outlineW: '8',
      selected: 'body',
      wires: { body: 6, face: 6, eyeL: 5, eyeR: 5, mouth: 5 },
      regions: {
        body: { finish: 'solid', color: '#f97316' },
        face: { finish: 'solid', color: '#fff7ed' },
        eyeL: { finish: 'solid', color: '#991b1b' },
        eyeR: { finish: 'solid', color: '#991b1b' },
        mouth: { finish: 'solid', color: '#ef4444' },
      },
    },
  },
];

function getDesignerCloudApi() {
  return (typeof window !== 'undefined' && window.ErrlDesignerCloud) || null;
}

function getDesignerFxApi() {
  return (typeof window !== 'undefined' && window.ErrlDesignerFx) || null;
}

function getDesignerSessionApi() {
  const cloud = getDesignerCloudApi();
  if (cloud && typeof cloud.getSessionApi === 'function') return cloud.getSessionApi();
  if (typeof window === 'undefined') return null;
  if (window.errlSession) return window.errlSession;
  try {
    if (window.parent && window.parent !== window && window.parent.errlSession) {
      return window.parent.errlSession;
    }
  } catch (_) {}
  return null;
}

async function resolveSignedInSession(opts = {}) {
  const cloud = getDesignerCloudApi();
  if (cloud && typeof cloud.resolveSignedInUser === 'function') {
    const res = await cloud.resolveSignedInUser(opts);
    return res && res.user ? res.api : null;
  }
  const api = getDesignerSessionApi();
  if (!api || typeof api.shouldConnectForum !== 'function' || !api.shouldConnectForum()) {
    return null;
  }
  try {
    const cached = typeof api.getCachedSessionSnapshot === 'function' ? api.getCachedSessionSnapshot() : null;
    if (cached?.user && !opts.forceRefresh) return api;
    if (typeof api.getSession === 'function') {
      const fresh = await api.getSession({ forceRefresh: Boolean(opts.forceRefresh) });
      if (fresh?.user) return api;
    }
  } catch (_) {}
  return null;
}

function getDefaultBodyPathD() {
  try {
    const p = document.querySelector('#region-body path');
    return (p && p.getAttribute('d')) || '';
  } catch (_) {
    return '';
  }
}

function createPinAssetBridge(){
  let lastCloudMeta = { signedIn: false, user: null, cloudCount: 0, cloudLimit: 30, error: '' };
  function readSaved() {
    try {
      const raw = localStorage.getItem(ERRL_LIBRARY_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  function writeSaved(items) {
    try {
      localStorage.setItem(ERRL_LIBRARY_STORAGE_KEY, JSON.stringify(items));
    } catch (err) {
      throw new Error('Storage full — delete an older design first.');
    }
  }
  function extractMetaFromEntry(item) {
    let previewSvg = item.previewSvg || '';
    let pieceCount = Number.isFinite(item.pieceCount) ? item.pieceCount : 5;
    if ((!previewSvg || !Number.isFinite(item.pieceCount)) && item.snapshot) {
      if (!previewSvg && item.snapshot.svg) previewSvg = item.snapshot.svg;
      if (!Number.isFinite(item.pieceCount)) {
        const extras = Array.isArray(item.snapshot.state?.extraParts) ? item.snapshot.state.extraParts.length : 0;
        pieceCount = 5 + extras;
      }
    } else if ((!previewSvg || !Number.isFinite(item.pieceCount)) && item.dataUrl) {
      try {
        const snap = pinDecodeSnapshot(item.dataUrl);
        if (!previewSvg && snap && snap.svg) previewSvg = snap.svg;
        const extras = Array.isArray(snap?.state?.extraParts) ? snap.state.extraParts.length : 0;
        pieceCount = 5 + extras;
      } catch (_) {}
    }
    return { previewSvg, pieceCount };
  }

  async function listInternal(opts = {}) {
    const localItems = readSaved().map((item) => {
      const { previewSvg, pieceCount } = extractMetaFromEntry(item);
      const rawSize = item.dataUrl ? item.dataUrl.length : (item.snapshot ? JSON.stringify(item.snapshot).length : 0);
      return {
        id: item.id,
        name: item.name,
        size: rawSize,
        updatedAt: item.updatedAt,
        builtIn: false,
        previewSvg,
        pieceCount,
        local: true,
        cloud: Boolean(item.cloud && item.cloudUrl),
        cloudUrl: item.cloudUrl || '',
        in_gallery: false,
        is_cover: false,
      };
    });

    const mergedById = new Map();
    localItems.forEach((item) => mergedById.set(item.id, item));

    const cloudHelper = getDesignerCloudApi();
    let user = null;
    let api = null;
    let cloudCount = 0;
    let cloudLimit = (cloudHelper && cloudHelper.CLOUD_LIMIT_DEFAULT) || 30;
    let cloudError = '';

    if (cloudHelper && typeof cloudHelper.resolveSignedInUser === 'function') {
      const auth = await cloudHelper.resolveSignedInUser({ forceRefresh: Boolean(opts.forceRefresh) });
      api = auth.api;
      user = auth.user;
    } else {
      api = await resolveSignedInSession({ forceRefresh: Boolean(opts.forceRefresh) });
      user = api?.getCachedSessionSnapshot?.()?.user || null;
    }

    if (api && user && typeof api.listCloudErrlDesigns === 'function') {
      try {
        const res = await api.listCloudErrlDesigns();
        if (res?.ok && Array.isArray(res.designs)) {
          cloudCount = res.designs.length;
          if (Number.isFinite(Number(res.limit))) cloudLimit = Number(res.limit);
          res.designs.forEach((d) => {
            const cloudUpdated = d.updated_at ? new Date(Number(d.updated_at)).toISOString() : '';
            const existing = mergedById.get(d.id);
            if (existing) {
              const localMs = existing.updatedAt ? Date.parse(existing.updatedAt) || 0 : 0;
              const cloudMs = Number(d.updated_at) || 0;
              mergedById.set(d.id, {
                ...existing,
                name: cloudMs >= localMs ? (d.name || existing.name) : existing.name,
                updatedAt: cloudMs >= localMs ? (cloudUpdated || existing.updatedAt) : existing.updatedAt,
                pieceCount: cloudMs >= localMs ? (Number(d.piece_count) || existing.pieceCount) : existing.pieceCount,
                cloud: true,
                cloudUrl: d.url || existing.cloudUrl || '',
                in_gallery: Boolean(d.in_gallery),
                is_cover: Boolean(d.is_cover),
                gallery_id: d.gallery_id || null,
              });
            } else {
              mergedById.set(d.id, {
                id: d.id,
                name: d.name || 'Untitled Errl',
                size: 0,
                updatedAt: cloudUpdated,
                builtIn: false,
                previewSvg: '',
                pieceCount: Number(d.piece_count) || 5,
                local: false,
                cloud: true,
                cloudUrl: d.url || '',
                in_gallery: Boolean(d.in_gallery),
                is_cover: Boolean(d.is_cover),
                gallery_id: d.gallery_id || null,
              });
            }
          });
        } else {
          cloudError = res?.error || '';
        }
      } catch (err) {
        cloudError = (err && err.message) || 'Could not reach Cloud Errls.';
      }
    }

    const saved = Array.from(mergedById.values()).sort((a, b) => {
      const ta = a.updatedAt ? Date.parse(a.updatedAt) || 0 : 0;
      const tb = b.updatedAt ? Date.parse(b.updatedAt) || 0 : 0;
      return tb - ta;
    });
    const examples = BUILTIN_LIBRARY_EXAMPLES.map((ex) => ({
      id: ex.id,
      name: ex.name,
      size: 0,
      updatedAt: '',
      builtIn: true,
      local: false,
      cloud: false,
      presetState: ex.presetState,
      pieceCount: 5,
    }));

    lastCloudMeta = {
      signedIn: Boolean(user),
      user,
      cloudCount,
      cloudLimit,
      savedCount: saved.length,
      error: cloudError,
    };

    return { items: [...saved, ...examples], meta: lastCloudMeta };
  }

  return {
    available: true,
    countSaved: () => readSaved().length,
    getLastMeta: () => lastCloudMeta,
    list: async (opts) => (await listInternal(opts)).items,
    listWithMeta: listInternal,
    get: async (id) => {
      const example = BUILTIN_LIBRARY_EXAMPLES.find((ex) => ex.id === id);
      if (example) return { id: example.id, name: example.name, builtIn: true, presetState: example.presetState };
      const found = readSaved().find((item) => item.id === id);
      if (found && (found.snapshot || found.dataUrl)) return found;

      const api = await resolveSignedInSession();
      if (api && typeof api.getCloudErrlDesign === 'function') {
        const res = await api.getCloudErrlDesign(id);
        if (res?.ok && res.design) {
          const d = res.design;
          const cloudHelper = getDesignerCloudApi();
          let snapshot = null;
          if (cloudHelper && typeof cloudHelper.hydrateCloudDesign === 'function') {
            snapshot = await cloudHelper.hydrateCloudDesign(d);
          } else {
            if (d.state_json) {
              try {
                const parsed = JSON.parse(d.state_json);
                if (parsed && (parsed.svg || parsed.state)) snapshot = parsed;
              } catch (_) {}
            }
            if (!snapshot && d.url) {
              try {
                const svgRes = await fetch(d.url);
                if (svgRes.ok) {
                  const svgText = await svgRes.text();
                  if (svgText && svgText.includes('<svg')) snapshot = { svg: svgText };
                }
              } catch (_) {}
            }
          }
          if (snapshot) {
            return {
              id: d.id,
              name: d.name || 'Untitled Errl',
              snapshot,
              cloud: true,
              cloudUrl: d.url || '',
              pieceCount: Number(d.piece_count) || 5,
            };
          }
        }
      }
      if (!found) throw new Error('Design not found in library.');
      return found;
    },
    save: async (payload) => {
      const items = readSaved();
      const now = new Date().toISOString();
      const id = payload.id && !String(payload.id).startsWith('builtin-')
        ? payload.id
        : `errl-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
      const entry = {
        id,
        name: payload.name || 'Untitled Errl',
        mimeType: payload.mimeType || 'application/json',
        ...(payload.snapshot ? { snapshot: payload.snapshot } : {}),
        ...(payload.dataUrl ? { dataUrl: payload.dataUrl } : {}),
        ...(payload.previewSvg ? { previewSvg: payload.previewSvg } : {}),
        pieceCount: Number.isFinite(payload.pieceCount) ? payload.pieceCount : 5,
        updatedAt: now,
        cloud: false,
        cloudUrl: '',
      };
      const idx = items.findIndex((i) => i.id === id);
      if (idx >= 0) {
        entry.cloud = Boolean(items[idx].cloud && items[idx].cloudUrl);
        entry.cloudUrl = items[idx].cloudUrl || '';
        items[idx] = entry;
      } else {
        items.unshift(entry);
      }
      writeSaved(items.slice(0, 30));
      if (lastCloudMeta && Number.isFinite(lastCloudMeta.savedCount)) {
        lastCloudMeta.savedCount = Math.max(lastCloudMeta.savedCount, items.length);
      }

      let cloudSynced = false;
      let cloudError = '';
      const api = await resolveSignedInSession();
      if (api && typeof api.saveCloudErrlDesign === 'function') {
        try {
          const svgToSave = entry.previewSvg || payload.snapshot?.svg || '';
          const cloudHelper = getDesignerCloudApi();
          const compactState = (cloudHelper && typeof cloudHelper.buildCompactCloudState === 'function')
            ? cloudHelper.buildCompactCloudState(payload.snapshot, getDefaultBodyPathD())
            : payload.snapshot || null;
          if (svgToSave && svgToSave.includes('<svg')) {
            const cloudRes = await api.saveCloudErrlDesign({
              id: entry.id,
              name: entry.name,
              svg: svgToSave,
              state: compactState,
              pieceCount: entry.pieceCount,
            });
            if (cloudRes?.ok && cloudRes.design?.url) {
              entry.cloudUrl = cloudRes.design.url;
              entry.cloud = true;
              cloudSynced = true;
              const refreshItems = readSaved();
              const rIdx = refreshItems.findIndex((i) => i.id === id);
              if (rIdx >= 0) {
                refreshItems[rIdx] = { ...refreshItems[rIdx], cloudUrl: entry.cloudUrl, cloud: true };
                writeSaved(refreshItems);
              }
            } else {
              cloudError = cloudRes?.error || 'Could not sync to Cloud Errls.';
            }
          }
        } catch (err) {
          cloudError = (err && err.message) || 'Could not sync to Cloud Errls.';
        }
      }
      return { ...entry, cloudSynced, cloudError };
    },
    syncLocalToCloud: async (id) => {
      const items = readSaved();
      const idx = items.findIndex((i) => i.id === id);
      if (idx < 0) return { ok: false, error: 'Local design not found.' };
      const item = items[idx];
      const api = await resolveSignedInSession();
      if (!api || typeof api.saveCloudErrlDesign !== 'function') {
        return { ok: false, error: 'Sign in first to sync to Cloud Errls.' };
      }
      const { previewSvg, pieceCount } = extractMetaFromEntry(item);
      const snap = item.snapshot || (item.dataUrl ? pinDecodeSnapshot(item.dataUrl) : null);
      const svgToSave = previewSvg || snap?.svg || '';
      if (!svgToSave || !svgToSave.includes('<svg')) {
        return { ok: false, error: 'Missing SVG preview for this design.' };
      }
      const cloudHelper = getDesignerCloudApi();
      const compactState = (cloudHelper && typeof cloudHelper.buildCompactCloudState === 'function' && snap)
        ? cloudHelper.buildCompactCloudState(snap, getDefaultBodyPathD())
        : snap;
      const res = await api.saveCloudErrlDesign({
        id: item.id,
        name: item.name || 'Untitled Errl',
        svg: svgToSave,
        state: compactState,
        pieceCount,
      });
      if (!res?.ok || !res.design?.url) {
        return { ok: false, error: res?.error || 'Cloud sync failed.' };
      }
      items[idx] = { ...items[idx], cloud: true, cloudUrl: res.design.url };
      writeSaved(items);
      return { ok: true, design: res.design };
    },
    rename: async (id, newName) => {
      const clean = String(newName || '').trim();
      if (!clean) throw new Error('Name cannot be empty.');
      const items = readSaved();
      const idx = items.findIndex((i) => i.id === id);
      if (idx >= 0) {
        items[idx] = { ...items[idx], name: clean, updatedAt: new Date().toISOString() };
        writeSaved(items);
      }
      const api = await resolveSignedInSession();
      if (api && typeof api.renameCloudErrlDesign === 'function') {
        try { await api.renameCloudErrlDesign(id, clean); } catch (_) {}
      }
      return idx >= 0 ? items[idx] : { id, name: clean };
    },
    remove: async (id) => {
      const items = readSaved().filter((i) => i.id !== id);
      writeSaved(items);
      if (lastCloudMeta && Number.isFinite(lastCloudMeta.savedCount)) {
        lastCloudMeta.savedCount = Math.max(0, lastCloudMeta.savedCount - 1);
      }
      const api = await resolveSignedInSession();
      if (api && typeof api.deleteCloudErrlDesign === 'function') {
        try { await api.deleteCloudErrlDesign(id); } catch (_) {}
      }
      return { ok: true };
    },
  };
}

const pinAssetBridge = createPinAssetBridge();
if (typeof window !== 'undefined') {
  window.pinAssetBridge = pinAssetBridge;
}

window.addEventListener('DOMContentLoaded',()=>{
  const svgEl = document.getElementById('pinSVG');
  const stageRoot = document.getElementById('errl-stage-root');
  const extrasGroup = document.getElementById('region-extras');
  const selectionOverlay = document.getElementById('selection-overlay');
  const outline = document.getElementById('outline-plating');
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const randomColors = [
    '#7b5cff', '#f87171', '#facc15', '#34d399', '#38bdf8', '#a855f7', '#f472b6', '#fb7185',
    '#f97316', '#c084fc', '#22d3ee', '#fbbf24', '#60a5fa', '#4ade80', '#fda4af', '#e879f9'
  ];

  const toastEl = document.getElementById('designerToast');
  let toastTimer = null;
  function showToast(message, opts = {}){
    if (!toastEl) return;
    toastEl.innerHTML = '';
    const text = document.createElement('span');
    text.className = 'designer-toast__text';
    text.textContent = message;
    toastEl.appendChild(text);
    if (opts.actionLabel && typeof opts.onAction === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'designer-toast__action';
      btn.textContent = opts.actionLabel;
      btn.addEventListener('click', () => {
        hideToast();
        opts.onAction();
      });
      toastEl.appendChild(btn);
    }
    toastEl.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    const dur = Number.isFinite(opts.duration) ? opts.duration : (opts.actionLabel ? 5200 : 2600);
    toastTimer = setTimeout(hideToast, dur);
  }
  function hideToast(){
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    if (toastEl) toastEl.hidden = true;
  }

  const loadBtn = document.getElementById('loadBtn');
  const fileInput = document.getElementById('moldFile');
  const exportSVGBtn = document.getElementById('exportSVG');
  const exportPNGBtn = document.getElementById('exportPNG');
  const exportFaceSVGBtn = document.getElementById('exportFaceSVG');
  const exportFacePNGBtn = document.getElementById('exportFacePNG');
  const togglePanelBtn = document.getElementById('togglePanel');
  const leftPanel = document.getElementById('leftPanel');

  const platingSwatches = document.getElementById('platingSwatches');
  const colorSwatches   = document.getElementById('colorSwatches');
  const wheel           = document.getElementById('wheel');

  const bubbleRow   = document.getElementById('bubbleRow');
  const finishRow   = document.getElementById('finishRow');
  const editingRegionBadge = document.getElementById('editingRegionBadge');
  const selectAllRegionsBtn = document.getElementById('selectAllRegionsBtn');
  const selectFeaturesBtn = document.getElementById('selectFeaturesBtn');
  const multiSelectToggle = document.getElementById('multiSelectToggle');
  const regionSelectHint = document.getElementById('regionSelectHint');
  const REGION_LABELS = { body: 'Body', face: 'Face', eyeL: 'Eye L', eyeR: 'Eye R', mouth: 'Mouth' };
  let multiSelectMode = false;

  const outlineW = document.getElementById('outlineW');
  const wireW    = document.getElementById('wireW');
  const resetWiresBtn = document.getElementById('resetWires');

  const fitBtn = document.getElementById('fitBtn');
  const resetViewBtn = document.getElementById('resetView');
  const zoomInBtn  = document.getElementById('zoomIn');
  const zoomOutBtn = document.getElementById('zoomOut');
  const resetAllBtn= document.getElementById('resetAll');
  const randomizeBtn = document.getElementById('randomizeDesign');

  const ctx = document.getElementById('ctx');
  const ctxColor = document.getElementById('ctxColor');
  const ctxFinishRow = document.getElementById('ctxFinishRow');
  const ctxRegionLabel = document.getElementById('ctxRegion');

  const saveDesignBtn = document.getElementById('saveDesign');
  const openLibraryBtn = document.getElementById('openLibrary');
  const libraryCountBadge = document.getElementById('libraryCountBadge');
  const libraryDialog = document.getElementById('pinLibraryDialog');
  const closeLibraryBtn = document.getElementById('closeLibrary');
  const libSaveCurrentBtn = document.getElementById('libSaveCurrentBtn');
  const libraryBody = document.getElementById('pinLibraryBody');

  const saveDialog = document.getElementById('saveDesignDialog');
  const saveDesignForm = document.getElementById('saveDesignForm');
  const saveDesignNameInput = document.getElementById('saveDesignName');
  const savePreviewImg = document.getElementById('savePreviewImg');
  const saveDialogDest = document.getElementById('saveDialogDest');
  const closeSaveDialogBtn = document.getElementById('closeSaveDialog');
  const cancelSaveDialogBtn = document.getElementById('cancelSaveDialog');
  const saveOverwriteBtn = document.getElementById('saveOverwriteBtn');
  const saveNewBtn = document.getElementById('saveNewBtn');
  const activeDesignBadge = document.getElementById('activeDesignBadge');
  const libCloudBar = document.getElementById('libCloudBar');
  const libFilterTabs = document.getElementById('libFilterTabs');
  const cloudSyncStatusBar = document.getElementById('cloudSyncStatusBar');
  const openCloudLibraryBtn = document.getElementById('openCloudLibraryBtn');
  const helpShortcutsBtn = document.getElementById('helpShortcutsBtn');
  const shortcutsPopover = document.getElementById('shortcutsPopover');
  const closeShortcutsPopover = document.getElementById('closeShortcutsPopover');
  const randPartBtn = document.getElementById('randPartBtn');

  const tabFillBtn = document.getElementById('tabFillBtn');
  const tabOutlineBtn = document.getElementById('tabOutlineBtn');
  const appearanceFillPane = document.getElementById('appearanceFillPane');
  const appearanceOutlinePane = document.getElementById('appearanceOutlinePane');

  const glowIntensitySection = document.getElementById('glowIntensitySection');
  const glowIntensityInput = document.getElementById('glowIntensity');
  const glowIntensityVal = document.getElementById('glowIntensityVal');
  const glowDecBtn = document.getElementById('glowDec');
  const glowIncBtn = document.getElementById('glowInc');

  const staticRoughnessSection = document.getElementById('staticRoughnessSection');
  const staticRoughnessInput = document.getElementById('staticRoughness');
  const staticRoughnessVal = document.getElementById('staticRoughnessVal');
  const staticDecBtn = document.getElementById('staticDec');
  const staticIncBtn = document.getElementById('staticInc');

  const fillGradientSection = document.getElementById('fillGradientSection');
  const fillGradientGrid = document.getElementById('fillGradientGrid');
  const fillGradientDirs = document.getElementById('fillGradientDirs');
  const chromeReflectSection = document.getElementById('chromeReflectSection');
  const chromeReflectInput = document.getElementById('chromeReflect');
  const chromeReflectVal = document.getElementById('chromeReflectVal');
  const chromeDecBtn = document.getElementById('chromeDec');
  const chromeIncBtn = document.getElementById('chromeInc');

  const imageFillSection = document.getElementById('imageFillSection');
  const imageFillInput = document.getElementById('imageFillInput');
  const uploadImageFillBtn = document.getElementById('uploadImageFillBtn');
  const clearImageFillBtn = document.getElementById('clearImageFillBtn');
  const imageFillHint = document.getElementById('imageFillHint');

  const outlineColorWheel = document.getElementById('outlineColorWheel');
  const outlineColorHex = document.getElementById('outlineColorHex');
  const outlineFinishRow = document.getElementById('outlineFinishRow');
  const outlineGradientSection = document.getElementById('outlineGradientSection');
  const outlineGradientGrid = document.getElementById('outlineGradientGrid');
  const outlineGradientDirs = document.getElementById('outlineGradientDirs');

  const wireWNum = document.getElementById('wireWNum');
  const wireWDec = document.getElementById('wireWDec');
  const wireWInc = document.getElementById('wireWInc');
  const outlineWNum = document.getElementById('outlineWNum');
  const outlineWDec = document.getElementById('outlineWDec');
  const outlineWInc = document.getElementById('outlineWInc');
  const partScaleDec = document.getElementById('partScaleDec');
  const partScaleInc = document.getElementById('partScaleInc');
  const partRotateDec = document.getElementById('partRotateDec');
  const partRotateInc = document.getElementById('partRotateInc');

  const accessoriesRow = document.getElementById('accessoriesRow');

  let activeLibraryFilter = 'all';
  let currentAssetIsCloud = false;

  const dupPartBtn = document.getElementById('dupPartBtn');
  const flipPartHBtn = document.getElementById('flipPartHBtn');
  const flipPartVBtn = document.getElementById('flipPartVBtn');
  const delPartBtn = document.getElementById('delPartBtn');
  const extraPartsBar = document.getElementById('extraPartsBar');
  const extraPartsCount = document.getElementById('extraPartsCount');
  const extraPartsRow = document.getElementById('extraPartsRow');

  const stageFlipH = document.getElementById('stageFlipH');
  const stageFlipV = document.getElementById('stageFlipV');
  const flipErrlHBtn = document.getElementById('flipErrlHBtn');
  const flipErrlVBtn = document.getElementById('flipErrlVBtn');
  const resetWholeFlipBtn = document.getElementById('resetWholeFlipBtn');
  const panelFlipPartH = document.getElementById('panelFlipPartH');
  const panelFlipPartV = document.getElementById('panelFlipPartV');
  const panelDupPart = document.getElementById('panelDupPart');
  const resetPartTransformBtn = document.getElementById('resetPartTransformBtn');
  const partScaleInput = document.getElementById('partScale');
  const partRotateInput = document.getElementById('partRotate');
  const partScaleVal = document.getElementById('partScaleVal');
  const partRotateVal = document.getElementById('partRotateVal');
  const piecesCountBadge = document.getElementById('piecesCountBadge');
  const piecesTrackerList = document.getElementById('piecesTrackerList');
  const trackerDupBtn = document.getElementById('trackerDupBtn');

  const ctxDupBtn = document.getElementById('ctxDupBtn');
  const ctxFlipHBtn = document.getElementById('ctxFlipHBtn');
  const ctxFlipVBtn = document.getElementById('ctxFlipVBtn');
  const ctxResetPosBtn = document.getElementById('ctxResetPosBtn');
  const ctxDelBtn = document.getElementById('ctxDelBtn');

  let currentAssetId = null;
  let currentAssetName = '';
  let libBlobUrls = [];
  let savePreviewBlobUrl = null;

  function clearLibBlobUrls(){
    libBlobUrls.forEach((u) => { try { URL.revokeObjectURL(u); } catch {} });
    libBlobUrls = [];
  }

  function updateActiveDesignBadge(){
    if (!activeDesignBadge) return;
    if (!currentAssetName) {
      activeDesignBadge.hidden = true;
      activeDesignBadge.textContent = '';
      return;
    }
    const prefix = currentAssetIsCloud ? '☁ ' : '';
    activeDesignBadge.textContent = `${prefix}${currentAssetName}`;
    activeDesignBadge.title = currentAssetIsCloud
      ? `Editing Cloud Errl: ${currentAssetName}`
      : `Editing: ${currentAssetName}`;
    activeDesignBadge.hidden = false;
  }

  function updateLibraryCountBadge(totalOverride){
    if (!libraryCountBadge || !pinAssetBridge.countSaved) return;
    const localCount = pinAssetBridge.countSaved();
    const meta = pinAssetBridge.getLastMeta ? pinAssetBridge.getLastMeta() : null;
    const count = Number.isFinite(totalOverride)
      ? totalOverride
      : Math.max(localCount, (meta && Number.isFinite(meta.savedCount)) ? meta.savedCount : 0);
    libraryCountBadge.textContent = String(count);
    libraryCountBadge.hidden = count === 0;
  }

  async function refreshCloudStatusBar(opts = {}){
    const cloudHelper = getDesignerCloudApi();
    let auth = { api: null, user: null, connected: false };
    try {
      if (cloudHelper && typeof cloudHelper.resolveSignedInUser === 'function') {
        auth = await cloudHelper.resolveSignedInUser({ forceRefresh: Boolean(opts.forceRefresh) });
      }
    } catch (_) {}
    const forumOrigin = cloudHelper ? cloudHelper.getForumOrigin(auth.api) : 'https://forum.errl.wtf';
    if (!cloudSyncStatusBar) return auth;
    cloudSyncStatusBar.innerHTML = '';
    if (auth.user) {
      const span = document.createElement('span');
      const handle = auth.user.username ? `@${auth.user.username}` : 'Signed in';
      const meta = pinAssetBridge.getLastMeta ? pinAssetBridge.getLastMeta() : null;
      const countText = meta && meta.signedIn ? ` · ${meta.cloudCount}/${meta.cloudLimit} Cloud` : ' · Cloud sync ready';
      span.textContent = `☁ ${handle}${countText}`;
      cloudSyncStatusBar.appendChild(span);
      const galLink = document.createElement('a');
      galLink.href = `${forumOrigin}/account`;
      galLink.target = '_blank';
      galLink.rel = 'noopener';
      galLink.textContent = 'Profile ↗';
      cloudSyncStatusBar.appendChild(galLink);
    } else {
      const span = document.createElement('span');
      span.textContent = 'Local browser mode — sign in to sync Cloud Errls';
      cloudSyncStatusBar.appendChild(span);
      if (auth.api && typeof auth.api.getForumLoginUrl === 'function') {
        const signInLink = document.createElement('a');
        signInLink.href = auth.api.getForumLoginUrl('login');
        signInLink.textContent = 'Sign in ↗';
        cloudSyncStatusBar.appendChild(signInLink);
      }
    }
    return auth;
  }

  function isLibraryOpen(){
    return !!(libraryDialog && (libraryDialog.open || libraryDialog.hasAttribute('open')));
  }

  function openLibraryModal(){
    if (!libraryDialog) return;
    if (typeof libraryDialog.showModal === 'function') {
      if (!libraryDialog.open) libraryDialog.showModal();
    } else {
      libraryDialog.setAttribute('open', '');
    }
  }

  function closeLibraryModal(){
    if (!libraryDialog) return;
    if (typeof libraryDialog.close === 'function' && libraryDialog.open) libraryDialog.close();
    else libraryDialog.removeAttribute('open');
    clearLibBlobUrls();
  }

  function closeSaveModal(){
    if (!saveDialog) return;
    if (typeof saveDialog.close === 'function' && saveDialog.open) saveDialog.close();
    else saveDialog.removeAttribute('open');
    if (savePreviewBlobUrl) { try { URL.revokeObjectURL(savePreviewBlobUrl); } catch {} savePreviewBlobUrl = null; }
  }

  function generateExampleThumbnailSvg(presetState){
    try {
      let root = null;
      const embed = document.getElementById('defaultMold');
      if (embed && embed.textContent) {
        const doc = new DOMParser().parseFromString(embed.textContent.trim(), 'image/svg+xml');
        if (!doc.querySelector('parsererror') && doc.documentElement && doc.documentElement.nodeName.toLowerCase() === 'svg') {
          root = doc.documentElement;
        }
      }
      if (!root && svgEl) {
        root = svgEl.cloneNode(true);
        const selOv = root.querySelector('#selection-overlay');
        if (selOv) selOv.remove();
        const extras = root.querySelector('#region-extras');
        if (extras) extras.innerHTML = '';
        const glitter = root.querySelector('#glitter-layer');
        if (glitter) glitter.innerHTML = '';
        const stageRoot = root.querySelector('#errl-stage-root');
        if (stageRoot) stageRoot.removeAttribute('transform');
        BASE_REGION_KEYS.forEach((k) => {
          const g = root.querySelector(`#region-${k}`);
          if (g) g.removeAttribute('transform');
        });
      }
      if (!root) return '';
      root.setAttribute('xmlns', SVG_NS);
      const vbStr = root.getAttribute('viewBox') || '-122.76 -122.76 1725.52 2291.52';
      const vbArr = vbStr.trim().split(/\s+/).map(Number);
      if (vbArr.length === 4 && vbArr.every((n) => Number.isFinite(n))) {
        root.setAttribute('width', String(Math.round(vbArr[2] || 1000)));
        root.setAttribute('height', String(Math.round(vbArr[3] || 1000)));
      }
      const out = root.querySelector('#outline-plating');
      if (out) {
        out.setAttribute('stroke', presetState.plating || '#0a0a0c');
        out.setAttribute('stroke-width', String((Number(presetState.outlineW) || 8) * STROKE_UNIT_SCALE));
      }
      BASE_REGION_KEYS.forEach((k) => {
        const cfg = presetState.regions && presetState.regions[k];
        const g = root.querySelector(`#region-${k}`);
        const p = g && (g.querySelector('path') || g);
        if (!p || !cfg) return;
        p.setAttribute('fill', cfg.finish === 'none' ? 'none' : (cfg.color || '#ffffff'));
        p.setAttribute('stroke', presetState.plating || '#0a0a0c');
        if (presetState.wires && presetState.wires[k]) {
          p.setAttribute('stroke-width', String(Number(presetState.wires[k]) * STROKE_UNIT_SCALE));
        }
        if (cfg.finish === 'glow') p.setAttribute('filter', 'url(#gitd)');
        else p.removeAttribute('filter');
      });
      return new XMLSerializer().serializeToString(root);
    } catch (_) {
      return '';
    }
  }

  async function refreshLibrary(opts = {}){
    if (!libraryBody) return;
    clearLibBlobUrls();
    libraryBody.innerHTML = '<p class="pin-library-empty">Loading…</p>';
    try {
      const result = pinAssetBridge.listWithMeta
        ? await pinAssetBridge.listWithMeta({ forceRefresh: Boolean(opts.forceRefresh) })
        : { items: await pinAssetBridge.list(), meta: null };
      const assets = Array.isArray(result.items) ? result.items : [];
      if (result.meta) updateLibraryCountBadge(result.meta.savedCount);
      renderLibrary(assets, result.meta);
      refreshCloudStatusBar();
    } catch (error) {
      console.error(error);
      libraryBody.innerHTML = `<p class="pin-library-empty">${(error && error.message) || 'Could not load saved designs.'}</p>`;
    }
  }

  async function refreshLibraryIfOpen(){
    if (isLibraryOpen()) await refreshLibrary();
  }

  function buildLibraryCard(asset){
    const item = document.createElement('div');
    item.className = 'pin-library-item';
    if (asset.id && asset.id === currentAssetId) item.classList.add('active');

    const thumb = document.createElement('div');
    thumb.className = 'pin-library-thumb';
    const thumbSvg = asset.builtIn && asset.presetState
      ? generateExampleThumbnailSvg(asset.presetState)
      : (asset.previewSvg || '');
    if (thumbSvg && thumbSvg.includes('<svg')) {
      const url = URL.createObjectURL(new Blob([thumbSvg], { type: 'image/svg+xml' }));
      libBlobUrls.push(url);
      const img = document.createElement('img');
      img.src = url;
      img.alt = asset.name || 'Errl design preview';
      thumb.appendChild(img);
    } else if (asset.cloudUrl) {
      const img = document.createElement('img');
      img.src = asset.cloudUrl;
      img.alt = asset.name || 'Errl design preview';
      thumb.appendChild(img);
    }

    const info = document.createElement('div');
    info.className = 'pin-library-info';
    const title = document.createElement('div');
    title.className = 'pin-library-title';
    const titleText = document.createElement('span');
    titleText.className = 'pin-library-title-text';
    titleText.textContent = asset.name || 'Untitled Errl';
    title.appendChild(titleText);
    if (asset.builtIn) {
      const badge = document.createElement('span');
      badge.className = 'pin-library-badge';
      badge.textContent = 'Example';
      title.appendChild(badge);
    } else if (asset.cloud) {
      const cBadge = document.createElement('span');
      cBadge.className = 'pin-library-badge pin-library-badge--cloud';
      cBadge.textContent = '☁ Cloud';
      title.appendChild(cBadge);
      if (asset.in_gallery) {
        const gBadge = document.createElement('span');
        gBadge.className = 'pin-library-badge pin-library-badge--profile';
        gBadge.textContent = asset.is_cover ? '★ Cover' : '★ Profile';
        title.appendChild(gBadge);
      }
    } else if (asset.local) {
      const lBadge = document.createElement('span');
      lBadge.className = 'pin-library-badge pin-library-badge--local';
      lBadge.textContent = 'Local';
      title.appendChild(lBadge);
    }
    const meta = document.createElement('div');
    meta.className = 'pin-library-meta';
    const pieces = asset.pieceCount ? `${asset.pieceCount} pcs` : '';
    const time = asset.updatedAt ? pinFormatTimestamp(asset.updatedAt) : (asset.builtIn ? 'Starter preset' : '');
    meta.textContent = [time, pieces].filter(Boolean).join(' • ');

    const buttons = document.createElement('div');
    buttons.className = 'pin-library-buttons';
    const loadBtnEl = document.createElement('button');
    loadBtnEl.type = 'button';
    loadBtnEl.textContent = asset.id === currentAssetId ? 'Reload' : 'Load';
    loadBtnEl.classList.add('primary');
    loadBtnEl.addEventListener('click', async ()=>{
      if (!asset.id) return;
      loadBtnEl.disabled = true;
      loadBtnEl.textContent = 'Loading…';
      try {
        const payload = await pinAssetBridge.get(asset.id);
        if (payload && payload.presetState) {
          pushUndoHistory();
          const ps = payload.presetState;
          state.wholeFlip = { flipX: 1, flipY: 1 };
          state.extraParts = [];
          state.accessory = 'none';
          state.outlineFx = { finish: 'solid', gradientId: null, gradientDirection: 'lr' };
          BASE_REGION_KEYS.forEach((k) => { state.transforms[k] = defTransform(); });
          renderExtraParts();
          setAllPlating(ps.plating || '#0a0a0c');
          if (ps.outlineW) applyOutlineWidth(ps.outlineW);
          BASE_REGION_KEYS.forEach((k) => {
            state.glitterGrads[k] = null;
            if (ps.regions && ps.regions[k]) state.regions[k] = { ...defaultRegionFx(k), ...ps.regions[k] };
            if (ps.wires && ps.wires[k]) applyRegionStrokeWidth(k, ps.wires[k]);
            applyPaint(k);
            applyPartTransform(k);
          });
          applyAll();
          applyWholeFlip();
          selectRegion(ps.selected || 'body');
          updateBubbleFills();
          renderPiecesTracker();
          currentAssetId = asset.id;
          currentAssetName = asset.name || '';
          currentAssetIsCloud = false;
          updateActiveDesignBadge();
          setSyncMsg(`Loaded "${asset.name}" ✓`);
          showToast(`Loaded "${asset.name}"`);
          closeLibraryModal();
          return;
        }
        const snapshot = payload && payload.snapshot
          ? payload.snapshot
          : (payload && payload.dataUrl ? pinDecodeSnapshot(payload.dataUrl) : null);
        if (!snapshot) throw new Error('Empty design payload');
        pushUndoHistory();
        await applyDesignSnapshot(snapshot);
        currentAssetId = asset.id;
        currentAssetName = asset.name || '';
        currentAssetIsCloud = Boolean(asset.cloud || payload?.cloud);
        updateActiveDesignBadge();
        setSyncMsg(`Loaded "${asset.name}" ✓`);
        showToast(`Loaded "${asset.name}"`);
        closeLibraryModal();
      } catch (error) {
        console.error(error);
        setSyncMsg(`Failed to load: ${(error && error.message) || error}`);
        showToast(`Failed to load design`);
      } finally {
        loadBtnEl.disabled = false;
        loadBtnEl.textContent = asset.id === currentAssetId ? 'Reload' : 'Load';
      }
    });
    buttons.appendChild(loadBtnEl);

    if (!asset.builtIn) {
      if (asset.local && !asset.cloud) {
        const syncBtn = document.createElement('button');
        syncBtn.type = 'button';
        syncBtn.textContent = 'Sync ☁';
        syncBtn.title = 'Upload this local design to Cloud Errls';
        syncBtn.addEventListener('click', async () => {
          syncBtn.disabled = true;
          syncBtn.textContent = 'Syncing…';
          try {
            const res = await pinAssetBridge.syncLocalToCloud(asset.id);
            if (res.ok) {
              showToast(`Synced "${asset.name}" to Cloud Errls ☁`);
              await refreshLibrary({ forceRefresh: false });
            } else {
              showToast(res.error || 'Could not sync to Cloud.');
            }
          } catch (err) {
            showToast(`Sync failed: ${(err && err.message) || err}`);
          } finally {
            syncBtn.disabled = false;
            syncBtn.textContent = 'Sync ☁';
          }
        });
        buttons.appendChild(syncBtn);
      }

      const pullFaceBtn = document.createElement('button');
      pullFaceBtn.type = 'button';
      pullFaceBtn.textContent = 'Pull Face';
      pullFaceBtn.title = 'Apply only the face from this design onto your current body';
      pullFaceBtn.addEventListener('click', async () => {
        pullFaceBtn.disabled = true;
        try {
          const payload = await pinAssetBridge.get(asset.id);
          const snap = payload && payload.snapshot
            ? payload.snapshot
            : (payload && payload.dataUrl ? pinDecodeSnapshot(payload.dataUrl) : null);
          if (!snap) throw new Error('Could not read design');
          const syncApi = getHostSync();
          const merged = syncApi && syncApi.mergeFaceIntoFullSvg
            ? syncApi.mergeFaceIntoFullSvg(buildFullSvgRestoringHidden(), { avatarSvg: snap.svg || null, avatarState: null })
            : null;
          if (!merged || !merged.faceStyles) throw new Error('No face layers found');
          pushUndoHistory();
          applyMergedFaceStyles(merged);
          showToast(`Pulled face from "${asset.name}" ✓`);
          closeLibraryModal();
        } catch (err) {
          showToast(`Pull face failed: ${(err && err.message) || err}`);
        } finally {
          pullFaceBtn.disabled = false;
        }
      });
      buttons.appendChild(pullFaceBtn);

      const renameBtnEl = document.createElement('button');
      renameBtnEl.type = 'button';
      renameBtnEl.textContent = 'Rename';
      renameBtnEl.addEventListener('click', async ()=>{
        const nextName = prompt('Rename design:', asset.name || '');
        if (!nextName || !nextName.trim()) return;
        try {
          await pinAssetBridge.rename(asset.id, nextName.trim());
          if (asset.id === currentAssetId) {
            currentAssetName = nextName.trim();
            updateActiveDesignBadge();
          }
          showToast(`Renamed to "${nextName.trim()}"`);
          await refreshLibrary();
        } catch (error) {
          showToast(`Rename failed: ${(error && error.message) || error}`);
        }
      });
      buttons.appendChild(renameBtnEl);

      const deleteBtnEl = document.createElement('button');
      deleteBtnEl.type = 'button';
      deleteBtnEl.className = 'danger';
      deleteBtnEl.textContent = 'Delete';
      deleteBtnEl.addEventListener('click', async ()=>{
        if (!asset.id) return;
        const msg = asset.cloud && asset.in_gallery
          ? `Delete "${asset.name || 'this design'}" from your Cloud Errls and Profile Gallery?`
          : asset.cloud
            ? `Delete "${asset.name || 'this design'}" from your browser and Cloud Errls?`
            : `Delete "${asset.name || 'this design'}" from your library?`;
        if (!confirm(msg)) return;
        deleteBtnEl.disabled = true;
        try {
          await pinAssetBridge.remove(asset.id);
          if (asset.id === currentAssetId) {
            currentAssetId = null;
            currentAssetName = '';
            currentAssetIsCloud = false;
            updateActiveDesignBadge();
          }
          updateLibraryCountBadge();
          showToast(`Deleted "${asset.name || 'design'}"`);
          await refreshLibrary();
        } catch (error) {
          console.error(error);
          setSyncMsg(`Delete failed: ${(error && error.message) || error}`);
          deleteBtnEl.disabled = false;
        }
      });
      buttons.appendChild(deleteBtnEl);
    }

    info.appendChild(title);
    info.appendChild(meta);
    info.appendChild(buttons);
    item.appendChild(thumb);
    item.appendChild(info);
    return item;
  }

  function renderLibraryCloudBar(assets, cloudMeta){
    if (!libCloudBar) return;
    libCloudBar.innerHTML = '';
    const cloudHelper = getDesignerCloudApi();
    const api = getDesignerSessionApi();
    const forumOrigin = cloudHelper ? cloudHelper.getForumOrigin(api) : 'https://forum.errl.wtf';
    const localOnly = assets.filter((a) => !a.builtIn && a.local && !a.cloud);

    const status = document.createElement('span');
    const libSub = document.getElementById('pinLibrarySub');
    if (cloudMeta && cloudMeta.signedIn) {
      const handle = cloudMeta.user?.username ? `@${cloudMeta.user.username}` : 'Account';
      status.textContent = `☁ Signed in as ${handle} · ${cloudMeta.cloudCount} / ${cloudMeta.cloudLimit} Cloud Errls`;
      if (cloudMeta.error) status.textContent += ` (${cloudMeta.error})`;
      if (libSub) {
        libSub.textContent = `Signed in as ${handle} — Cloud Errls sync automatically with forum.errl.wtf.`;
      }
    } else {
      status.textContent = 'Sign in to view, pull, and sync your Cloud Errls across devices.';
      if (libSub) {
        libSub.textContent = 'Saved locally in this browser — sign in to sync Cloud Errls with forum.errl.wtf.';
      }
    }
    libCloudBar.appendChild(status);

    const actions = document.createElement('div');
    actions.className = 'lib-cloud-bar__actions';
    if (cloudMeta && cloudMeta.signedIn) {
      const refreshBtn = document.createElement('button');
      refreshBtn.type = 'button';
      refreshBtn.className = 'region-tool';
      refreshBtn.textContent = '↻ Refresh';
      refreshBtn.addEventListener('click', () => refreshLibrary({ forceRefresh: true }));
      actions.appendChild(refreshBtn);

      if (localOnly.length > 0) {
        const pushAllBtn = document.createElement('button');
        pushAllBtn.type = 'button';
        pushAllBtn.className = 'region-tool active';
        pushAllBtn.textContent = `Sync ${localOnly.length} Local → Cloud`;
        pushAllBtn.addEventListener('click', async () => {
          pushAllBtn.disabled = true;
          let okCount = 0;
          for (const item of localOnly) {
            const res = await pinAssetBridge.syncLocalToCloud(item.id);
            if (res.ok) okCount += 1;
          }
          showToast(`Synced ${okCount}/${localOnly.length} design(s) to Cloud ☁`);
          await refreshLibrary({ forceRefresh: true });
        });
        actions.appendChild(pushAllBtn);
      }

      const galLink = document.createElement('a');
      galLink.href = `${forumOrigin}/account`;
      galLink.target = '_blank';
      galLink.rel = 'noopener';
      galLink.textContent = 'Forum Gallery ↗';
      actions.appendChild(galLink);
    } else if (api && typeof api.getForumLoginUrl === 'function') {
      const loginLink = document.createElement('a');
      loginLink.href = api.getForumLoginUrl('login');
      loginLink.textContent = 'Sign in to Forum ↗';
      actions.appendChild(loginLink);
    }
    libCloudBar.appendChild(actions);
  }

  function renderLibrary(assets, cloudMeta){
    if (!libraryBody) return;
    libraryBody.innerHTML = '';
    renderLibraryCloudBar(assets, cloudMeta);

    if (libFilterTabs) {
      libFilterTabs.querySelectorAll('[data-lib-filter]').forEach((btn) => {
        const active = btn.dataset.libFilter === activeLibraryFilter;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }

    const saved = assets.filter((a) => !a.builtIn);
    const cloudItems = saved.filter((a) => a.cloud);
    const localItems = saved.filter((a) => a.local && !a.cloud);
    const examples = assets.filter((a) => a.builtIn);

    const showSaved = activeLibraryFilter !== 'examples';
    const filteredSaved = activeLibraryFilter === 'cloud'
      ? cloudItems
      : activeLibraryFilter === 'local'
        ? localItems
        : saved;

    if (showSaved) {
      const savedSec = document.createElement('section');
      savedSec.className = 'pin-library-section';
      const savedTitle = document.createElement('h2');
      savedTitle.className = 'pin-library-section__title';
      savedTitle.textContent = activeLibraryFilter === 'cloud'
        ? `Cloud Errls (${filteredSaved.length})`
        : activeLibraryFilter === 'local'
          ? `Local Only (${filteredSaved.length})`
          : `Your Saved Designs (${filteredSaved.length})`;
      savedSec.appendChild(savedTitle);

      // Show active Forum Avatar quick-pull tile inside All/Cloud tabs when signed in
      const showAvatarTile = (activeLibraryFilter === 'all' || activeLibraryFilter === 'cloud')
        && cloudMeta && cloudMeta.signedIn && cloudMeta.user && cloudMeta.user.avatarUrl;

      if (!filteredSaved.length && !showAvatarTile) {
        const empty = document.createElement('p');
        empty.className = 'pin-library-empty';
        empty.textContent = activeLibraryFilter === 'cloud'
          ? (cloudMeta && cloudMeta.signedIn ? 'No Cloud Errls yet. Save a design while signed in to sync it here!' : 'Sign in to view your Cloud Errls.')
          : activeLibraryFilter === 'local'
            ? 'All saved designs are synced to Cloud!'
            : 'No saved designs yet. Click Save Design to save your Errl here!';
        savedSec.appendChild(empty);
      } else {
        const grid = document.createElement('div');
        grid.className = 'pin-library-grid';
        if (showAvatarTile) {
          const avItem = document.createElement('div');
          avItem.className = 'pin-library-item';
          const thumb = document.createElement('div');
          thumb.className = 'pin-library-thumb';
          const img = document.createElement('img');
          img.src = cloudMeta.user.avatarUrl;
          img.alt = 'Current Forum Avatar';
          thumb.appendChild(img);
          const info = document.createElement('div');
          info.className = 'pin-library-info';
          const t = document.createElement('div');
          t.className = 'pin-library-title';
          t.innerHTML = '<span class="pin-library-title-text">Active Forum Avatar</span><span class="pin-library-badge pin-library-badge--cloud">Live</span>';
          const m = document.createElement('div');
          m.className = 'pin-library-meta';
          m.textContent = 'Pull face & accessories onto current body';
          const bs = document.createElement('div');
          bs.className = 'pin-library-buttons';
          const pb = document.createElement('button');
          pb.type = 'button';
          pb.className = 'primary';
          pb.textContent = 'Pull Face';
          pb.addEventListener('click', () => {
            closeLibraryModal();
            document.getElementById('syncPullForum')?.click();
          });
          bs.appendChild(pb);
          info.appendChild(t);
          info.appendChild(m);
          info.appendChild(bs);
          avItem.appendChild(thumb);
          avItem.appendChild(info);
          grid.appendChild(avItem);
        }
        filteredSaved.forEach((a) => grid.appendChild(buildLibraryCard(a)));
        savedSec.appendChild(grid);
      }
      libraryBody.appendChild(savedSec);
    }

    if ((activeLibraryFilter === 'all' || activeLibraryFilter === 'examples') && examples.length) {
      const exSec = document.createElement('section');
      exSec.className = 'pin-library-section';
      const exTitle = document.createElement('h2');
      exTitle.className = 'pin-library-section__title';
      exTitle.textContent = `Built-in Starter Examples (${examples.length})`;
      exSec.appendChild(exTitle);
      const exGrid = document.createElement('div');
      exGrid.className = 'pin-library-grid';
      examples.forEach((a) => exGrid.appendChild(buildLibraryCard(a)));
      exSec.appendChild(exGrid);
      libraryBody.appendChild(exSec);
    }
  }

  async function saveDesignToLibrary({ name, overwrite }){
    const cleanName = String(name || '').trim();
    if (!cleanName) return;
    try {
      const snapshot = buildDesignSnapshot();
      snapshot.meta = { name: cleanName };
      const previewSvg = buildStandaloneSVG();
      const pieceCount = BASE_REGION_KEYS.length + (state.extraParts ? state.extraParts.length : 0);
      const targetId = (overwrite && currentAssetId && !String(currentAssetId).startsWith('builtin-'))
        ? currentAssetId
        : undefined;
      const payload = await pinAssetBridge.save({
        id: targetId,
        name: cleanName,
        mimeType: 'application/json',
        snapshot,
        previewSvg,
        pieceCount,
      });
      currentAssetId = (payload && payload.id) || currentAssetId;
      currentAssetName = cleanName;
      currentAssetIsCloud = Boolean(payload && (payload.cloud || payload.cloudSynced));
      updateActiveDesignBadge();
      updateLibraryCountBadge();
      if (payload && payload.cloudSynced) {
        setSyncMsg(`Saved "${currentAssetName}" to Library + ☁ Cloud ✓`);
      } else if (payload && payload.cloudError) {
        setSyncMsg(`Saved locally (Cloud sync warning: ${payload.cloudError})`);
      } else {
        setSyncMsg(`Saved "${currentAssetName}" to Library ✓`);
      }
      closeSaveModal();
      await refreshLibraryIfOpen();
      const toastMsg = payload && payload.cloudSynced
        ? `Saved "${currentAssetName}" to Library + ☁ Cloud`
        : payload && payload.cloudError
          ? `Saved locally — Cloud: ${payload.cloudError}`
          : `Saved "${currentAssetName}" to Library`;
      showToast(toastMsg, {
        actionLabel: 'Open Library',
        onAction: async () => { openLibraryModal(); await refreshLibrary(); },
      });
    } catch (error) {
      console.error(error);
      showToast(`Save failed: ${(error && error.message) || error}`);
    }
  }

  async function openSaveDesignModal(){
    if (!saveDialog) return;
    if (savePreviewBlobUrl) { try { URL.revokeObjectURL(savePreviewBlobUrl); } catch {} savePreviewBlobUrl = null; }
    const previewSvg = buildStandaloneSVG();
    savePreviewBlobUrl = URL.createObjectURL(new Blob([previewSvg], { type: 'image/svg+xml' }));
    if (savePreviewImg) savePreviewImg.src = savePreviewBlobUrl;
    const isExisting = Boolean(currentAssetId && !String(currentAssetId).startsWith('builtin-'));
    if (saveDesignNameInput) {
      saveDesignNameInput.value = currentAssetName || `Errl ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    }
    if (saveOverwriteBtn) {
      saveOverwriteBtn.hidden = !isExisting;
      saveOverwriteBtn.textContent = isExisting
        ? (currentAssetIsCloud ? `Update Cloud "${currentAssetName || 'Existing'}"` : `Update "${currentAssetName || 'Existing'}"`)
        : 'Update Existing';
    }
    if (saveNewBtn) {
      saveNewBtn.textContent = isExisting ? 'Save as New' : 'Save to Library';
    }
    if (saveDialogDest) {
      const api = getDesignerSessionApi();
      const user = api?.getCachedSessionSnapshot?.()?.user || null;
      const meta = pinAssetBridge.getLastMeta ? pinAssetBridge.getLastMeta() : null;
      if (user) {
        const countInfo = meta && meta.signedIn ? ` (${meta.cloudCount}/${meta.cloudLimit} used)` : '';
        saveDialogDest.innerHTML = `Destination: Browser Library + <strong>☁ Cloud Errls</strong> (@${user.username || 'account'})${countInfo}`;
      } else {
        saveDialogDest.innerHTML = 'Destination: Browser Design Library (<code>errl_designer_library_v1</code>)';
      }
    }
    if (typeof saveDialog.showModal === 'function') {
      if (!saveDialog.open) saveDialog.showModal();
    } else {
      saveDialog.setAttribute('open', '');
    }
    requestAnimationFrame(() => { saveDesignNameInput?.focus(); saveDesignNameInput?.select(); });
  }

  openLibraryBtn?.addEventListener('click', async ()=>{
    openLibraryModal();
    const signedIn = Boolean(pinAssetBridge.getLastMeta?.()?.signedIn);
    await refreshLibrary({ forceRefresh: !signedIn });
  });
  openCloudLibraryBtn?.addEventListener('click', async ()=>{
    activeLibraryFilter = 'cloud';
    openLibraryModal();
    await refreshLibrary({ forceRefresh: true });
  });
  libFilterTabs?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-lib-filter]');
    if (!btn) return;
    activeLibraryFilter = btn.dataset.libFilter || 'all';
    refreshLibrary();
  });
  helpShortcutsBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!shortcutsPopover) return;
    const nextHidden = !shortcutsPopover.hidden;
    shortcutsPopover.hidden = nextHidden;
    helpShortcutsBtn.setAttribute('aria-expanded', nextHidden ? 'false' : 'true');
  });
  closeShortcutsPopover?.addEventListener('click', () => {
    if (shortcutsPopover) shortcutsPopover.hidden = true;
    helpShortcutsBtn?.setAttribute('aria-expanded', 'false');
  });
  document.addEventListener('click', (e) => {
    if (shortcutsPopover && !shortcutsPopover.hidden && !shortcutsPopover.contains(e.target) && e.target !== helpShortcutsBtn) {
      shortcutsPopover.hidden = true;
      helpShortcutsBtn?.setAttribute('aria-expanded', 'false');
    }
  });
  libSaveCurrentBtn?.addEventListener('click', ()=>{
    closeLibraryModal();
    openSaveDesignModal();
  });
  closeLibraryBtn?.addEventListener('click', closeLibraryModal);
  libraryDialog?.addEventListener('click', (event)=>{ if (event.target === libraryDialog) closeLibraryModal(); });
  libraryDialog?.addEventListener('close', clearLibBlobUrls);

  saveDesignBtn?.addEventListener('click', openSaveDesignModal);
  closeSaveDialogBtn?.addEventListener('click', closeSaveModal);
  cancelSaveDialogBtn?.addEventListener('click', closeSaveModal);
  saveDialog?.addEventListener('click', (event)=>{ if (event.target === saveDialog) closeSaveModal(); });
  saveDialog?.addEventListener('close', ()=>{
    if (savePreviewBlobUrl) { try { URL.revokeObjectURL(savePreviewBlobUrl); } catch {} savePreviewBlobUrl = null; }
  });
  saveDesignForm?.addEventListener('submit', (event)=>{
    event.preventDefault();
    saveDesignToLibrary({ name: saveDesignNameInput?.value, overwrite: false });
  });
  saveOverwriteBtn?.addEventListener('click', ()=>{
    saveDesignToLibrary({ name: saveDesignNameInput?.value, overwrite: true });
  });

  updateLibraryCountBadge();

  const regionGs = {
    body:  document.getElementById('region-body'),
    face:  document.getElementById('region-face'),
    eyeL:  document.getElementById('region-eyeL'),
    eyeR:  document.getElementById('region-eyeR'),
    mouth: document.getElementById('region-mouth')
  };
  const regions = { body:null, face:null, eyeL:null, eyeR:null, mouth:null };

  const regionKeys = ['body','face','eyeL','eyeR','mouth'];
  const BASE_REGION_KEYS = regionKeys;
  const defTransform = () => ({ x: 0, y: 0, scale: 1, rotate: 0, flipX: 1, flipY: 1 });
  const baseBBoxes = {};
  let wholeCenter = { cx: 740, cy: 1023 };
  let hoveredPartKey = null;
  let copyCounter = 0;
  let partClipboard = [];
  let designerViewMode = 'full';

  const defaultRegionColors = {
    body: '#7b5cff',
    face: '#f8fafc',
    eyeL: '#0f172a',
    eyeR: '#0f172a',
    mouth: '#ef4444',
  };
  const STROKE_UNIT_SCALE = 3.5;
  function toSvgStrokeWidth(sliderVal){
    const n = Number(sliderVal);
    return String(Math.round((Number.isFinite(n) ? n : 6) * STROKE_UNIT_SCALE * 10) / 10);
  }
  function fromSvgStrokeWidth(rawVal, hadNonScaling, minVal, maxVal, fallback){
    const n = parseFloat(rawVal);
    if (!Number.isFinite(n) || n <= 0) return fallback;
    const sliderVal = hadNonScaling ? n : (n / STROKE_UNIT_SCALE);
    return Math.max(minVal, Math.min(maxVal, Math.round(sliderVal)));
  }
  function normalizeCloneStrokes(clone){
    clone.querySelectorAll('[vector-effect="non-scaling-stroke"]').forEach((el) => {
      const rawW = parseFloat(el.getAttribute('stroke-width'));
      if (Number.isFinite(rawW) && rawW > 0) {
        el.setAttribute('stroke-width', toSvgStrokeWidth(rawW));
      }
      el.removeAttribute('vector-effect');
    });
  }

  function defaultRegionFx(key){
    return {
      glowIntensity: 14,
      staticRoughness: key === 'face' ? 45 : key === 'mouth' ? 25 : 35,
      chromeReflectiveness: key === 'face' ? 60 : key === 'mouth' ? 35 : 50,
      gradientId: 'rainbow',
      gradientDirection: 'lr',
      imageUrl: null,
      strokeFinish: 'solid',
      strokeGradientId: 'rainbow',
      strokeGradientDirection: 'lr',
    };
  }

  const state = {
    selected: 'body',
    selectedRegions: ['body'],
    plating: '#0a0a0c',
    outlineW: 8,
    outlineFx: { finish: 'solid', gradientId: 'rainbow', gradientDirection: 'lr' },
    accessory: 'none',
    wholeFlip: { flipX: 1, flipY: 1 },
    transforms: {
      body: defTransform(),
      face: defTransform(),
      eyeL: defTransform(),
      eyeR: defTransform(),
      mouth: defTransform(),
    },
    extraParts: [],
    strokes: { body:'#0a0a0c', face:'#0a0a0c', eyeL:'#0a0a0c', eyeR:'#0a0a0c', mouth:'#0a0a0c' },
    wires: { body:6, face:6, eyeL:6, eyeR:6, mouth:6 },
    glitterGrads: { body:null, face:null, eyeL:null, eyeR:null, mouth:null },
    regions: {
      body:  { finish:'solid',  color:'#7b5cff', ...defaultRegionFx('body') },
      face:  { finish:'none',   color:'#ffffff', ...defaultRegionFx('face') },
      eyeL:  { finish:'solid',  color:'#000000', ...defaultRegionFx('eyeL') },
      eyeR:  { finish:'solid',  color:'#000000', ...defaultRegionFx('eyeR') },
      mouth: { finish:'solid',  color:'#000000', ...defaultRegionFx('mouth') }
    }
  };

  function isBaseRegion(key){ return BASE_REGION_KEYS.includes(key); }
  function findExtraPart(key){ return state.extraParts.find((p) => p.id === key) || null; }
  function getPartLabel(key){
    if (REGION_LABELS[key]) return REGION_LABELS[key];
    const ex = findExtraPart(key);
    return ex ? ex.label : String(key);
  }
  function getPartStyle(key){
    if (isBaseRegion(key)) return state.regions[key];
    const ex = findExtraPart(key);
    return ex || null;
  }
  function getPartStroke(key){
    if (isBaseRegion(key)) return state.strokes[key] || state.plating;
    const ex = findExtraPart(key);
    return (ex && ex.stroke) || state.plating;
  }
  function setPartStroke(key, color){
    if (isBaseRegion(key)) state.strokes[key] = color;
    else {
      const ex = findExtraPart(key);
      if (ex) ex.stroke = color;
    }
  }
  function getPartWire(key){
    if (isBaseRegion(key)) return state.wires[key] || 6;
    const ex = findExtraPart(key);
    return (ex && ex.wire) || 6;
  }
  function getPartGlitterGrad(key){
    if (isBaseRegion(key)) return state.glitterGrads[key] || null;
    const ex = findExtraPart(key);
    return (ex && ex.glitterGrad) || null;
  }
  function setPartGlitterGrad(key, grad){
    if (isBaseRegion(key)) state.glitterGrads[key] = grad;
    else {
      const ex = findExtraPart(key);
      if (ex) ex.glitterGrad = grad;
    }
  }
  function getPartTransform(key){
    if (isBaseRegion(key)) {
      if (!state.transforms[key]) state.transforms[key] = defTransform();
      return state.transforms[key];
    }
    const ex = findExtraPart(key);
    if (ex) {
      if (!ex.transform) ex.transform = defTransform();
      return ex.transform;
    }
    return defTransform();
  }
  function getPartGroup(key){
    if (isBaseRegion(key)) return regionGs[key];
    return document.getElementById(`region-${key}`);
  }
  function getPartElement(key){
    if (isBaseRegion(key)) return regions[key];
    const g = document.getElementById(`region-${key}`);
    return g ? findPaintable(g) : null;
  }
  function isPartVisibleInMode(key){
    const isFace = (typeof designerViewMode !== 'undefined' && designerViewMode === 'face');
    if (isBaseRegion(key)) return !(isFace && key === 'body');
    const ex = findExtraPart(key);
    if (!ex || ex.visible === false) return false;
    return !(isFace && ex.sourceRegion === 'body');
  }
  function visibleBaseKeys(){
    return (typeof designerViewMode !== 'undefined' && designerViewMode === 'face')
      ? ['face','eyeL','eyeR','mouth']
      : [...BASE_REGION_KEYS];
  }
  function visibleRegionKeys(){
    const isFace = (typeof designerViewMode !== 'undefined' && designerViewMode === 'face');
    const bases = visibleBaseKeys();
    const extras = state.extraParts
      .filter((p) => p.visible !== false && !(isFace && p.sourceRegion === 'body'))
      .map((p) => p.id);
    return [...bases, ...extras];
  }
  function roundNum(n){ return Math.round((Number(n) || 0) * 100) / 100; }
  function isIdentityTransform(t){
    if (!t) return true;
    return roundNum(t.x) === 0 && roundNum(t.y) === 0 &&
      roundNum(t.scale - 1) === 0 && roundNum(t.rotate) === 0 &&
      (Number(t.flipX) === -1 ? -1 : 1) === 1 &&
      (Number(t.flipY) === -1 ? -1 : 1) === 1;
  }
  function buildTransformString(t, cx, cy){
    if (!t || isIdentityTransform(t)) return '';
    const sx = (Number.isFinite(Number(t.scale)) ? Number(t.scale) : 1) * (Number(t.flipX) === -1 ? -1 : 1);
    const sy = (Number.isFinite(Number(t.scale)) ? Number(t.scale) : 1) * (Number(t.flipY) === -1 ? -1 : 1);
    return `translate(${roundNum(t.x)} ${roundNum(t.y)}) translate(${roundNum(cx)} ${roundNum(cy)}) rotate(${roundNum(t.rotate)}) scale(${roundNum(sx)} ${roundNum(sy)}) translate(${roundNum(-cx)} ${roundNum(-cy)})`;
  }
  function convertForumTransformToDesigner(st, bx, by){
    const tx = Number(st?.x) || 0;
    const ty = Number(st?.y) || 0;
    const sc = Number.isFinite(Number(st?.scale)) && Number(st.scale) > 0 ? Number(st.scale) : 1;
    const rot = Number(st?.rotation) || 0;
    const fx = Number(st?.flipX) === -1 ? -1 : 1;
    const fy = Number(st?.flipY) === -1 ? -1 : 1;
    const rad = (rot * Math.PI) / 180;
    const vx = bx - FORUM_FACE_CENTER.cx;
    const vy = by - FORUM_FACE_CENTER.cy;
    const rx = vx * Math.cos(rad) - vy * Math.sin(rad);
    const ry = vx * Math.sin(rad) + vy * Math.cos(rad);
    const dx = roundNum(rx * (sc * fx) + FORUM_FACE_CENTER.cx + tx - bx);
    const dy = roundNum(ry * (sc * fy) + FORUM_FACE_CENTER.cy + ty - by);
    return {
      x: dx,
      y: dy,
      scale: sc,
      rotate: roundNum((fx * fy) * rot),
      flipX: fx,
      flipY: fy,
    };
  }
  function convertDesignerTransformToForum(t, bx, by){
    const dx = Number(t?.x) || 0;
    const dy = Number(t?.y) || 0;
    const sc = Number.isFinite(Number(t?.scale)) && Number(t.scale) > 0 ? Number(t.scale) : 1;
    const fx = Number(t?.flipX) === -1 ? -1 : 1;
    const fy = Number(t?.flipY) === -1 ? -1 : 1;
    const rot = (fx * fy) * (Number(t?.rotate) || 0);
    const rad = (rot * Math.PI) / 180;
    const vx = bx - FORUM_FACE_CENTER.cx;
    const vy = by - FORUM_FACE_CENTER.cy;
    const rx = vx * Math.cos(rad) - vy * Math.sin(rad);
    const ry = vx * Math.sin(rad) + vy * Math.cos(rad);
    const tx = roundNum((bx + dx) - (rx * (sc * fx) + FORUM_FACE_CENTER.cx));
    const ty = roundNum((by + dy) - (ry * (sc * fy) + FORUM_FACE_CENTER.cy));
    return {
      x: tx,
      y: ty,
      scale: sc,
      rotation: roundNum(rot),
      flipX: fx,
      flipY: fy,
    };
  }
  function captureBaseBBox(key, el){
    if (!el || typeof el.getBBox !== 'function') return;
    const g = getPartGroup(key);
    const prevT = g ? g.getAttribute('transform') : null;
    if (g && prevT) g.removeAttribute('transform');
    try {
      const b = el.getBBox();
      if (b && b.width > 0 && b.height > 0 && Number.isFinite(b.x) && Number.isFinite(b.y)) {
        baseBBoxes[key] = { x: b.x, y: b.y, width: b.width, height: b.height, cx: b.x + b.width / 2, cy: b.y + b.height / 2 };
      }
    } catch (_) {}
    if (g && prevT) g.setAttribute('transform', prevT);
  }
  function computeWholeCenter(){
    const prevRootT = stageRoot ? stageRoot.getAttribute('transform') : null;
    if (stageRoot && prevRootT) stageRoot.removeAttribute('transform');
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const nodes = [...BASE_REGION_KEYS.map((k) => regions[k]), outline].filter(Boolean);
    nodes.forEach((n) => {
      try {
        const g = n === outline ? outline : n.closest('[id^="region-"]');
        const prevT = g ? g.getAttribute('transform') : null;
        if (g && prevT) g.removeAttribute('transform');
        const b = n.getBBox();
        if (g && prevT) g.setAttribute('transform', prevT);
        if (b && b.width > 0 && b.height > 0) {
          minX = Math.min(minX, b.x);
          minY = Math.min(minY, b.y);
          maxX = Math.max(maxX, b.x + b.width);
          maxY = Math.max(maxY, b.y + b.height);
        }
      } catch (_) {}
    });
    if (stageRoot && prevRootT) stageRoot.setAttribute('transform', prevRootT);
    if (Number.isFinite(minX) && Number.isFinite(maxX)) {
      wholeCenter = { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
    }
  }
  function applyPartTransform(key){
    const g = getPartGroup(key);
    if (!g) return;
    const el = getPartElement(key);
    if (!baseBBoxes[key] && el) captureBaseBBox(key, el);
    const box = baseBBoxes[key];
    const cx = box ? box.cx : wholeCenter.cx;
    const cy = box ? box.cy : wholeCenter.cy;
    const tStr = buildTransformString(getPartTransform(key), cx, cy);
    if (tStr) g.setAttribute('transform', tStr);
    else g.removeAttribute('transform');
    if (key === 'body' && outline) {
      if (tStr) outline.setAttribute('transform', tStr);
      else outline.removeAttribute('transform');
    }
  }
  function syncFlipButtons(){
    const fx = Number(state.wholeFlip?.flipX) === -1;
    const fy = Number(state.wholeFlip?.flipY) === -1;
    [stageFlipH, flipErrlHBtn].forEach((b) => { if (b) b.setAttribute('aria-pressed', fx ? 'true' : 'false'); });
    [stageFlipV, flipErrlVBtn].forEach((b) => { if (b) b.setAttribute('aria-pressed', fy ? 'true' : 'false'); });
  }
  function applyWholeFlip(){
    if (!stageRoot) return;
    const fx = Number(state.wholeFlip?.flipX) === -1 ? -1 : 1;
    const fy = Number(state.wholeFlip?.flipY) === -1 ? -1 : 1;
    if (fx === 1 && fy === 1) {
      stageRoot.removeAttribute('transform');
    } else {
      stageRoot.setAttribute('transform', `translate(${roundNum(wholeCenter.cx)} ${roundNum(wholeCenter.cy)}) scale(${fx} ${fy}) translate(${roundNum(-wholeCenter.cx)} ${roundNum(-wholeCenter.cy)})`);
    }
    syncFlipButtons();
    if (typeof designerViewMode !== 'undefined' && designerViewMode === 'face') {
      fitFaceViewTransformed();
    }
    renderSelectionOverlay();
  }
  function flipWholeErrl(axis){
    pushUndoHistory();
    if (axis === 'x') state.wholeFlip.flipX = state.wholeFlip.flipX === -1 ? 1 : -1;
    else state.wholeFlip.flipY = state.wholeFlip.flipY === -1 ? 1 : -1;
    applyWholeFlip();
    showToast(axis === 'x'
      ? (state.wholeFlip.flipX === -1 ? 'Errl flipped horizontally ↔' : 'Errl unflipped horizontally')
      : (state.wholeFlip.flipY === -1 ? 'Errl flipped vertically ↕' : 'Errl unflipped vertically'));
  }
  function syncTransformControls(){
    const key = state.selected || 'body';
    const t = getPartTransform(key);
    const pct = Math.round((Number.isFinite(Number(t.scale)) ? Number(t.scale) : 1) * 100);
    const rot = Math.round(Number(t.rotate) || 0);
    if (partScaleInput) partScaleInput.value = String(Math.max(25, Math.min(250, pct)));
    if (partScaleVal) partScaleVal.textContent = `${pct}%`;
    if (partRotateInput) partRotateInput.value = String(Math.max(-180, Math.min(180, rot)));
    if (partRotateVal) partRotateVal.textContent = `${rot}°`;
    const hasCopySelected = (state.selectedRegions || []).some((k) => !isBaseRegion(k));
    if (delPartBtn) delPartBtn.disabled = !hasCopySelected;
    const fx = Number(t.flipX) === -1;
    const fy = Number(t.flipY) === -1;
    [flipPartHBtn, panelFlipPartH].forEach((b) => { if (b) { b.classList.toggle('active', fx); b.setAttribute('aria-pressed', fx ? 'true' : 'false'); } });
    [flipPartVBtn, panelFlipPartV].forEach((b) => { if (b) { b.classList.toggle('active', fy); b.setAttribute('aria-pressed', fy ? 'true' : 'false'); } });
  }
  function flipSelectedParts(axis){
    const keys = targetsFor(state.selected);
    if (!keys.length) return;
    pushUndoHistory();
    keys.forEach((k) => {
      const t = getPartTransform(k);
      if (axis === 'x') t.flipX = t.flipX === -1 ? 1 : -1;
      else t.flipY = t.flipY === -1 ? 1 : -1;
      applyPartTransform(k);
    });
    syncTransformControls();
    renderSelectionOverlay();
    showToast(`Flipped ${formatSelectionBadge(keys)} ${axis === 'x' ? '↔' : '↕'}`);
  }
  function resetPartTransforms(keys){
    const list = (keys && keys.length ? keys : targetsFor(state.selected));
    if (!list.length) return;
    pushUndoHistory();
    list.forEach((k) => {
      if (isBaseRegion(k)) state.transforms[k] = defTransform();
      else {
        const ex = findExtraPart(k);
        if (ex) ex.transform = defTransform();
      }
      applyPartTransform(k);
    });
    syncTransformControls();
    renderSelectionOverlay();
    showToast(`Reset ${formatSelectionBadge(list)} transform`);
  }

  function applyOutlineWidth(sliderVal){
    const v = Math.max(2, Math.min(20, Math.round(Number(sliderVal) || 8)));
    state.outlineW = v;
    if (outlineW) outlineW.value = String(v);
    if (outlineWNum) outlineWNum.value = String(v);
    if (outline) {
      outline.removeAttribute('vector-effect');
      outline.setAttribute('stroke-width', toSvgStrokeWidth(v));
    }
  }
  function applyRegionStrokeWidth(regionKey, sliderVal){
    const v = Math.max(2, Math.min(16, Math.round(Number(sliderVal) || 6)));
    if (isBaseRegion(regionKey)) {
      state.wires[regionKey] = v;
    } else {
      const ex = findExtraPart(regionKey);
      if (ex) ex.wire = v;
    }
    const el = getPartElement(regionKey);
    if (el) {
      el.removeAttribute('vector-effect');
      el.setAttribute('stroke-width', toSvgStrokeWidth(v));
    }
    const g = getPartGroup(regionKey);
    const ov = g && g.querySelector('path[data-stroke-overlay="1"]');
    if (ov) ov.setAttribute('stroke-width', toSvgStrokeWidth(v));
    if (regionKey === state.selected) {
      if (wireW) wireW.value = String(v);
      if (wireWNum) wireWNum.value = String(v);
    }
  }

  function targetsFor(region){
    if (region === 'all') return visibleRegionKeys();
    if (Array.isArray(state.selectedRegions) && state.selectedRegions.length) {
      return [...state.selectedRegions];
    }
    return [region || state.selected || 'body'];
  }

  function syncDynamicDefsForStage(){
    const fx = getDesignerFxApi();
    if (!fx || !fx.syncDynamicDefs) return;
    const parts = [];
    BASE_REGION_KEYS.forEach((k) => {
      parts.push({ key: k, ...(state.regions[k] || {}) });
    });
    state.extraParts.forEach((p) => {
      parts.push({ key: p.id, ...p });
    });
    if (state.outlineFx) {
      parts.push({
        key: 'outer-outline',
        finish: 'none',
        strokeFinish: state.outlineFx.finish || 'solid',
        strokeGradientId: state.outlineFx.gradientId || 'rainbow',
        strokeGradientDirection: state.outlineFx.gradientDirection || 'lr',
        glowIntensity: 14,
        staticRoughness: 45,
        chromeReflectiveness: 60,
      });
    }
    fx.syncDynamicDefs(svgEl, parts);
  }

  function applyOutlineFx(){
    if (!outline) return;
    const fx = getDesignerFxApi();
    const oFx = state.outlineFx || { finish: 'solid', gradientId: 'rainbow', gradientDirection: 'lr' };
    syncDynamicDefsForStage();
    if (oFx.finish === 'gradient' && fx) {
      outline.setAttribute('stroke', fx.resolveGradientUrl(oFx.gradientId, oFx.gradientDirection));
    } else {
      outline.setAttribute('stroke', state.plating);
    }
    const fUrl = fx ? fx.resolveFilterUrl('outer-outline', oFx.finish, oFx.gradientId) : '';
    if (fUrl) outline.setAttribute('filter', fUrl);
    else outline.removeAttribute('filter');
  }

  function applyFinishTo(el, finish, color, regionKey){
    if(!el) return;
    const fx = getDesignerFxApi();
    const st = regionKey ? getPartStyle(regionKey) : null;
    const safeKey = fx ? fx.sanitizeIdPart(regionKey || 'part') : String(regionKey || 'part');
    el.removeAttribute('filter');
    if (regionKey && finish !== 'glitter' && window.removeGlitter) {
      window.removeGlitter('region-' + regionKey);
    }
    if(finish==='none'){
      el.setAttribute('fill','none');
    } else if (finish === 'image' && st && st.imageUrl) {
      el.setAttribute('fill', `url(#img-fill-${safeKey})`);
    } else if (finish === 'gradient' && fx) {
      const gradId = st?.gradientId || 'rainbow';
      const gradDir = st?.gradientDirection || 'lr';
      el.setAttribute('fill', fx.resolveGradientUrl(gradId, gradDir));
      const cFilter = fx.resolveFilterUrl(regionKey, 'gradient', gradId);
      if (cFilter) el.setAttribute('filter', cFilter);
    } else {
      el.setAttribute('fill', color);
      if (finish === 'glow') {
        const gUrl = fx ? fx.resolveFilterUrl(regionKey, 'glow') : 'url(#gitd)';
        el.setAttribute('filter', gUrl || 'url(#gitd)');
      } else if (finish === 'static') {
        const sUrl = fx ? fx.resolveFilterUrl(regionKey, 'static') : '';
        if (sUrl) el.setAttribute('filter', sUrl);
      } else if (finish === 'glitter') {
        el.setAttribute('filter', fx ? 'url(#glitter-fx)' : 'url(#glitterSparkle)');
        const grad = regionKey ? getPartGlitterGrad(regionKey) : null;
        if (regionKey && grad && window.applyGlitter) {
          window.applyGlitter('region-' + regionKey, grad, 'glitterOverlay');
        }
      }
    }

    // Handle independent stroke finish via sibling overlay path so fill + stroke filters never collide
    if (!regionKey) return;
    const g = getPartGroup(regionKey);
    if (!g) return;
    const existingOverlay = g.querySelector('path[data-stroke-overlay="1"]');
    const strokeFinish = (st && st.strokeFinish) || 'solid';
    const baseStrokeColor = getPartStroke(regionKey) || state.plating;
    const strokeWAttr = toSvgStrokeWidth(getPartWire(regionKey));
    if (strokeFinish === 'solid' || !fx) {
      if (existingOverlay) existingOverlay.remove();
      el.setAttribute('stroke', baseStrokeColor);
      el.setAttribute('stroke-width', strokeWAttr);
    } else {
      el.setAttribute('stroke', 'none');
      let ov = existingOverlay;
      if (!ov) {
        ov = document.createElementNS(SVG_NS, 'path');
        ov.setAttribute('data-stroke-overlay', '1');
        ov.setAttribute('fill', 'none');
        ov.setAttribute('pointer-events', 'none');
        ov.setAttribute('stroke-linejoin', 'round');
        ov.setAttribute('stroke-linecap', 'round');
        g.appendChild(ov);
      }
      const dAttr = el.getAttribute('d') || '';
      ov.setAttribute('d', dAttr);
      ov.setAttribute('stroke-width', strokeWAttr);
      const sGradId = st?.strokeGradientId || 'rainbow';
      const sGradDir = st?.strokeGradientDirection || 'lr';
      if (strokeFinish === 'gradient') {
        ov.setAttribute('stroke', fx.resolveGradientUrl(sGradId, sGradDir));
      } else {
        ov.setAttribute('stroke', baseStrokeColor);
      }
      const sFilter = fx.resolveFilterUrl(regionKey, strokeFinish, sGradId);
      if (sFilter) ov.setAttribute('filter', sFilter);
      else ov.removeAttribute('filter');
    }
  }

  function applyPaint(region){
    syncDynamicDefsForStage();
    const st = getPartStyle(region);
    const el = getPartElement(region);
    if (!st || !el) return;
    applyFinishTo(el, st.finish, st.color, region);
  }

  function applyAll(){
    syncDynamicDefsForStage();
    BASE_REGION_KEYS.forEach((k) => {
      const st = getPartStyle(k);
      const el = getPartElement(k);
      if (st && el) applyFinishTo(el, st.finish, st.color, k);
    });
    state.extraParts.forEach((p) => {
      const el = getPartElement(p.id);
      if (el) applyFinishTo(el, p.finish, p.color, p.id);
    });
    applyOutlineFx();
    const fx = getDesignerFxApi();
    if (fx && fx.renderAccessoryLayer) {
      fx.renderAccessoryLayer(svgEl, ACCESSORIES_ENABLED ? (state.accessory || 'none') : 'none');
    }
    updateBubbleFills();
  }

  function setRegionColor(region, color){
    targetsFor(region).forEach(r=>{
      const st = getPartStyle(r);
      if (!st) return;
      st.color = color;
      if (st.finish === 'none') st.finish = 'solid';
      applyPaint(r);
    });
    updateBubbleFills();
    renderPiecesTracker();
  }

  function isLightHex(hex){
    const h = String(hex || '').replace('#', '');
    if (h.length !== 6) return false;
    const r = parseInt(h.slice(0,2), 16);
    const g = parseInt(h.slice(2,4), 16);
    const b = parseInt(h.slice(4,6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 160;
  }

  function syncPlatingSwatchSelection(color){
    if (!platingSwatches) return;
    const norm = String(color || '').toLowerCase();
    platingSwatches.querySelectorAll('.swatch--plating').forEach(sw => {
      sw.classList.toggle('selected', String(sw.dataset.stroke || '').toLowerCase() === norm);
    });
    if (outlineColorWheel && /^#[0-9a-f]{6}$/i.test(norm)) outlineColorWheel.value = norm;
    if (outlineColorHex && /^#[0-9a-f]{6}$/i.test(norm)) outlineColorHex.textContent = norm.toUpperCase();
  }

  function setAllPlating(color){
    state.plating = color;
    outline.setAttribute('stroke', color);
    BASE_REGION_KEYS.forEach((k)=>{
      state.strokes[k] = color;
      const g = regionGs[k];
      if (g) g.querySelectorAll('*').forEach(el=>{ el.setAttribute('stroke', color); });
    });
    state.extraParts.forEach((p)=>{
      p.stroke = color;
      const g = getPartGroup(p.id);
      if (g) g.querySelectorAll('*').forEach(el=>{ el.setAttribute('stroke', color); });
    });
    applyOutlineFx();
    syncPlatingSwatchSelection(color);
  }

  function setPlating(color){
    const targets = targetsFor(state.selected);
    targets.forEach((k)=>{
      setPartStroke(k, color);
      const st = getPartStyle(k);
      if (st && st.strokeFinish === 'gradient') st.strokeFinish = 'solid';
      applyPaint(k);
    });
    if (state.selected === 'all' || targets.includes('body')) {
      state.plating = color;
      if (state.outlineFx && state.outlineFx.finish === 'gradient') state.outlineFx.finish = 'solid';
      applyOutlineFx();
    }
    syncPlatingSwatchSelection(color);
    syncFxControlsFor(state.selected || 'body');
  }

  function updateBubbleFills(){
    document.querySelectorAll('.bubble').forEach(b=>{
      const r = b.dataset.region;
      const key = (r==='all') ? 'body' : r;
      const st = state.regions[key];
      const hasFill = Boolean(st && st.finish !== 'none' && st.color);
      const swatch = hasFill ? st.color : 'var(--chip)';
      b.style.background = swatch;
      b.style.color = hasFill && isLightHex(st.color) ? '#0a1020' : '#f4f8ff';
      b.style.borderColor = hasFill ? 'rgba(255,255,255,0.28)' : 'rgba(180,200,235,0.28)';
    });
  }

  function updateGlitterUiFor(key){
    const sec = document.getElementById('glitterStyleSection');
    const gbox = document.getElementById('glitterChips');
    const st = getPartStyle(key);
    const isGlit = st?.finish === 'glitter';
    if (sec) sec.style.display = isGlit ? 'block' : 'none';
    if (gbox) {
      gbox.style.display = isGlit ? 'grid' : 'none';
      const activeGrad = getPartGlitterGrad(key);
      gbox.querySelectorAll('.finish').forEach(n => {
        n.classList.toggle('active', Boolean(activeGrad && n.dataset.grad === activeGrad));
      });
    }
  }

  function formatSelectionBadge(list){
    const vis = visibleRegionKeys();
    if (list.length === vis.length && vis.length > 1) return `All (${list.length})`;
    if (list.length === 1) return getPartLabel(list[0]);
    if (list.length === 3 && ['eyeL','eyeR','mouth'].every(k => list.includes(k))) return 'Eyes + Mouth';
    if (list.length <= 2) return list.map(k => getPartLabel(k)).join(' + ');
    return `${list.length} pieces`;
  }

  function getElementBoxInSvgCoords(el){
    if (!el || typeof el.getBBox !== 'function') return null;
    try {
      const b = el.getBBox();
      if (!b || !Number.isFinite(b.x) || !Number.isFinite(b.y) || (b.width === 0 && b.height === 0)) return null;
      const svgCtm = svgEl.getCTM && svgEl.getCTM();
      const elCtm = el.getCTM && el.getCTM();
      if (svgCtm && elCtm && typeof DOMMatrix !== 'undefined' && typeof svgEl.createSVGPoint === 'function') {
        const m = svgCtm.inverse().multiply(elCtm);
        const corners = [
          [b.x, b.y],
          [b.x + b.width, b.y],
          [b.x, b.y + b.height],
          [b.x + b.width, b.y + b.height],
        ];
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        corners.forEach(([cx, cy]) => {
          const pt = svgEl.createSVGPoint();
          pt.x = cx; pt.y = cy;
          const tp = pt.matrixTransform(m);
          if (Number.isFinite(tp.x) && Number.isFinite(tp.y)) {
            minX = Math.min(minX, tp.x);
            minY = Math.min(minY, tp.y);
            maxX = Math.max(maxX, tp.x);
            maxY = Math.max(maxY, tp.y);
          }
        });
        if (Number.isFinite(minX) && Number.isFinite(maxX)) {
          return { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) };
        }
      }
      return { x: b.x, y: b.y, width: Math.max(1, b.width), height: Math.max(1, b.height) };
    } catch (_) {
      return null;
    }
  }

  function renderSelectionOverlay(){
    if (!selectionOverlay) return;
    selectionOverlay.innerHTML = '';
    const refSpan = Math.max(vb.w, vb.h, 300);
    const pad = refSpan * 0.008;
    const handleR = refSpan * 0.0068;
    const fontSize = refSpan * 0.0175;
    const badgeH = fontSize * 1.45;
    const badgePadX = fontSize * 0.55;

    const sel = Array.isArray(state.selectedRegions) ? state.selectedRegions : [];

    // Subtle hover outline for unselected part under pointer
    if (hoveredPartKey && !sel.includes(hoveredPartKey) && isPartVisibleInMode(hoveredPartKey)) {
      const hEl = getPartElement(hoveredPartKey);
      const hBox = getElementBoxInSvgCoords(hEl);
      if (hBox) {
        const r = document.createElementNS(SVG_NS, 'rect');
        r.setAttribute('x', String(hBox.x - pad));
        r.setAttribute('y', String(hBox.y - pad));
        r.setAttribute('width', String(hBox.width + pad * 2));
        r.setAttribute('height', String(hBox.height + pad * 2));
        r.setAttribute('rx', String(refSpan * 0.006));
        r.setAttribute('fill', 'none');
        r.setAttribute('stroke', 'rgba(158, 242, 255, 0.58)');
        r.setAttribute('stroke-width', '1.5');
        r.setAttribute('stroke-dasharray', '5 5');
        r.setAttribute('vector-effect', 'non-scaling-stroke');
        r.setAttribute('data-hover-box', hoveredPartKey);
        selectionOverlay.appendChild(r);
      }
    }

    sel.forEach((key) => {
      if (!isPartVisibleInMode(key)) return;
      const el = getPartElement(key);
      const box = getElementBoxInSvgCoords(el);
      if (!box) return;
      const isPrimary = key === state.selected;
      const color = isPrimary ? '#34e1ff' : '#ff5cf4';
      const x = box.x - pad;
      const y = box.y - pad;
      const w = box.width + pad * 2;
      const h = box.height + pad * 2;

      const backRect = document.createElementNS(SVG_NS, 'rect');
      backRect.setAttribute('x', String(x));
      backRect.setAttribute('y', String(y));
      backRect.setAttribute('width', String(w));
      backRect.setAttribute('height', String(h));
      backRect.setAttribute('rx', String(refSpan * 0.006));
      backRect.setAttribute('fill', 'none');
      backRect.setAttribute('stroke', 'rgba(5, 10, 22, 0.85)');
      backRect.setAttribute('stroke-width', '4');
      backRect.setAttribute('vector-effect', 'non-scaling-stroke');
      selectionOverlay.appendChild(backRect);

      const mainRect = document.createElementNS(SVG_NS, 'rect');
      mainRect.setAttribute('x', String(x));
      mainRect.setAttribute('y', String(y));
      mainRect.setAttribute('width', String(w));
      mainRect.setAttribute('height', String(h));
      mainRect.setAttribute('rx', String(refSpan * 0.006));
      mainRect.setAttribute('fill', 'none');
      mainRect.setAttribute('stroke', color);
      mainRect.setAttribute('stroke-width', '2');
      mainRect.setAttribute('stroke-dasharray', '7 5');
      mainRect.setAttribute('vector-effect', 'non-scaling-stroke');
      mainRect.setAttribute('data-selection-box', key);
      selectionOverlay.appendChild(mainRect);

      [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach(([hx, hy]) => {
        const dot = document.createElementNS(SVG_NS, 'circle');
        dot.setAttribute('cx', String(hx));
        dot.setAttribute('cy', String(hy));
        dot.setAttribute('r', String(handleR));
        dot.setAttribute('fill', '#0b1222');
        dot.setAttribute('stroke', color);
        dot.setAttribute('stroke-width', '2');
        dot.setAttribute('vector-effect', 'non-scaling-stroke');
        selectionOverlay.appendChild(dot);
      });

      const label = getPartLabel(key);
      const badgeW = Math.max(fontSize * 2.4, label.length * fontSize * 0.62 + badgePadX * 2);
      const badgeY = (y - badgeH - refSpan * 0.004 < vb.y + refSpan * 0.005) ? y + refSpan * 0.004 : y - badgeH - refSpan * 0.004;
      const badgeRect = document.createElementNS(SVG_NS, 'rect');
      badgeRect.setAttribute('x', String(x));
      badgeRect.setAttribute('y', String(badgeY));
      badgeRect.setAttribute('width', String(badgeW));
      badgeRect.setAttribute('height', String(badgeH));
      badgeRect.setAttribute('rx', String(badgeH / 2));
      badgeRect.setAttribute('fill', 'rgba(8, 14, 28, 0.92)');
      badgeRect.setAttribute('stroke', color);
      badgeRect.setAttribute('stroke-width', '1.4');
      badgeRect.setAttribute('vector-effect', 'non-scaling-stroke');
      selectionOverlay.appendChild(badgeRect);

      const badgeText = document.createElementNS(SVG_NS, 'text');
      badgeText.setAttribute('x', String(x + badgeW / 2));
      badgeText.setAttribute('y', String(badgeY + badgeH * 0.68));
      badgeText.setAttribute('text-anchor', 'middle');
      badgeText.setAttribute('fill', '#f4faff');
      badgeText.setAttribute('font-size', String(fontSize));
      badgeText.setAttribute('font-weight', '700');
      badgeText.setAttribute('font-family', 'Inter, system-ui, sans-serif');
      badgeText.textContent = label;
      selectionOverlay.appendChild(badgeText);
    });
  }

  function renderExtraParts(){
    if (!extrasGroup) return;
    // Remove stale extra glitter overlays
    document.querySelectorAll('#glitter-layer use').forEach((u) => {
      const id = u.getAttribute('id') || '';
      if (id.startsWith('glitter-region-copy-')) {
        const partId = id.replace(/^glitter-region-/, '');
        if (!state.extraParts.some((p) => p.id === partId)) u.remove();
      }
    });
    extrasGroup.innerHTML = '';
    const isFace = (typeof designerViewMode !== 'undefined' && designerViewMode === 'face');
    state.extraParts.forEach((part) => {
      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('id', `region-${part.id}`);
      g.setAttribute('data-part-key', part.id);
      g.setAttribute('data-source-region', part.sourceRegion || 'eyeL');
      const hiddenByMode = isFace && part.sourceRegion === 'body';
      if (part.visible === false || hiddenByMode) g.style.display = 'none';
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', part.d || '');
      p.setAttribute('data-part-key', part.id);
      p.setAttribute('stroke', part.stroke || state.plating);
      p.setAttribute('stroke-width', toSvgStrokeWidth(part.wire || 6));
      p.setAttribute('stroke-linejoin', 'round');
      p.setAttribute('stroke-linecap', 'round');
      p.style.cursor = 'pointer';
      g.appendChild(p);
      extrasGroup.appendChild(g);
      attachRegionInteractions(part.id, p);
      captureBaseBBox(part.id, p);
      applyPaint(part.id);
      applyPartTransform(part.id);
      const glitEl = document.getElementById(`glitter-region-${part.id}`);
      if (glitEl) glitEl.style.display = (part.visible === false || hiddenByMode) ? 'none' : '';
    });
    renderSelectionOverlay();
  }

  function renderPiecesTracker(){
    const isFace = (typeof designerViewMode !== 'undefined' && designerViewMode === 'face');
    const extrasVisible = state.extraParts.filter((p) => !(isFace && p.sourceRegion === 'body'));
    const bases = visibleBaseKeys();
    const totalCount = bases.length + extrasVisible.length;
    if (piecesCountBadge) piecesCountBadge.textContent = String(totalCount);

    if (extraPartsBar && extraPartsRow && extraPartsCount) {
      extraPartsBar.hidden = extrasVisible.length === 0;
      extraPartsCount.textContent = String(extrasVisible.length);
      extraPartsRow.innerHTML = '';
      extrasVisible.forEach((p) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'extra-part-chip';
        if ((state.selectedRegions || []).includes(p.id)) chip.classList.add('active');
        chip.dataset.partKey = p.id;
        chip.title = `${p.label} (Shift/⌘-click to multi-select)`;
        const dot = document.createElement('span');
        dot.className = 'extra-part-chip__dot';
        dot.style.background = p.finish === 'none' ? 'transparent' : (p.color || '#7b5cff');
        const txt = document.createElement('span');
        txt.textContent = p.label;
        chip.appendChild(dot);
        chip.appendChild(txt);
        chip.addEventListener('click', (e) => {
          if (e.shiftKey || e.metaKey || e.ctrlKey || multiSelectMode) toggleRegionInSelection(p.id);
          else selectRegion(p.id);
        });
        chip.addEventListener('pointerenter', () => { hoveredPartKey = p.id; renderSelectionOverlay(); });
        chip.addEventListener('pointerleave', () => { if (hoveredPartKey === p.id) { hoveredPartKey = null; renderSelectionOverlay(); } });
        extraPartsRow.appendChild(chip);
      });
    }

    if (!piecesTrackerList) return;
    piecesTrackerList.innerHTML = '';
    const orderedKeys = [
      ...extrasVisible.slice().reverse().map((p) => p.id),
      ...bases.slice().reverse(),
    ];
    orderedKeys.forEach((key) => {
      const isBase = isBaseRegion(key);
      const ex = isBase ? null : findExtraPart(key);
      const st = getPartStyle(key);
      const row = document.createElement('div');
      row.className = 'piece-row';
      row.setAttribute('role', 'listitem');
      row.dataset.partKey = key;
      if ((state.selectedRegions || []).includes(key)) row.classList.add('active');
      if (ex && ex.visible === false) row.classList.add('is-hidden');

      const sw = document.createElement('span');
      sw.className = 'piece-row__swatch';
      sw.style.background = st && st.finish !== 'none' ? (st.color || '#7b5cff') : 'transparent';

      const info = document.createElement('div');
      info.className = 'piece-row__info';
      const name = document.createElement('span');
      name.className = 'piece-row__name';
      name.textContent = getPartLabel(key);
      const tag = document.createElement('span');
      tag.className = `piece-row__tag${isBase ? '' : ' piece-row__tag--copy'}`;
      tag.textContent = isBase ? 'Base' : 'Copy';
      info.appendChild(name);
      info.appendChild(tag);

      const actions = document.createElement('div');
      actions.className = 'piece-row__actions';

      if (!isBase && ex) {
        const idx = state.extraParts.findIndex((p) => p.id === key);
        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'piece-row__btn';
        upBtn.textContent = '↑';
        upBtn.title = 'Bring forward';
        upBtn.disabled = idx >= state.extraParts.length - 1;
        upBtn.addEventListener('click', (e) => { e.stopPropagation(); moveExtraPartOrder(key, 1); });
        actions.appendChild(upBtn);

        const dnBtn = document.createElement('button');
        dnBtn.type = 'button';
        dnBtn.className = 'piece-row__btn';
        dnBtn.textContent = '↓';
        dnBtn.title = 'Send backward';
        dnBtn.disabled = idx <= 0;
        dnBtn.addEventListener('click', (e) => { e.stopPropagation(); moveExtraPartOrder(key, -1); });
        actions.appendChild(dnBtn);

        const visBtn = document.createElement('button');
        visBtn.type = 'button';
        visBtn.className = 'piece-row__btn';
        visBtn.textContent = ex.visible === false ? '⊘' : '👁';
        visBtn.title = ex.visible === false ? 'Show piece' : 'Hide piece';
        visBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleExtraPartVisibility(key); });
        actions.appendChild(visBtn);
      }

      const dupBtn = document.createElement('button');
      dupBtn.type = 'button';
      dupBtn.className = 'piece-row__btn';
      dupBtn.textContent = '⧉';
      dupBtn.title = `Duplicate ${getPartLabel(key)}`;
      dupBtn.addEventListener('click', (e) => { e.stopPropagation(); duplicateParts([key]); });
      actions.appendChild(dupBtn);

      if (!isBase) {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'piece-row__btn piece-row__btn--del';
        delBtn.textContent = '✕';
        delBtn.title = `Delete ${getPartLabel(key)}`;
        delBtn.addEventListener('click', (e) => { e.stopPropagation(); deleteExtraParts([key]); });
        actions.appendChild(delBtn);
      }

      row.appendChild(sw);
      row.appendChild(info);
      row.appendChild(actions);
      row.addEventListener('click', (e) => {
        if (e.shiftKey || e.metaKey || e.ctrlKey || multiSelectMode) toggleRegionInSelection(key);
        else selectRegion(key);
      });
      row.addEventListener('pointerenter', () => { hoveredPartKey = key; renderSelectionOverlay(); });
      row.addEventListener('pointerleave', () => { if (hoveredPartKey === key) { hoveredPartKey = null; renderSelectionOverlay(); } });
      piecesTrackerList.appendChild(row);
    });
  }

  function makeNextLabel(sourceRegion){
    const baseName = REGION_LABELS[sourceRegion] || sourceRegion;
    const existingCount = state.extraParts.filter((p) => p.sourceRegion === sourceRegion).length;
    return `${baseName} #${existingCount + 2}`;
  }

  function duplicateParts(keysToDup){
    const srcKeys = (Array.isArray(keysToDup) && keysToDup.length ? keysToDup : targetsFor(state.selected))
      .filter((k) => Boolean(getPartElement(k)));
    if (!srcKeys.length) return;
    pushUndoHistory();
    const createdIds = [];
    srcKeys.forEach((key) => {
      const el = getPartElement(key);
      const d = el && el.getAttribute('d');
      if (!d) return;
      const exSrc = isBaseRegion(key) ? null : findExtraPart(key);
      const sourceRegion = isBaseRegion(key) ? key : (exSrc.sourceRegion || 'eyeL');
      const st = getPartStyle(key);
      const srcT = getPartTransform(key);
      const id = `copy-${sourceRegion}-${++copyCounter}-${Date.now().toString(36).slice(-3)}`;
      const part = {
        id,
        sourceRegion,
        label: makeNextLabel(sourceRegion),
        d,
        visible: true,
        finish: st ? st.finish : 'solid',
        color: st ? st.color : '#7b5cff',
        stroke: getPartStroke(key),
        wire: getPartWire(key),
        glitterGrad: getPartGlitterGrad(key),
        glowIntensity: st?.glowIntensity ?? 14,
        staticRoughness: st?.staticRoughness ?? 35,
        chromeReflectiveness: st?.chromeReflectiveness ?? 50,
        gradientId: st?.gradientId || 'rainbow',
        gradientDirection: st?.gradientDirection || 'lr',
        imageUrl: st?.imageUrl || null,
        strokeFinish: st?.strokeFinish || 'solid',
        strokeGradientId: st?.strokeGradientId || 'rainbow',
        strokeGradientDirection: st?.strokeGradientDirection || 'lr',
        transform: {
          x: roundNum((srcT.x || 0) + 42),
          y: roundNum((srcT.y || 0) + 32),
          scale: srcT.scale || 1,
          rotate: srcT.rotate || 0,
          flipX: srcT.flipX === -1 ? -1 : 1,
          flipY: srcT.flipY === -1 ? -1 : 1,
        },
      };
      state.extraParts.push(part);
      createdIds.push(id);
    });
    if (!createdIds.length) return;
    renderExtraParts();
    setSelectedRegions(createdIds, createdIds[createdIds.length - 1]);
    renderPiecesTracker();
    showToast(`Copied ${createdIds.length === 1 ? `"${getPartLabel(createdIds[0])}"` : `${createdIds.length} pieces`} (drag or nudge to move)`);
  }

  function deleteExtraParts(keysToDel){
    const targets = (Array.isArray(keysToDel) && keysToDel.length ? keysToDel : state.selectedRegions)
      .filter((k) => !isBaseRegion(k) && findExtraPart(k));
    if (!targets.length) {
      showToast('Base parts can’t be deleted — set Finish to Metal/none to hide.');
      return;
    }
    pushUndoHistory();
    targets.forEach((id) => {
      if (window.removeGlitter) window.removeGlitter(`region-${id}`);
    });
    state.extraParts = state.extraParts.filter((p) => !targets.includes(p.id));
    renderExtraParts();
    const remaining = (state.selectedRegions || []).filter((k) => !targets.includes(k) && (isBaseRegion(k) || findExtraPart(k)));
    setSelectedRegions(remaining.length ? remaining : [visibleBaseKeys()[0]]);
    renderPiecesTracker();
    showToast(`Deleted ${targets.length === 1 ? 'copied piece' : `${targets.length} copied pieces`}`);
  }

  function moveExtraPartOrder(id, delta){
    const idx = state.extraParts.findIndex((p) => p.id === id);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= state.extraParts.length) return;
    pushUndoHistory();
    const tmp = state.extraParts[idx];
    state.extraParts[idx] = state.extraParts[nextIdx];
    state.extraParts[nextIdx] = tmp;
    renderExtraParts();
    renderPiecesTracker();
  }

  function toggleExtraPartVisibility(id){
    const ex = findExtraPart(id);
    if (!ex) return;
    pushUndoHistory();
    ex.visible = ex.visible === false ? true : false;
    renderExtraParts();
    renderPiecesTracker();
  }

  function setSelectedRegions(list, primaryKey){
    const vis = visibleRegionKeys();
    const deduped = [];
    (Array.isArray(list) ? list : [list]).forEach((k) => {
      if ((vis.includes(k) || findExtraPart(k)) && !deduped.includes(k)) deduped.push(k);
    });
    const next = deduped.length ? deduped : [vis[0]];
    state.selectedRegions = next;
    const key = (primaryKey && next.includes(primaryKey)) ? primaryKey : next[next.length - 1];
    state.selected = key;

    document.querySelectorAll('.bubble').forEach(b => {
      const isAct = next.includes(b.dataset.region);
      b.classList.toggle('active', isAct);
      b.setAttribute('aria-pressed', isAct ? 'true' : 'false');
    });
    const baseVis = visibleBaseKeys();
    const isAll = vis.length > 0 && vis.every(k => next.includes(k));
    const isFeatures = next.length === 3 && ['eyeL','eyeR','mouth'].every(k => next.includes(k));
    if (selectAllRegionsBtn) {
      selectAllRegionsBtn.classList.toggle('active', isAll);
      selectAllRegionsBtn.setAttribute('aria-pressed', isAll ? 'true' : 'false');
    }
    if (selectFeaturesBtn) {
      selectFeaturesBtn.classList.toggle('active', isFeatures);
      selectFeaturesBtn.setAttribute('aria-pressed', isFeatures ? 'true' : 'false');
    }
    if (editingRegionBadge) {
      editingRegionBadge.textContent = formatSelectionBadge(next);
      editingRegionBadge.title = 'Editing: ' + next.map(k => getPartLabel(k)).join(', ');
    }

    const st = getPartStyle(key) || state.regions[baseVis[0]];
    finishRow.querySelectorAll('.finish').forEach(n=> n.classList.toggle('active', Boolean(st && n.dataset.finish===st.finish)));
    ctxFinishRow.querySelectorAll('.finish').forEach(n=> n.classList.toggle('active', Boolean(st && n.dataset.finish===st.finish)));
    updateGlitterUiFor(key);
    syncFxControlsFor(key);
    const nextCol = (st && st.color) || '#7b5cff';
    wheel.value = nextCol;
    const wh = document.getElementById('wheelHex');
    if (wh) wh.textContent = nextCol.toUpperCase();
    const curWire = getPartWire(key);
    wireW.value = curWire;
    if (wireWNum) wireWNum.value = String(curWire);
    if (outlineWNum) outlineWNum.value = String(state.outlineW || 8);
    syncPlatingSwatchSelection(getPartStroke(key));
    syncTransformControls();
    renderPiecesTracker();
    renderSelectionOverlay();
  }

  function selectRegion(region){
    if (region === 'all') {
      setSelectedRegions(visibleRegionKeys(), visibleRegionKeys()[0]);
    } else {
      setSelectedRegions([region], region);
    }
  }

  function toggleRegionInSelection(region){
    const cur = Array.isArray(state.selectedRegions) ? [...state.selectedRegions] : [state.selected];
    if (cur.includes(region)) {
      if (cur.length > 1) {
        setSelectedRegions(cur.filter(k => k !== region));
      }
    } else {
      setSelectedRegions([...cur, region], region);
    }
  }

  function setMultiSelectMode(on){
    multiSelectMode = Boolean(on);
    if (multiSelectToggle) {
      multiSelectToggle.classList.toggle('active', multiSelectMode);
      multiSelectToggle.setAttribute('aria-pressed', multiSelectMode ? 'true' : 'false');
    }
    if (regionSelectHint) {
      regionSelectHint.classList.toggle('is-multi', multiSelectMode);
      regionSelectHint.innerHTML = multiSelectMode
        ? 'Multi-select ON — tap pills or Errl parts to add/remove'
        : 'Click Errl or a pill to pick 1 · Shift/⌘-click or tap <strong>+ Multi</strong> for several';
    }
  }

  function findPaintable(node){ return node.querySelector('path,ellipse,circle,polygon,rect') || node; }
  function attachRegionInteractions(regionKey, target){
    target.style.cursor = 'pointer';
    target.dataset.partKey = regionKey;
    target.addEventListener('contextmenu', (evt)=>{ evt.preventDefault(); showCtx(evt.clientX, evt.clientY, regionKey); });
  }
  function placeInto(regionKey, sourceNode){
    const g = regionGs[regionKey];
    if(!g) return;
    g.innerHTML = '';
    g.removeAttribute('transform');
    if(!sourceNode) { regions[regionKey] = null; return; }
    const clone = sourceNode.cloneNode(true);
    clone.removeAttribute('id');
    g.appendChild(clone);
    const target = findPaintable(clone);
    regions[regionKey] = target;
    attachRegionInteractions(regionKey, target);
    const hadNonScaling = target.getAttribute('vector-effect') === 'non-scaling-stroke';
    const rawW = target.getAttribute('stroke-width');
    const rawStroke = target.getAttribute('stroke');
    if (rawStroke && rawStroke !== 'none' && rawStroke !== 'transparent') {
      state.strokes[regionKey] = rawStroke;
    }
    state.wires[regionKey] = fromSvgStrokeWidth(rawW, hadNonScaling, 2, 16, state.wires[regionKey] || 6);
    const nodes = [target, ...clone.querySelectorAll('*')];
    nodes.forEach(el=>{
      el.removeAttribute('vector-effect');
      el.setAttribute('stroke', state.strokes[regionKey] || state.plating);
      el.setAttribute('stroke-width', toSvgStrokeWidth(state.wires[regionKey]));
      el.setAttribute('stroke-linejoin','round');
      el.setAttribute('stroke-linecap','round');
    });
    captureBaseBBox(regionKey, target);
  }

  function importFromDoc(doc){
    return new Promise((resolve)=>{
      const glitterLayer = document.getElementById('glitter-layer');
      if (glitterLayer) glitterLayer.innerHTML = '';
      state.wholeFlip = { flipX: 1, flipY: 1 };
      state.extraParts = [];
      BASE_REGION_KEYS.forEach((k) => { state.transforms[k] = defTransform(); });
      if (stageRoot) stageRoot.removeAttribute('transform');
      if (outline) outline.removeAttribute('transform');
      const cloudHelper = getDesignerCloudApi();
      const isCorruptArm = (d) => cloudHelper && cloudHelper.isCorruptedArmOutline
        ? cloudHelper.isCorruptedArmOutline(d)
        : (typeof d === 'string' && /^M\s*103\.60\s+1227\.30/i.test(d.trim()));
      const findOutlinePath = (sourceDoc) => {
        const explicit =
          sourceDoc.querySelector('[data-region="outline"]') ||
          sourceDoc.querySelector('#outline-plating') ||
          sourceDoc.querySelector('#outline');
        if (explicit && explicit.getAttribute('d') && !isCorruptArm(explicit.getAttribute('d'))) {
          return explicit;
        }
        const candidates = Array.from(sourceDoc.querySelectorAll('svg > path')).filter((p) => {
          const id = p.getAttribute('id') || '';
          const d = p.getAttribute('d') || '';
          if (!d || /^(left|right)(Arm|Leg)$/i.test(id) || isCorruptArm(d)) return false;
          return true;
        });
        return candidates.find((p) => p.getAttribute('stroke') && (!p.getAttribute('fill') || p.getAttribute('fill') === 'none'))
          || candidates[0]
          || null;
      };
      const outlinePath = findOutlinePath(doc);
      if(outlinePath && outlinePath.getAttribute('d')){
        outline.setAttribute('d', outlinePath.getAttribute('d'));
        const outStroke = outlinePath.getAttribute('stroke');
        if (outStroke && outStroke !== 'none' && outStroke !== 'transparent' && !outStroke.startsWith('url(')) {
          state.plating = outStroke;
        }
        const outHadNonScaling = outlinePath.getAttribute('vector-effect') === 'non-scaling-stroke';
        const outRawW = outlinePath.getAttribute('stroke-width');
        // Default mold / legacy SVGs have outline stroke-width="8" without non-scaling-stroke; keep 2..20 intuitive
        const parsedOutW = parseFloat(outRawW);
        const nextOutW = (Number.isFinite(parsedOutW) && parsedOutW > 20)
          ? fromSvgStrokeWidth(outRawW, outHadNonScaling, 2, 20, 8)
          : (Number.isFinite(parsedOutW) && parsedOutW >= 2 ? Math.round(parsedOutW) : 8);
        applyOutlineWidth(nextOutW);
      }
      const q = sel => doc.querySelector(sel);
      const map = {
        body:  q('[data-region="body"], #body, #fill-body, path#body-fill'),
        face:  q('[data-region="face"], #face, #fill-face, path#face-fill'),
        eyeL:  q('[data-region="eyeL"], #eyeL, #left-eye, #fill-eyeL, path#eyeL-fill'),
        eyeR:  q('[data-region="eyeR"], #eyeR, #right-eye, #fill-eyeR, path#eyeR-fill'),
        mouth: q('[data-region="mouth"], #mouth, #fill-mouth, path#mouth-fill')
      };
      // Auto-heal: if outline was missing or matched the legacy #leftArm stub, use body silhouette path
      if ((!outlinePath || isCorruptArm(outline.getAttribute('d'))) && map.body && map.body.getAttribute('d')) {
        outline.setAttribute('d', map.body.getAttribute('d'));
      }
      Object.keys(map).forEach((key)=>{
        state.glitterGrads[key] = null;
        placeInto(key, map[key] || null);
        if (!state.regions[key]) {
          state.regions[key] = {
            finish: 'solid',
            color: defaultRegionColors[key] || randomColors[Math.floor(Math.random() * randomColors.length)] || '#ffffff',
            ...defaultRegionFx(key),
          };
        } else {
          state.regions[key] = { ...defaultRegionFx(key), ...state.regions[key] };
        }
        const active = regions[key];
        if (active) {
          const sourceFill = active.getAttribute('fill');
          if (sourceFill && sourceFill !== 'none' && sourceFill !== 'transparent' && !sourceFill.startsWith('url(')) {
            state.regions[key].finish = 'solid';
            state.regions[key].color = sourceFill;
          }
        }
        if (!state.regions[key].color) {
          state.regions[key].color = defaultRegionColors[key] || randomColors[Math.floor(Math.random() * randomColors.length)] || '#ffffff';
        }
        if (state.regions[key].finish === 'none') {
          state.regions[key].finish = 'solid';
        }
        if (!state.wires[key]) {
          state.wires[key] = 6;
        }
      });
      outline.setAttribute('stroke', state.plating);
      applyOutlineWidth(state.outlineW || 8);
      renderExtraParts();
      applyAll();
      computeWholeCenter();
      applyWholeFlip();
      selectRegion(state.selected || 'body');
      requestAnimationFrame(()=>{
        fitView();
        renderSelectionOverlay();
        captureInitialSnapshot();
        resolve();
      });
    });
  }

  let vb = {x:0,y:0,w:1000,h:1000};
  function setViewBox(){
    svgEl.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    renderSelectionOverlay();
  }
  function computeContentBounds(){
    const nodes = svgEl.querySelectorAll('#outline-plating, #region-body path, #region-face path, #region-eyeL path, #region-eyeR path, #region-mouth path, #region-extras path');
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    nodes.forEach((node)=>{
      if (node.closest && node.closest('[style*="display: none"]')) return;
      const box = getElementBoxInSvgCoords(node);
      if (!box) return;
      minX = Math.min(minX, box.x);
      minY = Math.min(minY, box.y);
      maxX = Math.max(maxX, box.x + box.width);
      maxY = Math.max(maxY, box.y + box.height);
    });
    if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) {
      try{
        const fallback = outline.getBBox();
        if (fallback) {
          return { x: fallback.x, y: fallback.y, w: fallback.width || 1, h: fallback.height || 1 };
        }
      }catch(_){}
      return null;
    }
    const width = Math.max(1, maxX - minX);
    const height = Math.max(1, maxY - minY);
    return { x: minX, y: minY, w: width, h: height };
  }
  function fitFaceViewTransformed(){
    const faceNodes = svgEl.querySelectorAll('#region-face path, #region-eyeL path, #region-eyeR path, #region-mouth path, #region-extras g:not([data-source-region="body"]) path');
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    faceNodes.forEach((n) => {
      if (n.closest && n.closest('[style*="display: none"]')) return;
      const b = getElementBoxInSvgCoords(n);
      if (!b) return;
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.width);
      maxY = Math.max(maxY, b.y + b.height);
    });
    if (Number.isFinite(minX) && Number.isFinite(maxX)) {
      const span = Math.max(maxX - minX, maxY - minY, 200);
      const pad = span * 0.14;
      const size = span + pad * 2;
      vb = { x: (minX + maxX) / 2 - size / 2, y: (minY + maxY) / 2 - size / 2, w: size, h: size };
      setViewBox();
    } else {
      vb = { x: 70, y: 191, w: 983, h: 983 };
      setViewBox();
    }
  }
  function clampZoom() {
    const minSize = 320;
    const maxSize = 2800;
    vb.w = Math.max(minSize, Math.min(maxSize, vb.w));
    vb.h = Math.max(minSize, Math.min(maxSize, vb.h));
  }

  function fitView(){
    try{
      if (typeof designerViewMode !== 'undefined' && designerViewMode === 'face') {
        fitFaceViewTransformed();
        return;
      }
      const bounds = computeContentBounds();
      if (!bounds) return;
      const pad = Math.max(bounds.w, bounds.h) * 0.08;
      vb = {
        x: bounds.x - pad,
        y: bounds.y - pad,
        w: bounds.w + pad * 2,
        h: bounds.h + pad * 2
      };
      clampZoom();
      setViewBox();
    }catch(e){}
  }
  setViewBox();

  svgEl.addEventListener('wheel', e=>{
    e.preventDefault();
    const scaleStep = e.deltaY > 0 ? 1.05 : 0.95;
    const r = svgEl.getBoundingClientRect();
    const px = vb.x + (e.clientX-r.left)/r.width * vb.w;
    const py = vb.y + (e.clientY-r.top)/r.height * vb.h;
    vb.w *= scaleStep; vb.h *= scaleStep;
    clampZoom();
    vb.x = px - (e.clientX-r.left)/r.width * vb.w;
    vb.y = py - (e.clientY-r.top)/r.height * vb.h;
    setViewBox();
  }, {passive:false});

  function findPartKeyFromTarget(node){
    let cur = node;
    while (cur && cur !== svgEl) {
      if (cur.getAttribute) {
        const pk = cur.getAttribute('data-part-key');
        if (pk) return pk;
        const dr = cur.getAttribute('data-region');
        if (dr && isBaseRegion(dr)) return dr;
        const id = cur.getAttribute('id') || '';
        if (id.startsWith('region-')) {
          const rest = id.slice(7);
          if (isBaseRegion(rest) || findExtraPart(rest)) return rest;
        }
      }
      cur = cur.parentNode;
    }
    return null;
  }
  function clientToStageRootPoint(clientX, clientY){
    const target = stageRoot || svgEl;
    if (target.getScreenCTM && typeof svgEl.createSVGPoint === 'function') {
      const ctm = target.getScreenCTM();
      if (ctm) {
        const pt = svgEl.createSVGPoint();
        pt.x = clientX; pt.y = clientY;
        const inv = pt.matrixTransform(ctm.inverse());
        return { x: inv.x, y: inv.y };
      }
    }
    const r = svgEl.getBoundingClientRect();
    return {
      x: vb.x + (clientX - r.left) / r.width * vb.w,
      y: vb.y + (clientY - r.top) / r.height * vb.h,
    };
  }

  let ptr = null;
  let spaceKeyDown = false;
  window.addEventListener('keydown', (e) => { if (e.code === 'Space') spaceKeyDown = true; });
  window.addEventListener('keyup', (e) => { if (e.code === 'Space') spaceKeyDown = false; });

  svgEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    ptr = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      hitKey: findPartKeyFromTarget(e.target),
      mode: null,
      startVb: { ...vb },
      startLocal: null,
      startTransforms: null,
      pushedUndo: false,
      captured: false,
    };
  });
  svgEl.addEventListener('pointermove', (e) => {
    if (!ptr) {
      const hk = findPartKeyFromTarget(e.target);
      if (hk !== hoveredPartKey) {
        hoveredPartKey = hk;
        renderSelectionOverlay();
      }
      return;
    }
    const dist = Math.hypot(e.clientX - ptr.startX, e.clientY - ptr.startY);
    if (!ptr.mode && dist > 4) {
      try { svgEl.setPointerCapture(ptr.id); ptr.captured = true; } catch (_) {}
      const draggable = ptr.hitKey && ptr.hitKey !== 'body' && (state.selectedRegions || []).includes(ptr.hitKey) && !spaceKeyDown;
      if (draggable) {
        ptr.mode = 'drag-part';
        ptr.startLocal = clientToStageRootPoint(ptr.startX, ptr.startY);
        ptr.startTransforms = {};
        (state.selectedRegions || []).filter((k) => k !== 'body').forEach((k) => {
          const t = getPartTransform(k);
          ptr.startTransforms[k] = { x: t.x || 0, y: t.y || 0 };
        });
      } else {
        ptr.mode = 'pan';
      }
    }
    if (ptr.mode === 'pan') {
      const r = svgEl.getBoundingClientRect();
      const dx = (e.clientX - ptr.startX) / r.width * vb.w;
      const dy = (e.clientY - ptr.startY) / r.height * vb.h;
      vb.x = ptr.startVb.x - dx;
      vb.y = ptr.startVb.y - dy;
      setViewBox();
    } else if (ptr.mode === 'drag-part') {
      if (!ptr.pushedUndo) { pushUndoHistory(); ptr.pushedUndo = true; }
      const curLocal = clientToStageRootPoint(e.clientX, e.clientY);
      const dx = curLocal.x - ptr.startLocal.x;
      const dy = curLocal.y - ptr.startLocal.y;
      Object.keys(ptr.startTransforms).forEach((k) => {
        const t = getPartTransform(k);
        t.x = roundNum(ptr.startTransforms[k].x + dx);
        t.y = roundNum(ptr.startTransforms[k].y + dy);
        applyPartTransform(k);
      });
      renderSelectionOverlay();
    }
  });
  function endPointer(e){
    if (!ptr) return;
    const finished = ptr;
    ptr = null;
    if (finished.captured) {
      try { svgEl.releasePointerCapture(finished.id); } catch (_) {}
    }
    if (!finished.mode && finished.hitKey) {
      if (e.shiftKey || e.metaKey || e.ctrlKey || multiSelectMode) {
        toggleRegionInSelection(finished.hitKey);
      } else {
        selectRegion(finished.hitKey);
      }
    }
  }
  svgEl.addEventListener('pointerup', endPointer);
  svgEl.addEventListener('pointercancel', endPointer);
  svgEl.addEventListener('pointerleave', () => {
    if (!ptr && hoveredPartKey) {
      hoveredPartKey = null;
      renderSelectionOverlay();
    }
  });

  fitBtn.addEventListener('click', fitView);
  resetViewBtn.addEventListener('click', fitView);
  zoomInBtn.addEventListener('click', ()=>{ const r=svgEl.getBoundingClientRect(); const evt={clientX:r.left+r.width/2,clientY:r.top+r.height/2,deltaY:-1,preventDefault(){}}; svgEl.dispatchEvent(new WheelEvent('wheel',evt)); });
  zoomOutBtn.addEventListener('click', ()=>{ const r=svgEl.getBoundingClientRect(); const evt={clientX:r.left+r.width/2,clientY:r.top+r.height/2,deltaY:1,preventDefault(){}}; svgEl.dispatchEvent(new WheelEvent('wheel',evt)); });

  ['scroll','resize'].forEach(ev=> window.addEventListener(ev, ()=> { ctx.style.display='none'; renderSelectionOverlay(); }));

  loadBtn.addEventListener('click', ()=> fileInput.click());
  fileInput.addEventListener('change', async e=>{ const f=e.target.files[0]; if(!f) return;
    try{
      const text = await f.text();
      const doc = new DOMParser().parseFromString(text,'image/svg+xml');
      await importFromDoc(doc);
      currentAssetId = null;
      currentAssetName = f.name ? f.name.replace(/\\.svg$/i, '') : '';
    }
    catch(err){ alert('Could not read SVG.'); }
  });

  function buildStandaloneSVG(){
    const clone = svgEl.cloneNode(true);
    clone.setAttribute('xmlns','http://www.w3.org/2000/svg');
    const selOv = clone.querySelector('#selection-overlay');
    if (selOv) selOv.remove();
    normalizeCloneStrokes(clone);
    const vbStr = clone.getAttribute('viewBox')||'0 0 1000 1000';
    const vbArr = vbStr.trim().split(/\s+/).map(Number);
    const w = Math.round(vbArr[2]||1000), h = Math.round(vbArr[3]||1000);
    clone.setAttribute('width', w); clone.setAttribute('height', h);
    return new XMLSerializer().serializeToString(clone);
  }

  function hasCustomTransformsOrExtras(){
    if (state.accessory && state.accessory !== 'none') return true;
    if (state.outlineFx && state.outlineFx.finish && state.outlineFx.finish !== 'solid') return true;
    if (state.wholeFlip && (state.wholeFlip.flipX === -1 || state.wholeFlip.flipY === -1)) return true;
    if (state.extraParts && state.extraParts.some((p) => p.visible !== false && p.sourceRegion !== 'body')) return true;
    if (BASE_REGION_KEYS.some((k) => {
      const st = state.regions[k];
      return st && (st.finish === 'static' || st.finish === 'gradient' || st.finish === 'image' || (st.strokeFinish && st.strokeFinish !== 'solid'));
    })) return true;
    return ['face','eyeL','eyeR','mouth'].some((k) => !isIdentityTransform(state.transforms[k]));
  }

  function buildFaceOnlySVG(){
    const clone = svgEl.cloneNode(true);
    clone.setAttribute('xmlns','http://www.w3.org/2000/svg');
    const selOv = clone.querySelector('#selection-overlay');
    if (selOv) selOv.remove();
    normalizeCloneStrokes(clone);

    // Remove body region, outline-plating, body glitter, and body-sourced extra parts
    const bodyGroup = clone.querySelector('#region-body');
    if (bodyGroup) bodyGroup.remove();
    const outlinePlating = clone.querySelector('#outline-plating');
    if (outlinePlating) outlinePlating.remove();
    clone.querySelectorAll('#region-extras g[data-source-region="body"]').forEach((n) => n.remove());
    clone.querySelectorAll('#glitter-region-body, #glitter-g-body').forEach((n) => n.remove());
    clone.querySelectorAll('#glitter-layer use').forEach((u) => {
      const href = u.getAttribute('href') || u.getAttribute('xlink:href') || '';
      if (/body/i.test(href)) u.remove();
    });

    // Temporarily append clone to DOM to calculate transformed bounds
    clone.style.position = 'absolute';
    clone.style.visibility = 'hidden';
    clone.style.width = '1000px';
    clone.style.height = '1000px';
    clone.style.top = '-9999px';
    clone.style.left = '-9999px';
    document.body.appendChild(clone);

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    let hasBounds = false;
    const facePaths = clone.querySelectorAll('#region-face path, #region-eyeL path, #region-eyeR path, #region-mouth path, #region-extras path, #errl-accessories-layer *');
    const cSvgCtm = clone.getCTM && clone.getCTM();
    facePaths.forEach((child) => {
      if (child.closest && child.closest('[style*="display: none"]')) return;
      try {
        const b = child.getBBox();
        if (!b || b.width <= 0 || b.height <= 0) return;
        const cElCtm = child.getCTM && child.getCTM();
        if (cSvgCtm && cElCtm && typeof clone.createSVGPoint === 'function') {
          const m = cSvgCtm.inverse().multiply(cElCtm);
          [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].forEach(([px, py]) => {
            const pt = clone.createSVGPoint();
            pt.x = px; pt.y = py;
            const tp = pt.matrixTransform(m);
            if (Number.isFinite(tp.x) && Number.isFinite(tp.y)) {
              minX = Math.min(minX, tp.x);
              minY = Math.min(minY, tp.y);
              maxX = Math.max(maxX, tp.x);
              maxY = Math.max(maxY, tp.y);
              hasBounds = true;
            }
          });
        } else {
          minX = Math.min(minX, b.x);
          minY = Math.min(minY, b.y);
          maxX = Math.max(maxX, b.x + b.width);
          maxY = Math.max(maxY, b.y + b.height);
          hasBounds = true;
        }
      } catch (_) {}
    });
    document.body.removeChild(clone);

    if (!hasBounds || !Number.isFinite(minX) || !Number.isFinite(maxX)) {
      const vbStr = svgEl.getAttribute('viewBox')||'0 0 1000 1000';
      const vbArr = vbStr.trim().split(/\s+/).map(Number);
      minX = vbArr[0] || 0;
      minY = vbArr[1] || 0;
      maxX = (vbArr[0] || 0) + (vbArr[2] || 1000);
      maxY = (vbArr[1] || 0) + (vbArr[3] || 1000);
    }

    // Pad into a square viewBox so circular avatars & PNG exports never clip
    const rawW = Math.max(maxX - minX, 100);
    const rawH = Math.max(maxY - minY, 100);
    const side = Math.max(rawW, rawH);
    const padding = Math.max(side * 0.1, 20);
    const total = side + padding * 2;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    clone.setAttribute('viewBox', `${cx - total / 2} ${cy - total / 2} ${total} ${total}`);
    clone.setAttribute('width', Math.round(total));
    clone.setAttribute('height', Math.round(total));
    return new XMLSerializer().serializeToString(clone);
  }

  function buildDesignSnapshot(){
    return {
      version: 2,
      savedAt: Date.now(),
      state: JSON.parse(JSON.stringify(state)),
      outline: {
        d: outline.getAttribute('d'),
        stroke: outline.getAttribute('stroke'),
        strokeWidth: String(state.outlineW || 8),
      },
      svg: buildStandaloneSVG(),
      meta: currentAssetName ? { name: currentAssetName } : {},
    };
  }

  async function applyDesignSnapshot(snapshot){
    if (!snapshot || (snapshot.version !== 1 && snapshot.version !== 2 && snapshot.version !== 3)) {
      throw new Error('Unsupported design format');
    }
    const incomingState = snapshot.state || {};
    if (snapshot.svg && snapshot.svg.includes('<svg')) {
      const doc = new DOMParser().parseFromString(snapshot.svg, 'image/svg+xml');
      await importFromDoc(doc);
    }
    // Re-apply snapshot state over importFromDoc defaults
    if (incomingState.plating) state.plating = incomingState.plating;
    if (incomingState.strokes) state.strokes = Object.assign({}, state.strokes, incomingState.strokes);
    if (incomingState.glitterGrads) state.glitterGrads = Object.assign({}, state.glitterGrads, incomingState.glitterGrads);
    if (incomingState.wires) state.wires = Object.assign({}, state.wires, incomingState.wires);
    state.outlineFx = incomingState.outlineFx
      ? { finish: 'solid', gradientId: 'rainbow', gradientDirection: 'lr', ...incomingState.outlineFx }
      : { finish: 'solid', gradientId: 'rainbow', gradientDirection: 'lr' };
    state.accessory = incomingState.accessory || 'none';
    if (incomingState.regions) {
      Object.keys(incomingState.regions).forEach((key)=>{
        const src = incomingState.regions[key];
        if (src) {
          state.regions[key] = {
            ...defaultRegionFx(key),
            ...src,
            finish: src.finish || 'solid',
            color: src.color || defaultRegionColors[key] || '#ffffff',
          };
        }
      });
    }
    state.wholeFlip = incomingState.wholeFlip
      ? { flipX: incomingState.wholeFlip.flipX === -1 ? -1 : 1, flipY: incomingState.wholeFlip.flipY === -1 ? -1 : 1 }
      : { flipX: 1, flipY: 1 };
    BASE_REGION_KEYS.forEach((k) => {
      state.transforms[k] = (incomingState.transforms && incomingState.transforms[k])
        ? { ...defTransform(), ...incomingState.transforms[k] }
        : defTransform();
    });
    state.extraParts = Array.isArray(incomingState.extraParts)
      ? incomingState.extraParts.map((p) => {
          const fallbackD = (!p.d && p.sourceRegion && regions[p.sourceRegion])
            ? (regions[p.sourceRegion].getAttribute('d') || '')
            : (p.d || '');
          return {
            ...defaultRegionFx(p.sourceRegion || 'eyeL'),
            ...p,
            d: fallbackD,
            transform: { ...defTransform(), ...(p.transform || {}) },
            visible: p.visible !== false,
          };
        })
      : [];
    const outlineStroke = (snapshot.outline && snapshot.outline.stroke) || outline.getAttribute('stroke') || state.plating;
    const rawOutW = (incomingState.outlineW) || (snapshot.outline && snapshot.outline.strokeWidth) || '8';
    const parsedOutW = parseFloat(rawOutW);
    const outSliderVal = (Number.isFinite(parsedOutW) && parsedOutW > 20)
      ? fromSvgStrokeWidth(rawOutW, false, 2, 20, 8)
      : (Number.isFinite(parsedOutW) ? parsedOutW : 8);
    // Auto-heal corrupted #leftArm outline in older snapshots
    const cloudHelper = getDesignerCloudApi();
    const curOutD = (snapshot.outline && snapshot.outline.d) || outline.getAttribute('d') || '';
    const isCorruptArm = cloudHelper && cloudHelper.isCorruptedArmOutline
      ? cloudHelper.isCorruptedArmOutline(curOutD)
      : /^M\s*103\.60\s+1227\.30/i.test(curOutD.trim());
    if (isCorruptArm && regions.body && regions.body.getAttribute('d')) {
      outline.setAttribute('d', regions.body.getAttribute('d'));
    } else if (snapshot.outline && snapshot.outline.d && !isCorruptArm) {
      outline.setAttribute('d', snapshot.outline.d);
    }
    if (!String(outlineStroke).startsWith('url(')) {
      outline.setAttribute('stroke', outlineStroke);
    }
    applyOutlineWidth(outSliderVal);
    BASE_REGION_KEYS.forEach((key)=>{
      applyRegionStrokeWidth(key, state.wires[key] || 6);
      applyPartTransform(key);
    });
    renderExtraParts();
    applyAll();
    computeWholeCenter();
    applyWholeFlip();
    syncAccessoryButtons();
    const nextSel = Array.isArray(incomingState.selectedRegions) && incomingState.selectedRegions.length
      ? incomingState.selectedRegions
      : [incomingState.selected || 'body'];
    setSelectedRegions(nextSel, incomingState.selected || nextSel[0]);
    fitView();
    currentAssetName = (snapshot.meta && snapshot.meta.name) || currentAssetName;
    updateActiveDesignBadge();
    captureInitialSnapshot();
  }

  exportSVGBtn.addEventListener('click', ()=>{ const data = buildStandaloneSVG();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data],{type:'image/svg+xml'}));
    a.download = 'errl-painted.svg'; document.body.appendChild(a); a.click(); a.remove();
  });

  exportPNGBtn.addEventListener('click', ()=>{
    const data = buildStandaloneSVG();
    const blob = new Blob([data],{type:'image/svg+xml'});
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = ()=>{ const scale = window.devicePixelRatio>1 ? 2 : 1;
      const c = document.createElement('canvas'); c.width = img.width * scale; c.height = img.height * scale;
      const ctx2d = c.getContext('2d'); ctx2d.drawImage(img,0,0,c.width,c.height);
      c.toBlob(b=>{ const a=document.createElement('a'); a.href=URL.createObjectURL(b); a.download='errl-painted.png'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url); }, 'image/png');
    };
    img.onerror = ()=> alert('PNG export failed to render the SVG.');
    img.src = url;
  });

  exportFaceSVGBtn.addEventListener('click', ()=>{
    const data = buildFaceOnlySVG();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data],{type:'image/svg+xml'}));
    a.download = 'errl-face.svg';
    document.body.appendChild(a);
    a.click();
    a.remove();
  });

  exportFacePNGBtn.addEventListener('click', ()=>{
    const data = buildFaceOnlySVG();
    const blob = new Blob([data],{type:'image/svg+xml'});
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = ()=>{
      const scale = window.devicePixelRatio>1 ? 2 : 1;
      const c = document.createElement('canvas');
      c.width = img.width * scale;
      c.height = img.height * scale;
      const ctx2d = c.getContext('2d');
      ctx2d.drawImage(img,0,0,c.width,c.height);
      c.toBlob(b=>{
        const a = document.createElement('a');
        a.href = URL.createObjectURL(b);
        a.download = 'errl-face.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }, 'image/png');
    };
    img.onerror = ()=> alert('PNG export failed to render the SVG.');
    img.src = url;
  });

  const platingOpts=[
    {label:'Black Nickel',stroke:'#0a0a0c'},{label:'Dyed Black',stroke:'#111111'},{label:'Gunmetal',stroke:'#4a5563'},
    {label:'Silver',stroke:'#c5ceda'},{label:'White Nickel',stroke:'#e5eef7'},{label:'Gold',stroke:'#e0b84a'},
    {label:'Rose',stroke:'#d9a1a0'},{label:'Copper',stroke:'#c46b3d'},{label:'Brass',stroke:'#b58e2c'},
    {label:'Antique Gold',stroke:'#b08d3b'},{label:'Antique Silver',stroke:'#9aa3b2'},
    {label:'Blue Anodized',stroke:'#2f7de1'},{label:'Teal Anodized',stroke:'#11a39a'},{label:'Purple Anodized',stroke:'#6a43ff'},{label:'Rainbow Anodized',stroke:'#ff6ad5'}
  ];
  function renderPlating(){ platingSwatches.innerHTML='';
    platingOpts.forEach(opt=>{ const wrap=document.createElement('div'); wrap.className='swatchwrap';
      const box=document.createElement('div'); box.className='swatch swatch--plating';
      box.style.setProperty('--plate-color', opt.stroke);
      box.dataset.stroke = opt.stroke;
      if (state.plating === opt.stroke) box.classList.add('selected');
      const span=document.createElement('span'); span.style.background=opt.stroke; box.appendChild(span);
      box.title=`${opt.label} outline (${opt.stroke})`; box.addEventListener('click',()=> setPlating(opt.stroke));
      const lbl=document.createElement('div'); lbl.className='swatch-label'; lbl.textContent=opt.label;
      wrap.appendChild(box); wrap.appendChild(lbl); platingSwatches.appendChild(wrap); });
  }

  // Curated 28-color palette (7 cols x 4 full rows, zero orphans)
  const palette=[
    '#000000','#1e293b','#64748b','#94a3b8','#cbd5e1','#f1f5f9','#ffffff',
    '#6a43ff','#7b5cff','#8b5cf6','#a78bfa','#c084fc','#e879f9','#ff34f5',
    '#2563eb','#3b82f6','#0ea5e9','#34e1ff','#06b6d4','#14b8a6','#00f5a0',
    '#22c55e','#84cc16','#fde047','#f59e0b','#f97316','#fb7185','#ef4444'
  ];
  function renderPalette(){ colorSwatches.innerHTML='';
    palette.forEach(col=>{ const wrap=document.createElement('div'); wrap.className='swatchwrap';
      const box=document.createElement('div'); box.className='swatch';
      const span=document.createElement('span'); span.style.background=col; box.appendChild(span);
      box.title=`Set color to ${col.toUpperCase()}`; box.addEventListener('click',()=>{ setRegionColor(state.selected, col); wheel.value=col; const wh=document.getElementById('wheelHex'); if(wh) wh.textContent=col.toUpperCase(); });
      colorSwatches.appendChild(wrap); wrap.appendChild(box); });
  }
  function randomChoice(list){
    if(!list || !list.length) return null;
    return list[Math.floor(Math.random()*list.length)];
  }
  function randomInt(min, max){
    const low = Math.ceil(min);
    const high = Math.floor(max);
    return Math.floor(Math.random()*(high-low+1))+low;
  }

  function bindFinishRow(container){
    container.querySelectorAll('.finish').forEach(f=>{
      f.addEventListener('click',()=>{
        const val=f.dataset.finish;
        targetsFor(state.selected).forEach(r=>{
          const st = getPartStyle(r);
          if (!st) return;
          st.finish=val;
          if (val === 'gradient' && !st.gradientId) {
            st.gradientId = 'rainbow';
            st.gradientDirection = st.gradientDirection || 'lr';
          }
          if (val === 'image' && !st.imageUrl && imageFillInput) {
            // Leave image panel open so user can pick a file right away
          }
        });
        applyAll();
        finishRow.querySelectorAll('.finish').forEach(n=> n.classList.toggle('active', n.dataset.finish===val));
        ctxFinishRow.querySelectorAll('.finish').forEach(n=> n.classList.toggle('active', n.dataset.finish===val));
        const key = (state.selected==='all') ? 'body' : state.selected;
        updateGlitterUiFor(key);
        syncFxControlsFor(key);
        updateBubbleFills();
        renderPiecesTracker();
      });
    });
  }

  const glitterChipsEl = document.getElementById('glitterChips');
  glitterChipsEl?.querySelectorAll('.finish').forEach((chip)=>{
    chip.addEventListener('click', ()=>{
      const grad = chip.dataset.grad || 'glitterGoldPink';
      targetsFor(state.selected).forEach((r)=>{
        const st = getPartStyle(r);
        if (!st) return;
        setPartGlitterGrad(r, grad);
        st.finish = 'glitter';
        applyPaint(r);
      });
      const key = (state.selected === 'all') ? 'body' : state.selected;
      updateGlitterUiFor(key);
      updateBubbleFills();
    });
  });

  function showCtx(x,y,region){
    selectRegion(region);
    ctxRegionLabel.textContent = getPartLabel(region).toUpperCase();
    const st = getPartStyle(region) || state.regions.body;
    ctxColor.value = (st && st.color) || '#7b5cff';
    if (ctxDelBtn) ctxDelBtn.hidden = isBaseRegion(region);
    ctx.style.left = Math.min(x, window.innerWidth - 200)+'px';
    ctx.style.top = Math.min(y, window.innerHeight - 260)+'px';
    ctx.style.display='block';
  }
  function hideCtx(){ ctx.style.display='none'; }
  document.addEventListener('click', (e)=>{ if(!ctx.contains(e.target)) hideCtx(); });
  ctxColor.addEventListener('input', ()=>{ setRegionColor(state.selected, ctxColor.value); wheel.value=ctxColor.value; const wh=document.getElementById('wheelHex'); if(wh) wh.textContent=ctxColor.value.toUpperCase(); });
  ctxDupBtn?.addEventListener('click', ()=>{ duplicateParts([state.selected]); hideCtx(); });
  ctxFlipHBtn?.addEventListener('click', ()=>{ flipSelectedParts('x'); hideCtx(); });
  ctxFlipVBtn?.addEventListener('click', ()=>{ flipSelectedParts('y'); hideCtx(); });
  ctxResetPosBtn?.addEventListener('click', ()=>{ resetPartTransforms([state.selected]); hideCtx(); });
  ctxDelBtn?.addEventListener('click', ()=>{ deleteExtraParts([state.selected]); hideCtx(); });

  dupPartBtn?.addEventListener('click', ()=> duplicateParts());
  panelDupPart?.addEventListener('click', ()=> duplicateParts());
  trackerDupBtn?.addEventListener('click', ()=> duplicateParts());
  flipPartHBtn?.addEventListener('click', ()=> flipSelectedParts('x'));
  flipPartVBtn?.addEventListener('click', ()=> flipSelectedParts('y'));
  panelFlipPartH?.addEventListener('click', ()=> flipSelectedParts('x'));
  panelFlipPartV?.addEventListener('click', ()=> flipSelectedParts('y'));
  delPartBtn?.addEventListener('click', ()=> deleteExtraParts());
  resetPartTransformBtn?.addEventListener('click', ()=> resetPartTransforms());

  stageFlipH?.addEventListener('click', ()=> flipWholeErrl('x'));
  stageFlipV?.addEventListener('click', ()=> flipWholeErrl('y'));
  flipErrlHBtn?.addEventListener('click', ()=> flipWholeErrl('x'));
  flipErrlVBtn?.addEventListener('click', ()=> flipWholeErrl('y'));
  resetWholeFlipBtn?.addEventListener('click', ()=>{
    pushUndoHistory();
    state.wholeFlip = { flipX: 1, flipY: 1 };
    applyWholeFlip();
    showToast('Reset whole Errl flip');
  });

  partScaleInput?.addEventListener('pointerdown', ()=> pushUndoHistory(), { capture: true });
  partScaleInput?.addEventListener('input', ()=>{
    const pct = Number(partScaleInput.value) || 100;
    if (partScaleVal) partScaleVal.textContent = `${pct}%`;
    targetsFor(state.selected).forEach((k) => {
      getPartTransform(k).scale = pct / 100;
      applyPartTransform(k);
    });
    renderSelectionOverlay();
  });
  partRotateInput?.addEventListener('pointerdown', ()=> pushUndoHistory(), { capture: true });
  partRotateInput?.addEventListener('input', ()=>{
    const rot = Number(partRotateInput.value) || 0;
    if (partRotateVal) partRotateVal.textContent = `${rot}°`;
    targetsFor(state.selected).forEach((k) => {
      getPartTransform(k).rotate = rot;
      applyPartTransform(k);
    });
    renderSelectionOverlay();
  });

  wireW.addEventListener('input', ()=>{
    if (wireWNum) wireWNum.value = String(wireW.value);
    targetsFor(state.selected).forEach(r=>{ applyRegionStrokeWidth(r, wireW.value); });
  });
  wireWNum?.addEventListener('change', ()=>{
    const v = Math.max(2, Math.min(16, Math.round(Number(wireWNum.value) || 6)));
    pushUndoHistory();
    wireWNum.value = String(v);
    wireW.value = String(v);
    targetsFor(state.selected).forEach(r=>{ applyRegionStrokeWidth(r, v); });
  });
  wireWDec?.addEventListener('click', ()=>{
    pushUndoHistory();
    const v = Math.max(2, (Number(wireW.value) || 6) - 1);
    wireW.value = String(v);
    if (wireWNum) wireWNum.value = String(v);
    targetsFor(state.selected).forEach(r=>{ applyRegionStrokeWidth(r, v); });
  });
  wireWInc?.addEventListener('click', ()=>{
    pushUndoHistory();
    const v = Math.min(16, (Number(wireW.value) || 6) + 1);
    wireW.value = String(v);
    if (wireWNum) wireWNum.value = String(v);
    targetsFor(state.selected).forEach(r=>{ applyRegionStrokeWidth(r, v); });
  });

  outlineW.addEventListener('input', ()=>{ applyOutlineWidth(outlineW.value); });
  outlineWNum?.addEventListener('change', ()=>{
    const v = Math.max(2, Math.min(20, Math.round(Number(outlineWNum.value) || 8)));
    pushUndoHistory();
    applyOutlineWidth(v);
  });
  outlineWDec?.addEventListener('click', ()=>{
    pushUndoHistory();
    applyOutlineWidth(Math.max(2, (Number(outlineW.value) || 8) - 1));
  });
  outlineWInc?.addEventListener('click', ()=>{
    pushUndoHistory();
    applyOutlineWidth(Math.min(20, (Number(outlineW.value) || 8) + 1));
  });

  partScaleDec?.addEventListener('click', ()=>{
    pushUndoHistory();
    const next = Math.max(25, (Number(partScaleInput?.value) || 100) - 5);
    if (partScaleInput) partScaleInput.value = String(next);
    if (partScaleVal) partScaleVal.textContent = `${next}%`;
    targetsFor(state.selected).forEach((k) => { getPartTransform(k).scale = next / 100; applyPartTransform(k); });
    renderSelectionOverlay();
  });
  partScaleInc?.addEventListener('click', ()=>{
    pushUndoHistory();
    const next = Math.min(250, (Number(partScaleInput?.value) || 100) + 5);
    if (partScaleInput) partScaleInput.value = String(next);
    if (partScaleVal) partScaleVal.textContent = `${next}%`;
    targetsFor(state.selected).forEach((k) => { getPartTransform(k).scale = next / 100; applyPartTransform(k); });
    renderSelectionOverlay();
  });
  partRotateDec?.addEventListener('click', ()=>{
    pushUndoHistory();
    const next = Math.max(-180, (Number(partRotateInput?.value) || 0) - 5);
    if (partRotateInput) partRotateInput.value = String(next);
    if (partRotateVal) partRotateVal.textContent = `${next}°`;
    targetsFor(state.selected).forEach((k) => { getPartTransform(k).rotate = next; applyPartTransform(k); });
    renderSelectionOverlay();
  });
  partRotateInc?.addEventListener('click', ()=>{
    pushUndoHistory();
    const next = Math.min(180, (Number(partRotateInput?.value) || 0) + 5);
    if (partRotateInput) partRotateInput.value = String(next);
    if (partRotateVal) partRotateVal.textContent = `${next}°`;
    targetsFor(state.selected).forEach((k) => { getPartTransform(k).rotate = next; applyPartTransform(k); });
    renderSelectionOverlay();
  });

  resetWiresBtn.addEventListener('click', ()=>{
    const wireMin = +wireW.min; const outMin = +outlineW.min;
    regionKeys.forEach(r=>{ applyRegionStrokeWidth(r, wireMin); });
    state.extraParts.forEach(p=>{ applyRegionStrokeWidth(p.id, wireMin); });
    applyOutlineWidth(outMin);
    wireW.value = wireMin;
    if (wireWNum) wireWNum.value = String(wireMin);
  });

  function setAppearanceTab(tab){
    const isOutline = tab === 'outline';
    if (tabFillBtn) {
      tabFillBtn.classList.toggle('active', !isOutline);
      tabFillBtn.setAttribute('aria-selected', isOutline ? 'false' : 'true');
    }
    if (tabOutlineBtn) {
      tabOutlineBtn.classList.toggle('active', isOutline);
      tabOutlineBtn.setAttribute('aria-selected', isOutline ? 'true' : 'false');
    }
    if (appearanceFillPane) appearanceFillPane.hidden = isOutline;
    if (appearanceOutlinePane) appearanceOutlinePane.hidden = !isOutline;
  }
  tabFillBtn?.addEventListener('click', () => setAppearanceTab('fill'));
  tabOutlineBtn?.addEventListener('click', () => setAppearanceTab('outline'));

  function syncAccessoryButtons(){
    if (!accessoriesRow) return;
    const cur = state.accessory || 'none';
    accessoriesRow.querySelectorAll('[data-accessory]').forEach((btn) => {
      const active = btn.dataset.accessory === cur;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function renderAccessoryControls(){
    if (!ACCESSORIES_ENABLED) {
      if (accessoriesRow) accessoriesRow.innerHTML = '';
      return;
    }
    const fx = getDesignerFxApi();
    if (!accessoriesRow || !fx || !Array.isArray(fx.ACCESSORIES)) return;
    accessoriesRow.innerHTML = '';
    fx.ACCESSORIES.forEach((acc) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.dataset.accessory = acc.id;
      btn.textContent = acc.label;
      btn.setAttribute('aria-pressed', (state.accessory || 'none') === acc.id ? 'true' : 'false');
      btn.addEventListener('click', () => {
        pushUndoHistory();
        state.accessory = acc.id;
        syncAccessoryButtons();
        fx.renderAccessoryLayer(svgEl, acc.id);
        renderSelectionOverlay();
      });
      accessoriesRow.appendChild(btn);
    });
    syncAccessoryButtons();
  }

  function renderGradientControls(){
    const fx = getDesignerFxApi();
    if (!fx) return;
    if (fillGradientGrid) {
      fillGradientGrid.innerHTML = '';
      fx.GRADIENTS.forEach((g) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'grad-swatch';
        b.dataset.fillGrad = g.id;
        b.style.background = g.preview;
        b.title = `${g.name} gradient`;
        b.setAttribute('aria-label', `${g.name} gradient`);
        b.addEventListener('click', () => {
          pushUndoHistory();
          targetsFor(state.selected).forEach((k) => {
            const st = getPartStyle(k);
            if (!st) return;
            st.finish = 'gradient';
            st.gradientId = g.id;
            st.gradientDirection = st.gradientDirection || 'lr';
          });
          applyAll();
          syncFxControlsFor(state.selected || 'body');
          updateBubbleFills();
          renderPiecesTracker();
        });
        fillGradientGrid.appendChild(b);
      });
    }
    if (fillGradientDirs) {
      fillGradientDirs.innerHTML = '';
      fx.GRADIENT_DIRECTIONS.forEach((d) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'step-btn';
        b.dataset.fillGradDir = d.id;
        b.textContent = d.label;
        b.title = `Gradient direction ${d.label}`;
        b.addEventListener('click', () => {
          pushUndoHistory();
          targetsFor(state.selected).forEach((k) => {
            const st = getPartStyle(k);
            if (!st) return;
            st.finish = 'gradient';
            st.gradientId = st.gradientId || 'rainbow';
            st.gradientDirection = d.id;
          });
          applyAll();
          syncFxControlsFor(state.selected || 'body');
        });
        fillGradientDirs.appendChild(b);
      });
    }
    if (outlineGradientGrid) {
      outlineGradientGrid.innerHTML = '';
      fx.GRADIENTS.forEach((g) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'grad-swatch';
        b.dataset.outlineGrad = g.id;
        b.style.background = g.preview;
        b.title = `${g.name} outline gradient`;
        b.setAttribute('aria-label', `${g.name} outline gradient`);
        b.addEventListener('click', () => {
          pushUndoHistory();
          targetsFor(state.selected).forEach((k) => {
            const st = getPartStyle(k);
            if (!st) return;
            st.strokeFinish = 'gradient';
            st.strokeGradientId = g.id;
            st.strokeGradientDirection = st.strokeGradientDirection || 'lr';
          });
          if (state.selected === 'all' || targetsFor(state.selected).includes('body')) {
            state.outlineFx = {
              ...(state.outlineFx || {}),
              finish: 'gradient',
              gradientId: g.id,
              gradientDirection: (state.outlineFx && state.outlineFx.gradientDirection) || 'lr',
            };
          }
          applyAll();
          syncFxControlsFor(state.selected || 'body');
        });
        outlineGradientGrid.appendChild(b);
      });
    }
    if (outlineGradientDirs) {
      outlineGradientDirs.innerHTML = '';
      fx.GRADIENT_DIRECTIONS.forEach((d) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'step-btn';
        b.dataset.outlineGradDir = d.id;
        b.textContent = d.label;
        b.title = `Outline gradient direction ${d.label}`;
        b.addEventListener('click', () => {
          pushUndoHistory();
          targetsFor(state.selected).forEach((k) => {
            const st = getPartStyle(k);
            if (!st) return;
            st.strokeFinish = 'gradient';
            st.strokeGradientId = st.strokeGradientId || 'rainbow';
            st.strokeGradientDirection = d.id;
          });
          if (state.selected === 'all' || targetsFor(state.selected).includes('body')) {
            state.outlineFx = {
              ...(state.outlineFx || {}),
              finish: 'gradient',
              gradientId: (state.outlineFx && state.outlineFx.gradientId) || 'rainbow',
              gradientDirection: d.id,
            };
          }
          applyAll();
          syncFxControlsFor(state.selected || 'body');
        });
        outlineGradientDirs.appendChild(b);
      });
    }
  }

  function syncFxControlsFor(key){
    const st = getPartStyle(key) || state.regions.body;
    const fin = st ? st.finish : 'solid';
    if (glowIntensitySection) glowIntensitySection.style.display = fin === 'glow' ? 'grid' : 'none';
    if (staticRoughnessSection) staticRoughnessSection.style.display = fin === 'static' ? 'grid' : 'none';
    if (fillGradientSection) fillGradientSection.style.display = fin === 'gradient' ? 'grid' : 'none';
    if (imageFillSection) imageFillSection.style.display = fin === 'image' ? 'grid' : 'none';
    if (chromeReflectSection) chromeReflectSection.style.display = (fin === 'gradient' && st?.gradientId === 'chrome') ? 'block' : 'none';

    const gVal = Math.max(4, Math.min(48, Math.round(Number(st?.glowIntensity ?? 14))));
    if (glowIntensityInput) glowIntensityInput.value = String(gVal);
    if (glowIntensityVal) glowIntensityVal.textContent = String(gVal);

    const sVal = Math.max(10, Math.min(80, Math.round(Number(st?.staticRoughness ?? 45))));
    if (staticRoughnessInput) staticRoughnessInput.value = String(sVal);
    if (staticRoughnessVal) staticRoughnessVal.textContent = `${sVal}%`;

    const cVal = Math.max(10, Math.min(100, Math.round(Number(st?.chromeReflectiveness ?? 55))));
    if (chromeReflectInput) chromeReflectInput.value = String(cVal);
    if (chromeReflectVal) chromeReflectVal.textContent = `${cVal}%`;

    if (fillGradientGrid) {
      fillGradientGrid.querySelectorAll('[data-fill-grad]').forEach((b) => {
        b.classList.toggle('active', b.dataset.fillGrad === (st?.gradientId || 'rainbow'));
      });
    }
    if (fillGradientDirs) {
      fillGradientDirs.querySelectorAll('[data-fill-grad-dir]').forEach((b) => {
        b.classList.toggle('active', b.dataset.fillGradDir === (st?.gradientDirection || 'lr'));
      });
    }
    const oFin = (key === 'body' && state.outlineFx?.finish) ? state.outlineFx.finish : (st?.strokeFinish || 'solid');
    if (outlineFinishRow) {
      outlineFinishRow.querySelectorAll('[data-outline-finish]').forEach((b) => {
        b.classList.toggle('active', b.dataset.outlineFinish === oFin);
      });
    }
    if (outlineGradientSection) outlineGradientSection.style.display = oFin === 'gradient' ? 'grid' : 'none';
    const oGradId = (key === 'body' && state.outlineFx?.gradientId) ? state.outlineFx.gradientId : (st?.strokeGradientId || 'rainbow');
    const oGradDir = (key === 'body' && state.outlineFx?.gradientDirection) ? state.outlineFx.gradientDirection : (st?.strokeGradientDirection || 'lr');
    if (outlineGradientGrid) {
      outlineGradientGrid.querySelectorAll('[data-outline-grad]').forEach((b) => {
        b.classList.toggle('active', b.dataset.outlineGrad === oGradId);
      });
    }
    if (outlineGradientDirs) {
      outlineGradientDirs.querySelectorAll('[data-outline-grad-dir]').forEach((b) => {
        b.classList.toggle('active', b.dataset.outlineGradDir === oGradDir);
      });
    }
    finishRow.querySelectorAll('.finish').forEach((n) => n.classList.toggle('active', n.dataset.finish === fin));
    ctxFinishRow.querySelectorAll('.finish').forEach((n) => n.classList.toggle('active', n.dataset.finish === fin));
  }

  function updateFxNumber(prop, min, max, nextVal){
    const clamped = Math.max(min, Math.min(max, Math.round(Number(nextVal) || min)));
    targetsFor(state.selected).forEach((k) => {
      const st = getPartStyle(k);
      if (st) st[prop] = clamped;
    });
    applyAll();
    syncFxControlsFor(state.selected || 'body');
  }

  glowIntensityInput?.addEventListener('pointerdown', () => pushUndoHistory(), { capture: true });
  glowIntensityInput?.addEventListener('input', () => updateFxNumber('glowIntensity', 4, 48, glowIntensityInput.value));
  glowDecBtn?.addEventListener('click', () => { pushUndoHistory(); updateFxNumber('glowIntensity', 4, 48, (Number(glowIntensityInput?.value) || 14) - 2); });
  glowIncBtn?.addEventListener('click', () => { pushUndoHistory(); updateFxNumber('glowIntensity', 4, 48, (Number(glowIntensityInput?.value) || 14) + 2); });

  staticRoughnessInput?.addEventListener('pointerdown', () => pushUndoHistory(), { capture: true });
  staticRoughnessInput?.addEventListener('input', () => updateFxNumber('staticRoughness', 10, 80, staticRoughnessInput.value));
  staticDecBtn?.addEventListener('click', () => { pushUndoHistory(); updateFxNumber('staticRoughness', 10, 80, (Number(staticRoughnessInput?.value) || 45) - 5); });
  staticIncBtn?.addEventListener('click', () => { pushUndoHistory(); updateFxNumber('staticRoughness', 10, 80, (Number(staticRoughnessInput?.value) || 45) + 5); });

  chromeReflectInput?.addEventListener('pointerdown', () => pushUndoHistory(), { capture: true });
  chromeReflectInput?.addEventListener('input', () => updateFxNumber('chromeReflectiveness', 10, 100, chromeReflectInput.value));
  chromeDecBtn?.addEventListener('click', () => { pushUndoHistory(); updateFxNumber('chromeReflectiveness', 10, 100, (Number(chromeReflectInput?.value) || 55) - 5); });
  chromeIncBtn?.addEventListener('click', () => { pushUndoHistory(); updateFxNumber('chromeReflectiveness', 10, 100, (Number(chromeReflectInput?.value) || 55) + 5); });

  outlineColorWheel?.addEventListener('pointerdown', () => pushUndoHistory(), { capture: true });
  outlineColorWheel?.addEventListener('input', () => {
    setPlating(outlineColorWheel.value);
    if (outlineColorHex) outlineColorHex.textContent = outlineColorWheel.value.toUpperCase();
  });

  outlineFinishRow?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-outline-finish]');
    if (!btn) return;
    const val = btn.dataset.outlineFinish;
    pushUndoHistory();
    targetsFor(state.selected).forEach((k) => {
      const st = getPartStyle(k);
      if (!st) return;
      st.strokeFinish = val;
      if (val === 'gradient' && !st.strokeGradientId) {
        st.strokeGradientId = 'rainbow';
        st.strokeGradientDirection = st.strokeGradientDirection || 'lr';
      }
    });
    if (state.selected === 'all' || targetsFor(state.selected).includes('body')) {
      state.outlineFx = {
        finish: val,
        gradientId: (state.outlineFx && state.outlineFx.gradientId) || 'rainbow',
        gradientDirection: (state.outlineFx && state.outlineFx.gradientDirection) || 'lr',
      };
    }
    applyAll();
    syncFxControlsFor(state.selected || 'body');
  });

  uploadImageFillBtn?.addEventListener('click', () => imageFillInput?.click());
  clearImageFillBtn?.addEventListener('click', () => {
    pushUndoHistory();
    targetsFor(state.selected).forEach((k) => {
      const st = getPartStyle(k);
      if (!st) return;
      st.imageUrl = null;
      if (st.finish === 'image') st.finish = 'solid';
    });
    if (imageFillHint) imageFillHint.textContent = 'PNG/JPG/WebP auto-resized for Cloud Errls (256 KB max SVG).';
    applyAll();
    syncFxControlsFor(state.selected || 'body');
    updateBubbleFills();
  });
  imageFillInput?.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const fx = getDesignerFxApi();
    if (!fx || !fx.processImageFillFile) return;
    try {
      const res = await fx.processImageFillFile(file);
      pushUndoHistory();
      targetsFor(state.selected).forEach((k) => {
        const st = getPartStyle(k);
        if (!st) return;
        st.imageUrl = res.dataUrl;
        st.finish = 'image';
      });
      if (imageFillHint) {
        imageFillHint.textContent = res.warning || `Image loaded (~${Math.max(1, Math.round((res.bytes || 0) / 1024))} KB).`;
      }
      applyAll();
      syncFxControlsFor(state.selected || 'body');
      updateBubbleFills();
      if (res.warning) showToast(res.warning, { duration: 4800 });
    } catch (err) {
      showToast((err && err.message) || 'Could not load image.');
    }
  });

  function randomizeSelectedParts(){
    const keys = targetsFor(state.selected);
    if (!keys.length) return;
    pushUndoHistory();
    const finishes = ['solid', 'glow', 'glitter', 'static', 'gradient'];
    const fx = getDesignerFxApi();
    keys.forEach((key) => {
      const st = getPartStyle(key);
      if (!st) return;
      st.finish = randomChoice(finishes) || 'solid';
      st.color = randomChoice(palette) || '#7b5cff';
      if (st.finish === 'gradient' && fx) {
        st.gradientId = (randomChoice(fx.GRADIENTS) || fx.GRADIENTS[0]).id;
        st.gradientDirection = (randomChoice(fx.GRADIENT_DIRECTIONS) || fx.GRADIENT_DIRECTIONS[0]).id;
      }
      const pOpt = randomChoice(platingOpts);
      if (pOpt) setPartStroke(key, pOpt.stroke);
      applyRegionStrokeWidth(key, randomInt(2, 14));
      setPartGlitterGrad(key, null);
    });
    applyAll();
    syncFxControlsFor(state.selected || 'body');
    updateBubbleFills();
    renderPiecesTracker();
    showToast(`Randomized ${formatSelectionBadge(keys)} 🎲`);
  }
  randPartBtn?.addEventListener('click', randomizeSelectedParts);

  function randomizeDesign(){
    const platingOpt = randomChoice(platingOpts);
    if(platingOpt){ setAllPlating(platingOpt.stroke); }
    const outlineMin = +outlineW.min || 2;
    const outlineMax = +outlineW.max || 20;
    const nextOutline = randomInt(outlineMin, outlineMax);
    applyOutlineWidth(nextOutline);

    const finishes = ['solid','glow','glitter','static','gradient'];
    const fx = getDesignerFxApi();
    const wireMin = +wireW.min || 2;
    const wireMax = +wireW.max || 16;
    state.outlineFx = { finish: 'solid', gradientId: 'rainbow', gradientDirection: 'lr' };
    regionKeys.forEach((key)=>{
      const finish = randomChoice(finishes) || 'solid';
      const color = randomChoice(palette) || '#7b5cff';
      state.regions[key].finish = finish;
      state.regions[key].color = color;
      state.regions[key].strokeFinish = 'solid';
      if (finish === 'gradient' && fx) {
        state.regions[key].gradientId = (randomChoice(fx.GRADIENTS) || fx.GRADIENTS[0]).id;
        state.regions[key].gradientDirection = (randomChoice(fx.GRADIENT_DIRECTIONS) || fx.GRADIENT_DIRECTIONS[0]).id;
      }
      state.glitterGrads[key] = null;
      const width = randomInt(wireMin, wireMax);
      applyRegionStrokeWidth(key, width);
    });
    applyAll();
    selectRegion('body');
    updateBubbleFills();
    fitView();
  }
  randomizeBtn?.addEventListener('click', randomizeDesign);

  const presets = {
    nightMarket: {
      plating:'#11a39a',
      outlineW:8,
      regions:{
        body:{finish:'glitter',color:'#6f2dbd',wire:6},
        face:{finish:'none',color:'#ffffff',wire:6},
        eyeL:{finish:'solid',color:'#f1f5f9',wire:5},
        eyeR:{finish:'solid',color:'#f1f5f9',wire:5},
        mouth:{finish:'solid',color:'#f1f5f9',wire:5}
      }
    },
    glowGhost: {
      plating:'#0a0a0c',
      outlineW:7,
      regions:{
        body:{finish:'glow',color:'#dff3c2',wire:6},
        face:{finish:'glow',color:'#dff3c2',wire:6},
        eyeL:{finish:'none',color:'#000000',wire:6},
        eyeR:{finish:'none',color:'#000000',wire:6},
        mouth:{finish:'none',color:'#000000',wire:6}
      }
    },
    whiteOut: {
      plating:'#0a0a0c',
      outlineW:8,
      regions:{
        body:{finish:'solid',color:'#ffffff',wire:6},
        face:{finish:'solid',color:'#ffffff',wire:6},
        eyeL:{finish:'solid',color:'#ffffff',wire:6},
        eyeR:{finish:'solid',color:'#ffffff',wire:6},
        mouth:{finish:'solid',color:'#ffffff',wire:6}
      }
    },
    sunriseBloom: {
      plating:'#fbbf24',
      outlineW:7,
      regions:{
        body:{finish:'glitter',color:'#f472b6',wire:6},
        face:{finish:'solid',color:'#fde68a',wire:6},
        eyeL:{finish:'solid',color:'#312e81',wire:5},
        eyeR:{finish:'solid',color:'#312e81',wire:5},
        mouth:{finish:'solid',color:'#ef4444',wire:5}
      }
    },
    neonGrid: {
      plating:'#6366f1',
      outlineW:9,
      regions:{
        body:{finish:'solid',color:'#0ea5e9',wire:7},
        face:{finish:'solid',color:'#22d3ee',wire:6},
        eyeL:{finish:'solid',color:'#111827',wire:6},
        eyeR:{finish:'solid',color:'#111827',wire:6},
        mouth:{finish:'solid',color:'#facc15',wire:6}
      }
    },
    holoDream: {
      plating:'#eab308',
      outlineW:7,
      regions:{
        body:{finish:'glitter',color:'#a855f7',wire:6},
        face:{finish:'glow',color:'#c4b5fd',wire:6},
        eyeL:{finish:'solid',color:'#f5d0fe',wire:5},
        eyeR:{finish:'solid',color:'#f5d0fe',wire:5},
        mouth:{finish:'solid',color:'#f97316',wire:5}
      }
    },
    galaxyPop: {
      plating:'#6a43ff',
      outlineW:9,
      regions:{
        body:{finish:'glitter',color:'#7b5cff',wire:7},
        face:{finish:'glow',color:'#22d3ee',wire:6},
        eyeL:{finish:'solid',color:'#facc15',wire:6},
        eyeR:{finish:'solid',color:'#facc15',wire:6},
        mouth:{finish:'solid',color:'#fb7185',wire:5}
      }
    },
    citrusBurst: {
      plating:'#d9a1a0',
      outlineW:8,
      regions:{
        body:{finish:'solid',color:'#fde047',wire:6},
        face:{finish:'solid',color:'#f97316',wire:6},
        eyeL:{finish:'glow',color:'#facc15',wire:5},
        eyeR:{finish:'glow',color:'#facc15',wire:5},
        mouth:{finish:'solid',color:'#16a34a',wire:5}
      }
    },
    retroWave: {
      plating:'#2f7de1',
      outlineW:10,
      regions:{
        body:{finish:'solid',color:'#0ea5e9',wire:7},
        face:{finish:'solid',color:'#f472b6',wire:6},
        eyeL:{finish:'glitter',color:'#a855f7',wire:6},
        eyeR:{finish:'glitter',color:'#a855f7',wire:6},
        mouth:{finish:'solid',color:'#22c55e',wire:5}
      }
    },
    frostbite: {
      plating:'#c5ceda',
      outlineW:7,
      regions:{
        body:{finish:'solid',color:'#38bdf8',wire:6},
        face:{finish:'solid',color:'#e0f2fe',wire:6},
        eyeL:{finish:'glow',color:'#a5f3fc',wire:5},
        eyeR:{finish:'glow',color:'#a5f3fc',wire:5},
        mouth:{finish:'solid',color:'#0ea5e9',wire:5}
      }
    }
  };
  function applyPreset(name){
    const p = presets[name]; if(!p) return;
    state.outlineFx = { finish: 'solid', gradientId: 'rainbow', gradientDirection: 'lr' };
    setAllPlating(p.plating);
    applyOutlineWidth(p.outlineW);
    regionKeys.forEach(k=>{
      const cfg = p.regions[k]; if(!cfg) return;
      state.regions[k].finish = cfg.finish;
      state.regions[k].color = cfg.color;
      state.regions[k].strokeFinish = 'solid';
      state.glitterGrads[k] = null;
      applyRegionStrokeWidth(k, cfg.wire);
    });
    applyAll();
    selectRegion(state.selected || 'body');
    updateBubbleFills();
  }
  document.getElementById('presetNight').addEventListener('click', ()=> applyPreset('nightMarket'));
  document.getElementById('presetGlowGhost').addEventListener('click', ()=> applyPreset('glowGhost'));
  document.getElementById('presetWhiteOut').addEventListener('click', ()=> applyPreset('whiteOut'));
  document.getElementById('presetSunriseBloom').addEventListener('click', ()=> applyPreset('sunriseBloom'));
  document.getElementById('presetNeonGrid').addEventListener('click', ()=> applyPreset('neonGrid'));
  document.getElementById('presetHoloDream').addEventListener('click', ()=> applyPreset('holoDream'));
  document.getElementById('presetGalaxyPop').addEventListener('click', ()=> applyPreset('galaxyPop'));
  document.getElementById('presetCitrusBurst').addEventListener('click', ()=> applyPreset('citrusBurst'));
  document.getElementById('presetRetroWave').addEventListener('click', ()=> applyPreset('retroWave'));
  document.getElementById('presetFrostbite').addEventListener('click', ()=> applyPreset('frostbite'));

  let snapshot=null;
  function captureInitialSnapshot(){
    snapshot = {
      outline:{ d:outline.getAttribute('d'), stroke:outline.getAttribute('stroke'), w:outline.getAttribute('stroke-width') },
      regions: regionKeys.reduce((acc,k)=>{ acc[k] = regionGs[k].innerHTML; return acc; }, {}),
      state: JSON.parse(JSON.stringify(state)),
      viewBox: svgEl.getAttribute('viewBox')
    };
  }
  function resetAll(){
    if(!snapshot) return;
    const glitterLayer = document.getElementById('glitter-layer');
    if (glitterLayer) glitterLayer.innerHTML = '';
    outline.setAttribute('d', snapshot.outline.d);
    outline.setAttribute('stroke', snapshot.outline.stroke);
    outline.setAttribute('stroke-width', snapshot.outline.w);
    outline.removeAttribute('transform');
    if (stageRoot) stageRoot.removeAttribute('transform');
    BASE_REGION_KEYS.forEach(k=>{
      regionGs[k].innerHTML = snapshot.regions[k];
      regionGs[k].removeAttribute('transform');
      const t = findPaintable(regionGs[k]) || regionGs[k].firstElementChild;
      regions[k] = t || null;
      if(regions[k]){ attachRegionInteractions(k, regions[k]); captureBaseBBox(k, regions[k]); }
    });
    const nextState = JSON.parse(JSON.stringify(snapshot.state));
    nextState.wholeFlip = nextState.wholeFlip || { flipX: 1, flipY: 1 };
    nextState.outlineFx = nextState.outlineFx || { finish: 'solid', gradientId: 'rainbow', gradientDirection: 'lr' };
    nextState.accessory = nextState.accessory || 'none';
    nextState.extraParts = Array.isArray(nextState.extraParts) ? nextState.extraParts : [];
    nextState.transforms = nextState.transforms || {};
    BASE_REGION_KEYS.forEach((k) => { if (!nextState.transforms[k]) nextState.transforms[k] = defTransform(); });
    Object.assign(state, nextState);
    if (outlineW && state.outlineW) outlineW.value = String(state.outlineW);
    if (outlineWNum && state.outlineW) outlineWNum.value = String(state.outlineW);
    BASE_REGION_KEYS.forEach(applyPartTransform);
    renderExtraParts();
    applyAll();
    computeWholeCenter();
    applyWholeFlip();
    syncAccessoryButtons();
    svgEl.setAttribute('viewBox', snapshot.viewBox);
    selectRegion(state.selected || 'body');
    updateBubbleFills();
    fitView();
  }
  resetAllBtn.addEventListener('click', ()=>{ if(confirm('Reset everything back to when the SVG was loaded?')) resetAll(); });

  const splitter = document.getElementById('splitter');
  let dragging=false, startX=0, startW=0;
  function applyDensityForWidth(w){
    document.body.classList.remove('dense','cozy','roomy');
    if(w<360) document.body.classList.add('dense');
    else if(w<440) document.body.classList.add('cozy');
    else document.body.classList.add('roomy');
  }
  splitter.addEventListener('pointerdown', e=>{
    dragging=true; startX=e.clientX;
    startW=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sidebar'))||340;
    splitter.setPointerCapture(e.pointerId);
  });
  splitter.addEventListener('pointermove', e=>{
    if(!dragging) return;
    const dx=e.clientX-startX;
    // Controls sit on the right now: dragging the splitter left widens them.
    const w=Math.max(320, Math.min(560, startW-dx));
    document.documentElement.style.setProperty('--sidebar', w+'px');
    applyDensityForWidth(w);
  });
  splitter.addEventListener('pointerup', ()=> dragging=false);

  togglePanelBtn?.addEventListener('click', ()=>{
    const hidden = leftPanel.hasAttribute('hidden');
    if(hidden) leftPanel.removeAttribute('hidden'); else leftPanel.setAttribute('hidden','');
  });

  async function loadDefaultMold() {
    const url = window.pinDesignerDefaultMoldUrl;
    if (url) {
      try {
        const res = await fetch(url, { cache: 'no-cache' });
        if (res.ok) {
          const text = await res.text();
          const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
          if (doc && doc.documentElement) {
            await importFromDoc(doc);
            return true;
          }
        }
      } catch (error) {
        console.warn('Default mold fetch failed', error);
      }
    }
    const embed = document.getElementById('defaultMold');
    if (embed && embed.textContent) {
      const doc = new DOMParser().parseFromString(embed.textContent, 'image/svg+xml');
      await importFromDoc(doc);
      return true;
    }
    return false;
  }

  bubbleRow.addEventListener('click', (e)=>{
    const b=e.target.closest('.bubble'); if(!b) return;
    const r = b.dataset.region;
    if (e.shiftKey || e.metaKey || e.ctrlKey || multiSelectMode) {
      toggleRegionInSelection(r);
    } else {
      selectRegion(r);
    }
  });
  selectAllRegionsBtn?.addEventListener('click', ()=> setSelectedRegions(visibleRegionKeys(), visibleRegionKeys()[0]));
  selectFeaturesBtn?.addEventListener('click', ()=> setSelectedRegions(['eyeL','eyeR','mouth'], 'eyeL'));
  multiSelectToggle?.addEventListener('click', ()=> setMultiSelectMode(!multiSelectMode));

  wheel.addEventListener('input', ()=>{ setRegionColor(state.selected, wheel.value); const wh=document.getElementById('wheelHex'); if(wh) wh.textContent=wheel.value.toUpperCase(); });

  // Full Errl <-> Face / Avatar mode toggle + two-way Portal & Forum sync
  let savedFullViewBox = null;
  const modeFullBtn = document.getElementById('modeFullErrl');
  const modeFaceBtn = document.getElementById('modeFaceAvatar');
  const syncStatusMsg = document.getElementById('syncStatusMsg');

  function getHostSession(){
    try { return window.errlSession || (window.parent && window.parent !== window && window.parent.errlSession) || null; } catch(_) { return null; }
  }
  function getHostSync(){
    try { return window.ErrlDesignSync || (window.parent && window.parent !== window && window.parent.ErrlDesignSync) || null; } catch(_) { return null; }
  }
  function setSyncMsg(msg){
    if(syncStatusMsg) syncStatusMsg.textContent = msg || '';
  }

  function setDesignerViewMode(nextMode){
    const isFace = nextMode === 'face';
    designerViewMode = isFace ? 'face' : 'full';
    if(modeFullBtn){
      modeFullBtn.classList.toggle('active', !isFace);
      modeFullBtn.setAttribute('aria-pressed', !isFace ? 'true' : 'false');
    }
    if(modeFaceBtn){
      modeFaceBtn.classList.toggle('active', isFace);
      modeFaceBtn.setAttribute('aria-pressed', isFace ? 'true' : 'false');
    }
    const bodyG = document.getElementById('region-body');
    const bodyGlitter = document.getElementById('glitter-region-body');
    if(bodyG) bodyG.style.display = isFace ? 'none' : '';
    if(outline) outline.style.display = isFace ? 'none' : '';
    if(bodyGlitter) bodyGlitter.style.display = isFace ? 'none' : '';
    bubbleRow.querySelectorAll('.bubble[data-region="all"], .bubble[data-region="body"]').forEach((b)=>{
      b.style.display = isFace ? 'none' : '';
    });
    renderExtraParts();
    if(isFace){
      if(!savedFullViewBox) savedFullViewBox = { ...vb };
      fitFaceViewTransformed();
      const filtered = (state.selectedRegions || [state.selected]).filter((k) => {
        if (k === 'body' || k === 'all') return false;
        const ex = findExtraPart(k);
        return !(ex && ex.sourceRegion === 'body');
      });
      setSelectedRegions(filtered.length ? filtered : ['face']);
      if(state.regions.face && state.regions.face.finish === 'none'){
        state.regions.face.finish = 'solid';
        state.regions.face.color = state.regions.face.color || '#ffffff';
        applyPaint('face');
        updateBubbleFills();
      }
    } else {
      setSelectedRegions(state.selectedRegions || [state.selected], state.selected);
      if(savedFullViewBox){
        vb = { ...savedFullViewBox };
        setViewBox();
      } else {
        fitView();
      }
    }
    renderSelectionOverlay();
  }
  modeFullBtn?.addEventListener('click', ()=> setDesignerViewMode('full'));
  modeFaceBtn?.addEventListener('click', ()=> setDesignerViewMode('face'));

  function buildFullSvgRestoringHidden(){
    const wasFace = designerViewMode === 'face';
    if(wasFace) setDesignerViewMode('full');
    const out = buildStandaloneSVG();
    if(wasFace) setDesignerViewMode('face');
    return out;
  }

  // --- Undo / Redo history stack ---
  const undoBtn = document.getElementById('undoBtn');
  const redoBtn = document.getElementById('redoBtn');
  const undoStack = [];
  const redoStack = [];
  let isApplyingHistory = false;

  function captureStyleState(){
    return {
      plating: state.plating,
      selected: state.selected,
      selectedRegions: [...(state.selectedRegions || [state.selected || 'body'])],
      outlineW: state.outlineW || 8,
      outlineFx: state.outlineFx ? { ...state.outlineFx } : { finish: 'solid', gradientId: 'rainbow', gradientDirection: 'lr' },
      accessory: state.accessory || 'none',
      wholeFlip: { flipX: state.wholeFlip?.flipX === -1 ? -1 : 1, flipY: state.wholeFlip?.flipY === -1 ? -1 : 1 },
      transforms: JSON.parse(JSON.stringify(state.transforms)),
      extraParts: JSON.parse(JSON.stringify(state.extraParts)),
      strokes: { ...state.strokes },
      wires: { ...state.wires },
      glitterGrads: { ...state.glitterGrads },
      regions: JSON.parse(JSON.stringify(state.regions)),
    };
  }
  function updateUndoButtons(){
    if (undoBtn) undoBtn.disabled = undoStack.length === 0;
    if (redoBtn) redoBtn.disabled = redoStack.length === 0;
  }
  function pushUndoHistory(){
    if (isApplyingHistory) return;
    undoStack.push(captureStyleState());
    if (undoStack.length > 40) undoStack.shift();
    redoStack.length = 0;
    updateUndoButtons();
  }
  function restoreStyleState(snap){
    if (!snap) return;
    isApplyingHistory = true;
    try {
      state.plating = snap.plating;
      state.outlineFx = snap.outlineFx ? { ...snap.outlineFx } : { finish: 'solid', gradientId: 'rainbow', gradientDirection: 'lr' };
      state.accessory = snap.accessory || 'none';
      if (outline) outline.setAttribute('stroke', snap.plating);
      applyOutlineWidth(snap.outlineW || 8);
      state.wholeFlip = snap.wholeFlip ? { ...snap.wholeFlip } : { flipX: 1, flipY: 1 };
      state.transforms = snap.transforms ? JSON.parse(JSON.stringify(snap.transforms)) : {};
      state.extraParts = Array.isArray(snap.extraParts) ? JSON.parse(JSON.stringify(snap.extraParts)) : [];
      BASE_REGION_KEYS.forEach((k) => {
        if (!state.transforms[k]) state.transforms[k] = defTransform();
        if (snap.regions[k]) state.regions[k] = { ...defaultRegionFx(k), ...snap.regions[k] };
        state.glitterGrads[k] = (snap.glitterGrads && snap.glitterGrads[k]) || null;
        const stCol = (snap.strokes && snap.strokes[k]) || snap.plating;
        state.strokes[k] = stCol;
        if (snap.wires && snap.wires[k]) applyRegionStrokeWidth(k, snap.wires[k]);
        applyPartTransform(k);
      });
      renderExtraParts();
      applyAll();
      applyWholeFlip();
      syncAccessoryButtons();
      setSelectedRegions(snap.selectedRegions || [snap.selected || 'body'], snap.selected);
      updateBubbleFills();
    } finally {
      isApplyingHistory = false;
      updateUndoButtons();
    }
  }
  function doUndo(){
    if (!undoStack.length) return;
    redoStack.push(captureStyleState());
    restoreStyleState(undoStack.pop());
    setSyncMsg('Undid last change');
    showToast('Undid last change');
  }
  function doRedo(){
    if (!redoStack.length) return;
    undoStack.push(captureStyleState());
    restoreStyleState(redoStack.pop());
    setSyncMsg('Redid change');
    showToast('Redid change');
  }
  undoBtn?.addEventListener('click', doUndo);
  redoBtn?.addEventListener('click', doRedo);
  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);
    const anyDialogOpen = document.querySelector('dialog[open]');
    if (e.key === 'Escape') {
      hideCtx();
      return;
    }
    if (anyDialogOpen || isTyping) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      e.preventDefault();
      doUndo();
      return;
    }
    if (mod && ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y')) {
      e.preventDefault();
      doRedo();
      return;
    }
    if (mod && e.key.toLowerCase() === 'd') {
      e.preventDefault();
      duplicateParts();
      return;
    }
    if (mod && e.key.toLowerCase() === 'c') {
      partClipboard = targetsFor(state.selected).filter((k) => Boolean(getPartElement(k)));
      if (partClipboard.length) showToast(`Copied ${formatSelectionBadge(partClipboard)} — press ⌘/Ctrl+V to paste`);
      return;
    }
    if (mod && e.key.toLowerCase() === 'v' && partClipboard.length) {
      e.preventDefault();
      duplicateParts(partClipboard);
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      const copies = (state.selectedRegions || []).filter((k) => !isBaseRegion(k));
      if (copies.length) {
        e.preventDefault();
        deleteExtraParts(copies);
      }
      return;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      const step = e.shiftKey ? 24 : 8;
      const dx = e.key === 'ArrowLeft' ? -step : (e.key === 'ArrowRight' ? step : 0);
      const dy = e.key === 'ArrowUp' ? -step : (e.key === 'ArrowDown' ? step : 0);
      const keys = targetsFor(state.selected);
      if (!keys.length) return;
      e.preventDefault();
      pushUndoHistory();
      keys.forEach((k) => {
        const t = getPartTransform(k);
        t.x = roundNum((t.x || 0) + dx * (state.wholeFlip.flipX === -1 ? -1 : 1));
        t.y = roundNum((t.y || 0) + dy * (state.wholeFlip.flipY === -1 ? -1 : 1));
        applyPartTransform(k);
      });
      renderSelectionOverlay();
      return;
    }
    if (!mod && e.key === '[') {
      e.preventDefault();
      partScaleDec?.click();
      return;
    }
    if (!mod && e.key === ']') {
      e.preventDefault();
      partScaleInc?.click();
      return;
    }
    if (!mod && e.key === '{') {
      e.preventDefault();
      partRotateDec?.click();
      return;
    }
    if (!mod && e.key === '}') {
      e.preventDefault();
      partRotateInc?.click();
      return;
    }
    if (!mod && e.key.toLowerCase() === 'r') {
      e.preventDefault();
      randomizeSelectedParts();
      return;
    }
  });
  // Record undo checkpoints on palette/plating/finish/preset/randomize interactions
  [platingSwatches, colorSwatches, finishRow, ctxFinishRow, document.getElementById('presetsRow'), glitterChipsEl].forEach((el) => {
    el?.addEventListener('pointerdown', () => pushUndoHistory(), { capture: true });
  });
  [wheel, ctxColor, outlineW, wireW, resetWiresBtn].forEach((el) => {
    el?.addEventListener('pointerdown', () => pushUndoHistory(), { capture: true });
  });
  randomizeBtn?.addEventListener('pointerdown', () => pushUndoHistory(), { capture: true });

  // --- Fullscreen toggle ---
  document.getElementById('toggleFullscreenBtn')?.addEventListener('click', async () => {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'errl-designer:toggle-fullscreen' }, '*');
      return;
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {}
  });

  // --- Save helpers with automatic Previous-Live backup ---
  async function saveToPortalHome(){
    const fullSvg = buildFullSvgRestoringHidden();
    try {
      const existing = localStorage.getItem('errlCustomizedSvg');
      if (existing && existing.includes('<svg')) {
        localStorage.setItem(ERRL_PREV_HOME_KEY, existing);
      }
    } catch(_) {}
    const syncApi = getHostSync();
    if(syncApi && syncApi.saveHomeErrlSvg(fullSvg)){
      setSyncMsg('Saved to Portal Home ✓ (previous backed up)');
      return true;
    }
    try {
      localStorage.setItem('errlCustomizedSvg', fullSvg);
      setSyncMsg('Saved to Portal Home ✓ (previous backed up)');
      return true;
    } catch(_) {
      setSyncMsg('Could not save to storage.');
      return false;
    }
  }

  async function publishToForumAvatar(){
    const sessionApi = getHostSession();
    const syncApi = getHostSync();
    let snap = sessionApi?.getCachedSessionSnapshot?.() || null;
    if(!snap?.user && sessionApi?.getSession){
      snap = await sessionApi.getSession({ forceRefresh: !snap?.connected });
    }
    if(!sessionApi || !snap?.user){
      setSyncMsg('Sign in via the header Sign in menu first.');
      try { (window.parent?.errlOpenAccountPopover || window.parent?.errlOpenBrowseDrawer)?.(); } catch(_) {}
      return false;
    }
    setSyncMsg('Backing up previous & uploading to Forum…');
    try {
      if (snap.user.avatarUrl) {
        try {
          const prevRes = await fetch(snap.user.avatarUrl);
          if (prevRes.ok) {
            const prevTxt = await prevRes.text();
            if (prevTxt && prevTxt.includes('<svg')) localStorage.setItem(ERRL_PREV_FORUM_KEY, prevTxt);
          }
        } catch(_) {}
      }
      const fullSvg = buildFullSvgRestoringHidden();
      const extracted = syncApi ? syncApi.extractFaceFromFullSvg(fullSvg, { source: 'errl-designer' }) : null;
      const svgPayload = (hasCustomTransformsOrExtras() || !extracted) ? buildFaceOnlySVG() : extracted.svg;
      const pushLayers = [];
      ['face', 'eyeL', 'eyeR', 'mouth'].forEach((k) => {
        const el = getPartElement(k);
        const st = state.regions[k] || {};
        if (!el) return;
        const d = el.getAttribute('d') || '';
        if (!d) return;
        if (!baseBBoxes[k]) captureBaseBBox(k, el);
        const box = baseBBoxes[k] || FORUM_FACE_CENTER;
        const forumT = convertDesignerTransformToForum(getPartTransform(k), box.cx, box.cy);
        const type = k === 'face' ? 'face' : k === 'mouth' ? 'mouth' : 'eye';
        pushLayers.push({
          id: k,
          type,
          d,
          color: st.color || defaultRegionColors[k] || '#ffffff',
          finish: st.finish || 'solid',
          gradientId: st.gradientId || undefined,
          gradientDirection: st.gradientDirection || undefined,
          gradientUrl: st.finish === 'gradient' && st.gradientId ? `url(#${st.gradientId}-${st.gradientDirection || 'lr'})` : undefined,
          glowIntensity: st.glowIntensity ?? 14,
          staticRoughness: st.staticRoughness ?? (k === 'face' ? 45 : k === 'mouth' ? 25 : 35),
          chromeReflectiveness: st.chromeReflectiveness ?? (k === 'face' ? 60 : k === 'mouth' ? 35 : 45),
          imageUrl: st.finish === 'image' ? (st.imageUrl || undefined) : undefined,
          stroke: state.strokes[k] || state.plating || '#e5eef7',
          strokeWidth: Math.max(1, Math.min(25, Math.round(Number(toSvgStrokeWidth(state.wires[k] || 6)) || 4))),
          strokeFinish: st.strokeFinish || 'solid',
          strokeGradientId: st.strokeGradientId || undefined,
          strokeGradientDirection: st.strokeGradientDirection || undefined,
          strokeGradientUrl: st.strokeFinish === 'gradient' && st.strokeGradientId ? `url(#${st.strokeGradientId}-${st.strokeGradientDirection || 'lr'})` : undefined,
          ...forumT,
        });
      });
      state.extraParts.forEach((p) => {
        if (p.visible === false || p.sourceRegion === 'body' || !p.d) return;
        const el = getPartElement(p.id);
        if (el && !baseBBoxes[p.id]) captureBaseBBox(p.id, el);
        const box = baseBBoxes[p.id] || FORUM_FACE_CENTER;
        const forumT = convertDesignerTransformToForum(getPartTransform(p.id), box.cx, box.cy);
        const type = p.sourceRegion === 'mouth' ? 'mouth' : p.sourceRegion === 'face' ? 'face' : 'eye';
        pushLayers.push({
          id: `${type}-${p.id}`,
          type,
          d: p.d,
          color: p.color || '#0a0a0a',
          finish: p.finish || 'solid',
          gradientId: p.gradientId || undefined,
          gradientDirection: p.gradientDirection || undefined,
          gradientUrl: p.finish === 'gradient' && p.gradientId ? `url(#${p.gradientId}-${p.gradientDirection || 'lr'})` : undefined,
          glowIntensity: p.glowIntensity ?? 14,
          staticRoughness: p.staticRoughness ?? 35,
          chromeReflectiveness: p.chromeReflectiveness ?? 45,
          imageUrl: p.finish === 'image' ? (p.imageUrl || undefined) : undefined,
          stroke: p.stroke || state.plating || '#e5eef7',
          strokeWidth: Math.max(1, Math.min(25, Math.round(Number(toSvgStrokeWidth(p.wire || 6)) || 4))),
          strokeFinish: p.strokeFinish || 'solid',
          strokeGradientId: p.strokeGradientId || undefined,
          strokeGradientDirection: p.strokeGradientDirection || undefined,
          strokeGradientUrl: p.strokeFinish === 'gradient' && p.strokeGradientId ? `url(#${p.strokeGradientId}-${p.strokeGradientDirection || 'lr'})` : undefined,
          ...forumT,
        });
      });
      const statePayload = {
        ...(extracted?.avatarState || {}),
        layers: pushLayers.length >= 4 ? pushLayers : (extracted?.avatarState?.layers || []),
        accessory: ACCESSORIES_ENABLED ? (state.accessory || extracted?.avatarState?.accessory || 'none') : 'none',
        source: 'errl-designer',
      };
      const res = await sessionApi.uploadForumAvatar({ svg: svgPayload, state: statePayload });
      setSyncMsg(res.ok ? 'Forum Avatar updated ✓ (previous backed up)' : (res.error || 'Upload failed.'));
      return Boolean(res.ok);
    } catch(_) {
      setSyncMsg('Forum upload failed.');
      return false;
    }
  }

  document.getElementById('syncUseHome')?.addEventListener('click', saveToPortalHome);

  document.getElementById('syncLoadHome')?.addEventListener('click', async ()=>{
    try {
      const syncApi = getHostSync();
      const homeSvg = syncApi ? await syncApi.getFullHomeErrlSvg() : localStorage.getItem('errlCustomizedSvg');
      if(!homeSvg || !homeSvg.includes('<svg')){
        setSyncMsg('No saved Portal Home Errl found yet.');
        return;
      }
      pushUndoHistory();
      const doc = new DOMParser().parseFromString(homeSvg, 'image/svg+xml');
      await importFromDoc(doc);
      if(designerViewMode === 'face') setDesignerViewMode('face');
      setSyncMsg('Loaded Portal Home Errl ✓');
    } catch(_) {
      setSyncMsg('Could not load Portal Home Errl.');
    }
  });

  document.getElementById('syncPushForum')?.addEventListener('click', publishToForumAvatar);

  document.getElementById('syncRestorePrev')?.addEventListener('click', async () => {
    try {
      const prevHome = localStorage.getItem(ERRL_PREV_HOME_KEY);
      if (prevHome && prevHome.includes('<svg')) {
        pushUndoHistory();
        const doc = new DOMParser().parseFromString(prevHome, 'image/svg+xml');
        await importFromDoc(doc);
        if (designerViewMode === 'face') setDesignerViewMode('face');
        setSyncMsg('Restored previous Portal Home Errl into canvas ✓');
        return;
      }
      setSyncMsg('No previous backup saved yet (backups are saved automatically when you publish).');
    } catch (_) {
      setSyncMsg('Could not restore previous backup.');
    }
  });

  // --- MySpace-style Live Preview modal before saving ---
  const livePreviewDialog = document.getElementById('errlLivePreviewDialog');
  let lpBlobUrls = [];
  function clearPreviewBlobs(){
    lpBlobUrls.forEach((u) => { try { URL.revokeObjectURL(u); } catch {} });
    lpBlobUrls = [];
  }
  function openLivePreviewDialog(){
    if (!livePreviewDialog) return;
    clearPreviewBlobs();
    const fullSvg = buildFullSvgRestoringHidden();
    const syncApi = getHostSync();
    const extracted = syncApi ? syncApi.extractFaceFromFullSvg(fullSvg, { source: 'errl-designer' }) : null;
    const faceSvg = (hasCustomTransformsOrExtras() || !extracted) ? buildFaceOnlySVG() : extracted.svg;

    const fullUrl = URL.createObjectURL(new Blob([fullSvg], { type: 'image/svg+xml' }));
    const faceUrl = URL.createObjectURL(new Blob([faceSvg], { type: 'image/svg+xml' }));
    lpBlobUrls.push(fullUrl, faceUrl);

    const pImg = document.getElementById('lpPortalImg');
    const fLg = document.getElementById('lpForumAvatarLg');
    const fSm = document.getElementById('lpForumAvatarSm');
    const orb = document.getElementById('lpCornerOrb');
    if (pImg) pImg.src = fullUrl;
    if (fLg) fLg.src = faceUrl;
    if (fSm) fSm.src = faceUrl;
    if (orb) orb.src = faceUrl;

    if (typeof livePreviewDialog.showModal === 'function') livePreviewDialog.showModal();
    else livePreviewDialog.setAttribute('open', '');
  }
  function closeLivePreviewDialog(){
    if (!livePreviewDialog) return;
    if (typeof livePreviewDialog.close === 'function') livePreviewDialog.close();
    else livePreviewDialog.removeAttribute('open');
    clearPreviewBlobs();
  }
  document.getElementById('openLivePreview')?.addEventListener('click', openLivePreviewDialog);
  document.getElementById('syncPreviewBtn')?.addEventListener('click', openLivePreviewDialog);
  document.getElementById('closeLivePreview')?.addEventListener('click', closeLivePreviewDialog);
  document.getElementById('lpKeepEditing')?.addEventListener('click', closeLivePreviewDialog);
  livePreviewDialog?.addEventListener('close', clearPreviewBlobs);
  document.getElementById('lpSaveHome')?.addEventListener('click', async () => {
    await saveToPortalHome();
    closeLivePreviewDialog();
  });
  document.getElementById('lpSaveForum')?.addEventListener('click', async () => {
    await publishToForumAvatar();
    closeLivePreviewDialog();
  });
  document.getElementById('lpSaveBoth')?.addEventListener('click', async () => {
    await saveToPortalHome();
    await publishToForumAvatar();
    closeLivePreviewDialog();
  });

  function applyMergedFaceStyles(merged){
    if (!merged || !merged.faceStyles) return 0;
    ['face','eyeL','eyeR','mouth'].forEach((k)=>{
      const st = merged.faceStyles[k];
      if(!st) return;
      state.regions[k] = {
        ...defaultRegionFx(k),
        ...state.regions[k],
        color: st.color || state.regions[k].color,
        finish: st.finish || 'solid',
        gradientId: st.gradientId || state.regions[k].gradientId || 'rainbow',
        gradientDirection: st.gradientDirection || state.regions[k].gradientDirection || 'lr',
        glowIntensity: Number.isFinite(Number(st.glowIntensity)) ? Number(st.glowIntensity) : state.regions[k].glowIntensity,
        staticRoughness: Number.isFinite(Number(st.staticRoughness)) ? Number(st.staticRoughness) : state.regions[k].staticRoughness,
        chromeReflectiveness: Number.isFinite(Number(st.chromeReflectiveness)) ? Number(st.chromeReflectiveness) : state.regions[k].chromeReflectiveness,
        imageUrl: st.imageUrl || (st.finish === 'image' ? state.regions[k].imageUrl : null),
        strokeFinish: st.strokeFinish || 'solid',
        strokeGradientId: st.strokeGradientId || 'rainbow',
        strokeGradientDirection: st.strokeGradientDirection || 'lr',
      };
      state.glitterGrads[k] = null;
      if (st.stroke && st.stroke !== 'none' && !String(st.stroke).startsWith('url(')) {
        state.strokes[k] = st.stroke;
      }
      if (st.strokeWidth) {
        applyRegionStrokeWidth(k, fromSvgStrokeWidth(st.strokeWidth, false, 2, 16, state.wires[k] || 6));
      }
      const el = getPartElement(k);
      if (el && !baseBBoxes[k]) captureBaseBBox(k, el);
      const box = baseBBoxes[k] || FORUM_FACE_CENTER;
      const hasT =
        (Number(st.x) || 0) !== 0 ||
        (Number(st.y) || 0) !== 0 ||
        (Number.isFinite(Number(st.scale)) && Number(st.scale) !== 1) ||
        (Number(st.rotation) || 0) !== 0 ||
        Number(st.flipX) === -1 ||
        Number(st.flipY) === -1;
      state.transforms[k] = hasT
        ? convertForumTransformToDesigner(st, box.cx, box.cy)
        : defTransform();
      applyPartTransform(k);
    });

    // Replace previously pulled face-sourced extra parts while preserving body copies
    state.extraParts = state.extraParts.filter((p) => p.sourceRegion === 'body');
    const incomingExtras = Array.isArray(merged.extraLayers) ? merged.extraLayers : [];
    const addedParts = [];
    incomingExtras.forEach((extra) => {
      if (!extra) return;
      const dTrim = String(extra.d || '').trim();
      const sourceRegion = extra.type === 'mouth'
        ? 'mouth'
        : extra.type === 'face'
          ? 'face'
          : (/^M\s*726\s+396/i.test(dTrim) ? 'eyeR' : 'eyeL');
      const baseEl = getPartElement(sourceRegion);
      const d = dTrim || (baseEl ? baseEl.getAttribute('d') : '') || '';
      if (!d) return;
      const id = `copy-${sourceRegion}-${++copyCounter}-${Date.now().toString(36).slice(-3)}`;
      const part = {
        id,
        sourceRegion,
        label: makeNextLabel(sourceRegion),
        d,
        visible: true,
        finish: extra.finish || 'solid',
        color: extra.color || defaultRegionColors[sourceRegion] || '#0a0a0a',
        stroke: (extra.stroke && extra.stroke !== 'none' && !String(extra.stroke).startsWith('url('))
          ? extra.stroke
          : state.plating,
        wire: extra.strokeWidth
          ? fromSvgStrokeWidth(extra.strokeWidth, false, 2, 16, 6)
          : 6,
        glitterGrad: null,
        glowIntensity: Number.isFinite(Number(extra.glowIntensity)) ? Number(extra.glowIntensity) : 14,
        staticRoughness: Number.isFinite(Number(extra.staticRoughness)) ? Number(extra.staticRoughness) : 35,
        chromeReflectiveness: Number.isFinite(Number(extra.chromeReflectiveness)) ? Number(extra.chromeReflectiveness) : 45,
        gradientId: extra.gradientId || 'rainbow',
        gradientDirection: extra.gradientDirection || 'lr',
        imageUrl: extra.finish === 'image' ? (extra.imageUrl || null) : null,
        strokeFinish: extra.strokeFinish || 'solid',
        strokeGradientId: extra.strokeGradientId || 'rainbow',
        strokeGradientDirection: extra.strokeGradientDirection || 'lr',
        transform: defTransform(),
        _forumTransform: extra,
      };
      state.extraParts.push(part);
      addedParts.push(part);
    });

    if (merged.accessory !== undefined) {
      state.accessory = ACCESSORIES_ENABLED ? (merged.accessory || 'none') : 'none';
      syncAccessoryButtons();
    }

    renderExtraParts();
    addedParts.forEach((part) => {
      const box = baseBBoxes[part.id] || FORUM_FACE_CENTER;
      part.transform = convertForumTransformToDesigner(part._forumTransform, box.cx, box.cy);
      delete part._forumTransform;
      applyPartTransform(part.id);
    });

    applyAll();
    renderPiecesTracker();
    renderSelectionOverlay();
    selectRegion(state.selected || 'body');
    updateBubbleFills();
    return addedParts.length;
  }

  document.getElementById('syncPullForum')?.addEventListener('click', async ()=>{
    const sessionApi = getHostSession();
    const syncApi = getHostSync();
    let snap = null;
    if (sessionApi?.getSession) {
      try {
        snap = await sessionApi.getSession({ forceRefresh: true });
      } catch (_) {}
    }
    if (!snap?.user && sessionApi?.getCachedSessionSnapshot) {
      snap = sessionApi.getCachedSessionSnapshot();
    }
    if(!sessionApi || !snap?.user){
      setSyncMsg('Sign in via the header Sign in menu first.');
      try { (window.parent?.errlOpenAccountPopover || window.parent?.errlOpenBrowseDrawer)?.(); } catch(_) {}
      return;
    }
    setSyncMsg('Pulling Forum avatar face…');
    try {
      const user = snap.user;
      let avatarSvg = null;
      if(user.avatarUrl){
        const r = await fetch(user.avatarUrl, { cache: 'no-store' });
        if(r.ok) avatarSvg = await r.text();
      }
      const fullSvg = buildFullSvgRestoringHidden();
      const merged = syncApi?.mergeFaceIntoFullSvg(fullSvg, {
        avatarSvg,
        avatarState: user.avatarState || null,
      });
      if(!merged || !merged.faceStyles){
        setSyncMsg('No custom Forum avatar face found.');
        return;
      }
      pushUndoHistory();
      const extraCount = applyMergedFaceStyles(merged);
      const msg = extraCount > 0
        ? `Forum face & ${extraCount} extra piece${extraCount === 1 ? '' : 's'} pulled ✓`
        : 'Forum face & FX applied (body preserved) ✓';
      setSyncMsg(msg);
      showToast(msg);
    } catch(_) {
      setSyncMsg('Could not pull Forum avatar.');
    }
  });

  renderPlating();
  renderPalette();
  renderGradientControls();
  renderAccessoryControls();
  bindFinishRow(finishRow);
  bindFinishRow(ctxFinishRow);
  selectRegion('body');
  updateBubbleFills();
  refreshCloudStatusBar();

  const cloudBridge = getDesignerCloudApi();
  if (cloudBridge && typeof cloudBridge.subscribeSessionUpdates === 'function') {
    cloudBridge.subscribeSessionUpdates(async () => {
      await refreshCloudStatusBar();
      if (pinAssetBridge.listWithMeta) {
        try {
          const res = await pinAssetBridge.listWithMeta();
          if (res?.meta) updateLibraryCountBadge(res.meta.savedCount);
        } catch (_) {}
      }
      if (isLibraryOpen()) refreshLibrary();
    });
  }

  const initialModeParam = (() => {
    try {
      const own = new URLSearchParams(window.location.search).get('mode');
      if (own) return own.toLowerCase();
      if (window.parent && window.parent !== window) {
        return (new URLSearchParams(window.parent.location.search).get('mode') || '').toLowerCase();
      }
    } catch (_) {}
    return '';
  })();

  const initialDesignParam = (() => {
    try {
      const own = new URLSearchParams(window.location.search).get('design');
      if (own) return own;
      if (window.parent && window.parent !== window) {
        return new URLSearchParams(window.parent.location.search).get('design') || '';
      }
    } catch (_) {}
    return '';
  })();

  loadDefaultMold()
    .catch(() => fitView())
    .finally(async () => {
      if (initialDesignParam) {
        try {
          const payload = await pinAssetBridge.get(initialDesignParam);
          const snapshot = payload && payload.snapshot
            ? payload.snapshot
            : (payload && payload.dataUrl ? pinDecodeSnapshot(payload.dataUrl) : null);
          if (snapshot) {
            pushUndoHistory();
            await applyDesignSnapshot(snapshot);
            currentAssetId = payload.id || initialDesignParam;
            currentAssetName = payload.name || '';
            currentAssetIsCloud = Boolean(payload.cloud);
            updateActiveDesignBadge();
            setSyncMsg(`Loaded "${currentAssetName || 'saved Errl'}" ✓`);
            showToast(`Loaded "${currentAssetName || 'saved Errl'}"`);
          }
        } catch (err) {
          console.warn('Could not load ?design= param:', err);
        }
      }
      if (initialModeParam === 'face' || initialModeParam === 'avatar') {
        setDesignerViewMode('face');
      }
      // Hydrate Cloud Errl count into toolbar badge once ready
      if (pinAssetBridge.listWithMeta) {
        try {
          const res = await pinAssetBridge.listWithMeta();
          if (res?.meta) updateLibraryCountBadge(res.meta.savedCount);
          refreshCloudStatusBar();
        } catch (_) {}
      }
    });
});
