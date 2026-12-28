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

function getDesignerSessionApi() {
  if (typeof window === 'undefined') return null;
  if (window.errlSession) return window.errlSession;
  try {
    if (window.parent && window.parent !== window && window.parent.errlSession) {
      return window.parent.errlSession;
    }
  } catch (_) {}
  return null;
}

async function resolveSignedInSession() {
  const api = getDesignerSessionApi();
  if (!api || typeof api.shouldConnectForum !== 'function' || !api.shouldConnectForum()) {
    return null;
  }
  try {
    const cached = typeof api.getCachedSessionSnapshot === 'function' ? api.getCachedSessionSnapshot() : null;
    if (cached?.user) return api;
    if (typeof api.getSession === 'function') {
      const fresh = await api.getSession();
      if (fresh?.user) return api;
    }
  } catch (_) {}
  return null;
}

function createPinAssetBridge(){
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

  return {
    available: true,
    countSaved: () => readSaved().length,
    list: async () => {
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
          cloud: false,
          cloudUrl: item.cloudUrl || '',
        };
      });

      const mergedById = new Map();
      localItems.forEach((item) => mergedById.set(item.id, item));

      const api = await resolveSignedInSession();
      if (api && typeof api.listCloudErrlDesigns === 'function') {
        try {
          const res = await api.listCloudErrlDesigns();
          if (res?.ok && Array.isArray(res.designs)) {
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
                  cloud: true,
                  cloudUrl: d.url || '',
                });
              }
            });
          }
        } catch (_) {}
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
        presetState: ex.presetState,
        pieceCount: 5,
      }));
      return [...saved, ...examples];
    },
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
          let snapshot = null;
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
          if (snapshot) {
            return {
              id: d.id,
              name: d.name || 'Untitled Errl',
              snapshot,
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
      };
      const idx = items.findIndex((i) => i.id === id);
      if (idx >= 0) items[idx] = entry;
      else items.unshift(entry);
      writeSaved(items.slice(0, 30));

      const api = await resolveSignedInSession();
      if (api && typeof api.saveCloudErrlDesign === 'function') {
        try {
          const svgToSave = entry.previewSvg || payload.snapshot?.svg || '';
          if (svgToSave && svgToSave.includes('<svg')) {
            const cloudRes = await api.saveCloudErrlDesign({
              id: entry.id,
              name: entry.name,
              svg: svgToSave,
              state: payload.snapshot || null,
              pieceCount: entry.pieceCount,
            });
            if (cloudRes?.ok && cloudRes.design?.url) {
              entry.cloudUrl = cloudRes.design.url;
              entry.cloud = true;
              const refreshItems = readSaved();
              const rIdx = refreshItems.findIndex((i) => i.id === id);
              if (rIdx >= 0) {
                refreshItems[rIdx] = { ...refreshItems[rIdx], cloudUrl: entry.cloudUrl, cloud: true };
                writeSaved(refreshItems);
              }
            }
          }
        } catch (_) {}
      }
      return entry;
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
  const closeSaveDialogBtn = document.getElementById('closeSaveDialog');
  const cancelSaveDialogBtn = document.getElementById('cancelSaveDialog');
  const saveOverwriteBtn = document.getElementById('saveOverwriteBtn');
  const saveNewBtn = document.getElementById('saveNewBtn');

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

  function updateLibraryCountBadge(){
    if (!libraryCountBadge || !pinAssetBridge.countSaved) return;
    const count = pinAssetBridge.countSaved();
    libraryCountBadge.textContent = String(count);
    libraryCountBadge.hidden = count === 0;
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

  async function refreshLibrary(){
    if (!libraryBody) return;
    clearLibBlobUrls();
    libraryBody.innerHTML = '<p class="pin-library-empty">Loading…</p>';
    try {
      const assets = await pinAssetBridge.list();
      renderLibrary(Array.isArray(assets) ? assets : []);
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
          BASE_REGION_KEYS.forEach((k) => { state.transforms[k] = defTransform(); });
          renderExtraParts();
          setAllPlating(ps.plating || '#0a0a0c');
          if (ps.outlineW) applyOutlineWidth(ps.outlineW);
          BASE_REGION_KEYS.forEach((k) => {
            state.glitterGrads[k] = null;
            if (ps.regions && ps.regions[k]) state.regions[k] = { ...ps.regions[k] };
            if (ps.wires && ps.wires[k]) applyRegionStrokeWidth(k, ps.wires[k]);
            applyPaint(k);
            applyPartTransform(k);
          });
          applyWholeFlip();
          selectRegion(ps.selected || 'body');
          updateBubbleFills();
          renderPiecesTracker();
          currentAssetId = asset.id;
          currentAssetName = asset.name || '';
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
      const renameBtnEl = document.createElement('button');
      renameBtnEl.type = 'button';
      renameBtnEl.textContent = 'Rename';
      renameBtnEl.addEventListener('click', async ()=>{
        const nextName = prompt('Rename design:', asset.name || '');
        if (!nextName || !nextName.trim()) return;
        try {
          await pinAssetBridge.rename(asset.id, nextName.trim());
          if (asset.id === currentAssetId) currentAssetName = nextName.trim();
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
        if (!confirm(`Delete "${asset.name || 'this design'}" from your library?`)) return;
        deleteBtnEl.disabled = true;
        try {
          await pinAssetBridge.remove(asset.id);
          if (asset.id === currentAssetId) {
            currentAssetId = null;
            currentAssetName = '';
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

  function renderLibrary(assets){
    if (!libraryBody) return;
    libraryBody.innerHTML = '';
    const saved = assets.filter((a) => !a.builtIn);
    const examples = assets.filter((a) => a.builtIn);

    const savedSec = document.createElement('section');
    savedSec.className = 'pin-library-section';
    const savedTitle = document.createElement('h2');
    savedTitle.className = 'pin-library-section__title';
    savedTitle.textContent = `Your Saved Designs (${saved.length})`;
    savedSec.appendChild(savedTitle);
    if (!saved.length) {
      const empty = document.createElement('p');
      empty.className = 'pin-library-empty';
      empty.textContent = 'No saved designs yet. Click Save Design to save your Errl here!';
      savedSec.appendChild(empty);
    } else {
      const grid = document.createElement('div');
      grid.className = 'pin-library-grid';
      saved.forEach((a) => grid.appendChild(buildLibraryCard(a)));
      savedSec.appendChild(grid);
    }
    const lpSubEl = document.querySelector('#libraryDialog .lp-sub');
    if (lpSubEl) {
      const hasCloud = saved.some((a) => a.cloud);
      if (hasCloud || getDesignerSessionApi()?.getCachedSessionSnapshot?.()?.user) {
        lpSubEl.textContent = 'Synced to your Errl account & Forum Profile Gallery — load, rename, or delete anytime.';
      }
    }
    libraryBody.appendChild(savedSec);

    if (examples.length) {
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
      updateLibraryCountBadge();
      setSyncMsg(`Saved "${currentAssetName}" to Library ✓`);
      closeSaveModal();
      await refreshLibraryIfOpen();
      showToast(`Saved "${currentAssetName}" to Library`, {
        actionLabel: 'Open Library',
        onAction: async () => { openLibraryModal(); await refreshLibrary(); },
      });
    } catch (error) {
      console.error(error);
      showToast(`Save failed: ${(error && error.message) || error}`);
    }
  }

  function openSaveDesignModal(){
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
      saveOverwriteBtn.textContent = isExisting ? `Update "${currentAssetName || 'Existing'}"` : 'Update Existing';
    }
    if (saveNewBtn) {
      saveNewBtn.textContent = isExisting ? 'Save as New' : 'Save to Library';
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
    await refreshLibrary();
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

  const state = {
    selected: 'body',
    selectedRegions: ['body'],
    plating: '#0a0a0c',
    outlineW: 8,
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
      body:  { finish:'solid',  color:'#7b5cff' },
      face:  { finish:'none',   color:'#ffffff' },
      eyeL:  { finish:'solid',  color:'#000000' },
      eyeR:  { finish:'solid',  color:'#000000' },
      mouth: { finish:'solid',  color:'#000000' }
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
  }

  function targetsFor(region){
    if (region === 'all') return visibleRegionKeys();
    if (Array.isArray(state.selectedRegions) && state.selectedRegions.length) {
      return [...state.selectedRegions];
    }
    return [region || state.selected || 'body'];
  }

  function applyFinishTo(el, finish, color, regionKey){
    if(!el) return;
    el.removeAttribute('filter');
    if (regionKey && finish !== 'glitter' && window.removeGlitter) {
      window.removeGlitter('region-' + regionKey);
    }
    if(finish==='none'){ el.setAttribute('fill','none'); return; }
    el.setAttribute('fill', color);
    if(finish==='glow')    el.setAttribute('filter','url(#gitd)');
    if(finish==='glitter') {
      el.setAttribute('filter','url(#glitterSparkle)');
      const grad = regionKey ? getPartGlitterGrad(regionKey) : null;
      if (regionKey && grad && window.applyGlitter) {
        window.applyGlitter('region-' + regionKey, grad, 'glitterOverlay');
      }
    }
  }

  function applyPaint(region){
    const st = getPartStyle(region);
    const el = getPartElement(region);
    if (!st || !el) return;
    applyFinishTo(el, st.finish, st.color, region);
  }

  function applyAll(){
    BASE_REGION_KEYS.forEach(applyPaint);
    state.extraParts.forEach((p) => applyPaint(p.id));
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
    syncPlatingSwatchSelection(color);
  }

  function setPlating(color){
    const targets = targetsFor(state.selected);
    targets.forEach((k)=>{
      setPartStroke(k, color);
      const g = getPartGroup(k);
      if (g) g.querySelectorAll('*').forEach(el=>{ el.setAttribute('stroke', color); });
    });
    if (state.selected === 'all' || targets.includes('body')) {
      state.plating = color;
      outline.setAttribute('stroke', color);
    }
    syncPlatingSwatchSelection(color);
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
    const nextCol = (st && st.color) || '#7b5cff';
    wheel.value = nextCol;
    const wh = document.getElementById('wheelHex');
    if (wh) wh.textContent = nextCol.toUpperCase();
    wireW.value = getPartWire(key);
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
      const outlinePath = doc.querySelector('[data-region="outline"], #outline-plating, svg > path');
      if(outlinePath && outlinePath.getAttribute('d')){
        outline.setAttribute('d', outlinePath.getAttribute('d'));
        const outStroke = outlinePath.getAttribute('stroke');
        if (outStroke && outStroke !== 'none' && outStroke !== 'transparent') {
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
      Object.keys(map).forEach((key)=>{
        state.glitterGrads[key] = null;
        placeInto(key, map[key] || null);
        if (!state.regions[key]) {
          state.regions[key] = {
            finish: 'solid',
            color: defaultRegionColors[key] || randomColors[Math.floor(Math.random() * randomColors.length)] || '#ffffff'
          };
        }
        const active = regions[key];
        if (active) {
          const sourceFill = active.getAttribute('fill');
          if (sourceFill && sourceFill !== 'none' && sourceFill !== 'transparent') {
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
    if (state.wholeFlip && (state.wholeFlip.flipX === -1 || state.wholeFlip.flipY === -1)) return true;
    if (state.extraParts && state.extraParts.some((p) => p.visible !== false && p.sourceRegion !== 'body')) return true;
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
    const facePaths = clone.querySelectorAll('#region-face path, #region-eyeL path, #region-eyeR path, #region-mouth path, #region-extras path');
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
    if (!snapshot || (snapshot.version !== 1 && snapshot.version !== 2)) {
      throw new Error('Unsupported design format');
    }
    const incomingState = snapshot.state || {};
    const doc = new DOMParser().parseFromString(snapshot.svg, 'image/svg+xml');
    await importFromDoc(doc);
    // Re-apply snapshot state over importFromDoc defaults
    if (incomingState.plating) state.plating = incomingState.plating;
    if (incomingState.strokes) state.strokes = Object.assign({}, state.strokes, incomingState.strokes);
    if (incomingState.glitterGrads) state.glitterGrads = Object.assign({}, state.glitterGrads, incomingState.glitterGrads);
    if (incomingState.wires) state.wires = Object.assign({}, state.wires, incomingState.wires);
    if (incomingState.regions) {
      Object.keys(incomingState.regions).forEach((key)=>{
        const src = incomingState.regions[key];
        if (src) state.regions[key] = { finish: src.finish, color: src.color };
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
      ? incomingState.extraParts.map((p) => ({
          ...p,
          transform: { ...defTransform(), ...(p.transform || {}) },
          visible: p.visible !== false,
        }))
      : [];
    const outlineStroke = (snapshot.outline && snapshot.outline.stroke) || outline.getAttribute('stroke') || state.plating;
    const rawOutW = (incomingState.outlineW) || (snapshot.outline && snapshot.outline.strokeWidth) || '8';
    const parsedOutW = parseFloat(rawOutW);
    const outSliderVal = (Number.isFinite(parsedOutW) && parsedOutW > 20)
      ? fromSvgStrokeWidth(rawOutW, false, 2, 20, 8)
      : (Number.isFinite(parsedOutW) ? parsedOutW : 8);
    outline.setAttribute('stroke', outlineStroke);
    applyOutlineWidth(outSliderVal);
    BASE_REGION_KEYS.forEach((key)=>{
      const g = regionGs[key];
      if (g) g.querySelectorAll('*').forEach(el => el.setAttribute('stroke', state.strokes[key] || state.plating));
      applyRegionStrokeWidth(key, state.wires[key] || 6);
      applyPartTransform(key);
    });
    renderExtraParts();
    applyAll();
    computeWholeCenter();
    applyWholeFlip();
    const nextSel = Array.isArray(incomingState.selectedRegions) && incomingState.selectedRegions.length
      ? incomingState.selectedRegions
      : [incomingState.selected || 'body'];
    setSelectedRegions(nextSel, incomingState.selected || nextSel[0]);
    fitView();
    currentAssetName = (snapshot.meta && snapshot.meta.name) || currentAssetName;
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
          applyPaint(r);
        });
        finishRow.querySelectorAll('.finish').forEach(n=> n.classList.toggle('active', n.dataset.finish===val));
        ctxFinishRow.querySelectorAll('.finish').forEach(n=> n.classList.toggle('active', n.dataset.finish===val));
        const key = (state.selected==='all') ? 'body' : state.selected;
        updateGlitterUiFor(key);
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
    targetsFor(state.selected).forEach(r=>{ applyRegionStrokeWidth(r, wireW.value); });
  });
  outlineW.addEventListener('input', ()=>{ applyOutlineWidth(outlineW.value); });
  resetWiresBtn.addEventListener('click', ()=>{
    const wireMin = +wireW.min; const outMin = +outlineW.min;
    regionKeys.forEach(r=>{ applyRegionStrokeWidth(r, wireMin); });
    applyOutlineWidth(outMin);
    wireW.value = wireMin;
  });

  function randomizeDesign(){
    const platingOpt = randomChoice(platingOpts);
    if(platingOpt){ setAllPlating(platingOpt.stroke); }
    const outlineMin = +outlineW.min || 2;
    const outlineMax = +outlineW.max || 20;
    const nextOutline = randomInt(outlineMin, outlineMax);
    applyOutlineWidth(nextOutline);

    const finishes = ['solid','glow','glitter'];
    const wireMin = +wireW.min || 2;
    const wireMax = +wireW.max || 16;
    regionKeys.forEach((key)=>{
      const finish = randomChoice(finishes) || 'solid';
      const color = randomChoice(palette) || '#7b5cff';
      state.regions[key].finish = finish;
      state.regions[key].color = color;
      state.glitterGrads[key] = null;
      const width = randomInt(wireMin, wireMax);
      applyRegionStrokeWidth(key, width);
      applyPaint(key);
    });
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
    setAllPlating(p.plating);
    applyOutlineWidth(p.outlineW);
    regionKeys.forEach(k=>{
      const cfg = p.regions[k]; if(!cfg) return;
      state.regions[k].finish = cfg.finish; state.regions[k].color = cfg.color;
      state.glitterGrads[k] = null;
      applyRegionStrokeWidth(k, cfg.wire);
      applyPaint(k);
    });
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
    nextState.extraParts = Array.isArray(nextState.extraParts) ? nextState.extraParts : [];
    nextState.transforms = nextState.transforms || {};
    BASE_REGION_KEYS.forEach((k) => { if (!nextState.transforms[k]) nextState.transforms[k] = defTransform(); });
    Object.assign(state, nextState);
    if (outlineW && state.outlineW) outlineW.value = String(state.outlineW);
    BASE_REGION_KEYS.forEach(applyPartTransform);
    renderExtraParts();
    computeWholeCenter();
    applyWholeFlip();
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
      wholeFlip: { flipX: state.wholeFlip?.flipX === -1 ? -1 : 1, flipY: state.wholeFlip?.flipY === -1 ? -1 : 1 },
      transforms: JSON.parse(JSON.stringify(state.transforms)),
      extraParts: JSON.parse(JSON.stringify(state.extraParts)),
      strokes: { ...state.strokes },
      wires: { ...state.wires },
      glitterGrads: { ...state.glitterGrads },
      regions: {
        body: { ...state.regions.body },
        face: { ...state.regions.face },
        eyeL: { ...state.regions.eyeL },
        eyeR: { ...state.regions.eyeR },
        mouth: { ...state.regions.mouth },
      },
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
      if (outline) outline.setAttribute('stroke', snap.plating);
      applyOutlineWidth(snap.outlineW || 8);
      state.wholeFlip = snap.wholeFlip ? { ...snap.wholeFlip } : { flipX: 1, flipY: 1 };
      state.transforms = snap.transforms ? JSON.parse(JSON.stringify(snap.transforms)) : {};
      state.extraParts = Array.isArray(snap.extraParts) ? JSON.parse(JSON.stringify(snap.extraParts)) : [];
      BASE_REGION_KEYS.forEach((k) => {
        if (!state.transforms[k]) state.transforms[k] = defTransform();
        if (snap.regions[k]) state.regions[k] = { ...snap.regions[k] };
        state.glitterGrads[k] = (snap.glitterGrads && snap.glitterGrads[k]) || null;
        const stCol = (snap.strokes && snap.strokes[k]) || snap.plating;
        state.strokes[k] = stCol;
        const g = regionGs[k];
        if (g) g.querySelectorAll('*').forEach(el => el.setAttribute('stroke', stCol));
        if (snap.wires && snap.wires[k]) applyRegionStrokeWidth(k, snap.wires[k]);
        applyPaint(k);
        applyPartTransform(k);
      });
      renderExtraParts();
      applyWholeFlip();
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
      const statePayload = extracted ? extracted.avatarState : { source: 'errl-designer' };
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

  document.getElementById('syncPullForum')?.addEventListener('click', async ()=>{
    const sessionApi = getHostSession();
    const syncApi = getHostSync();
    let snap = sessionApi?.getCachedSessionSnapshot?.() || null;
    if(!snap?.user && sessionApi?.getSession){
      snap = await sessionApi.getSession({ forceRefresh: !snap?.connected });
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
        const r = await fetch(user.avatarUrl);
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
      ['face','eyeL','eyeR','mouth'].forEach((k)=>{
        const st = merged.faceStyles[k];
        if(!st) return;
        state.regions[k].color = st.color || state.regions[k].color;
        state.regions[k].finish = st.finish || 'solid';
        state.glitterGrads[k] = null;
        if (st.stroke && st.stroke !== 'none') {
          state.strokes[k] = st.stroke;
          const g = regionGs[k];
          if (g) g.querySelectorAll('*').forEach(el => el.setAttribute('stroke', st.stroke));
        }
        if(st.strokeWidth) {
          applyRegionStrokeWidth(k, fromSvgStrokeWidth(st.strokeWidth, false, 2, 16, state.wires[k] || 6));
        }
        applyPaint(k);
      });
      selectRegion(state.selected || 'body');
      updateBubbleFills();
      setSyncMsg('Forum face applied (body preserved) ✓');
    } catch(_) {
      setSyncMsg('Could not pull Forum avatar.');
    }
  });

  renderPlating();
  renderPalette();
  bindFinishRow(finishRow);
  bindFinishRow(ctxFinishRow);
  selectRegion('body');
  updateBubbleFills();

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
    });
});
