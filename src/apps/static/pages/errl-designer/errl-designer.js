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

  return {
    available: true,
    list: async () => {
      const saved = readSaved().map((item) => ({
        id: item.id,
        name: item.name,
        size: item.dataUrl ? item.dataUrl.length : 0,
        updatedAt: item.updatedAt,
        builtIn: false,
      }));
      const examples = BUILTIN_LIBRARY_EXAMPLES.map((ex) => ({
        id: ex.id,
        name: ex.name,
        size: 0,
        updatedAt: '',
        builtIn: true,
      }));
      return [...saved, ...examples];
    },
    get: async (id) => {
      const example = BUILTIN_LIBRARY_EXAMPLES.find((ex) => ex.id === id);
      if (example) return { id: example.id, name: example.name, builtIn: true, presetState: example.presetState };
      const found = readSaved().find((item) => item.id === id);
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
        dataUrl: payload.dataUrl,
        updatedAt: now,
      };
      const idx = items.findIndex((i) => i.id === id);
      if (idx >= 0) items[idx] = entry;
      else items.unshift(entry);
      writeSaved(items.slice(0, 30));
      return entry;
    },
    remove: async (id) => {
      const items = readSaved().filter((i) => i.id !== id);
      writeSaved(items);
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
  const outline = document.getElementById('outline-plating');
  const randomColors = [
    '#7b5cff', '#f87171', '#facc15', '#34d399', '#38bdf8', '#a855f7', '#f472b6', '#fb7185',
    '#f97316', '#c084fc', '#22d3ee', '#fbbf24', '#60a5fa', '#4ade80', '#fda4af', '#e879f9'
  ];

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
  const closeLibraryBtn = document.getElementById('closeLibrary');
  const libraryOverlay = document.getElementById('pinLibraryOverlay');
  const libraryBody = document.getElementById('pinLibraryBody');

  let currentAssetId = null;
  let currentAssetName = '';

  function isLibraryOpen(){
    return !!(libraryOverlay && libraryOverlay.classList.contains('active'));
  }

  function openLibraryOverlay(){
    if (!libraryOverlay) return;
    libraryOverlay.classList.add('active');
    libraryOverlay.setAttribute('aria-hidden', 'false');
  }

  function closeLibraryOverlay(){
    if (!libraryOverlay) return;
    libraryOverlay.classList.remove('active');
    libraryOverlay.setAttribute('aria-hidden', 'true');
  }

  async function refreshLibrary(){
    if (!libraryBody) return;
    libraryBody.innerHTML = '<p class=\"pin-library-empty\">Loading…</p>';
    try {
      const assets = await pinAssetBridge.list();
      renderLibrary(Array.isArray(assets) ? assets : []);
    } catch (error) {
      console.error(error);
      libraryBody.innerHTML = `<p class=\"pin-library-empty\">${(error && error.message) || 'Could not load saved pins.'}</p>`;
    }
  }

  async function refreshLibraryIfOpen(){
    if (isLibraryOpen()) await refreshLibrary();
  }

  function renderLibrary(assets){
    if (!libraryBody) return;
    if (!assets.length) {
      libraryBody.innerHTML = '<p class=\"pin-library-empty\">No saved designs yet.</p>';
      return;
    }
    const frag = document.createDocumentFragment();
    assets.forEach((asset)=>{
      const item = document.createElement('div');
      item.className = 'pin-library-item';
      if (asset.id && asset.id === currentAssetId) item.classList.add('active');

      const info = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'pin-library-title';
      title.textContent = asset.name || 'Untitled Errl';
      if (asset.builtIn) {
        const badge = document.createElement('span');
        badge.className = 'pin-library-badge';
        badge.textContent = 'Example';
        title.appendChild(badge);
      }
      const meta = document.createElement('div');
      meta.className = 'pin-library-meta';
      const size = asset.size ? `${Math.max(1, Math.round(asset.size / 1024))} KB` : '';
      const time = asset.updatedAt ? pinFormatTimestamp(asset.updatedAt) : (asset.builtIn ? 'Built-in starter' : '');
      meta.textContent = [time, size].filter(Boolean).join(' • ');
      info.appendChild(title);
      info.appendChild(meta);

      const buttons = document.createElement('div');
      buttons.className = 'pin-library-buttons';
      const loadBtnEl = document.createElement('button');
      loadBtnEl.textContent = asset.id === currentAssetId ? 'Reload' : 'Load';
      loadBtnEl.classList.add('primary');
      const deleteBtnEl = document.createElement('button');
      deleteBtnEl.textContent = 'Delete';

      loadBtnEl.addEventListener('click', async ()=>{
        if (!asset.id) return;
        loadBtnEl.disabled = true;
        loadBtnEl.textContent = 'Loading…';
        try {
          const payload = await pinAssetBridge.get(asset.id);
          if (payload && payload.presetState) {
            pushUndoHistory();
            const ps = payload.presetState;
            setAllPlating(ps.plating || '#0a0a0c');
            if (ps.outlineW) {
              applyOutlineWidth(ps.outlineW);
            }
            regionKeys.forEach((k) => {
              state.glitterGrads[k] = null;
              if (ps.regions && ps.regions[k]) {
                state.regions[k] = { ...ps.regions[k] };
              }
              if (ps.wires && ps.wires[k]) {
                applyRegionStrokeWidth(k, ps.wires[k]);
              }
              applyPaint(k);
            });
            selectRegion(ps.selected || 'body');
            updateBubbleFills();
            currentAssetId = asset.id;
            currentAssetName = asset.name || '';
            setSyncMsg(`Loaded "${asset.name}" ✓`);
            closeLibraryOverlay();
            return;
          }
          if (!payload || !payload.dataUrl) throw new Error('Empty design payload');
          pushUndoHistory();
          const snapshot = pinDecodeSnapshot(payload.dataUrl);
          await applyDesignSnapshot(snapshot);
          currentAssetId = asset.id;
          currentAssetName = asset.name || '';
          setSyncMsg(`Loaded "${asset.name}" ✓`);
          closeLibraryOverlay();
        } catch (error) {
          console.error(error);
          setSyncMsg(`Failed to load: ${(error && error.message) || error}`);
        } finally {
          loadBtnEl.disabled = false;
          loadBtnEl.textContent = asset.id === currentAssetId ? 'Reload' : 'Load';
        }
      });

      buttons.appendChild(loadBtnEl);
      if (!asset.builtIn) {
        deleteBtnEl.addEventListener('click', async ()=>{
          if (!asset.id) return;
          if (!confirm('Delete this design from the library?')) return;
          deleteBtnEl.disabled = true;
          try {
            await pinAssetBridge.remove(asset.id);
            if (asset.id === currentAssetId) {
              currentAssetId = null;
              currentAssetName = '';
            }
            await refreshLibrary();
          } catch (error) {
            console.error(error);
            setSyncMsg(`Delete failed: ${(error && error.message) || error}`);
            deleteBtnEl.disabled = false;
          }
        });
        buttons.appendChild(deleteBtnEl);
      }
      item.appendChild(info);
      item.appendChild(buttons);
      frag.appendChild(item);
    });
    libraryBody.innerHTML = '';
    libraryBody.appendChild(frag);
  }

  if (!pinAssetBridge.available) {
    if (saveDesignBtn) {
      saveDesignBtn.setAttribute('disabled', 'disabled');
      saveDesignBtn.title = 'Library bridge available when running inside the Studio hub.';
    }
    if (openLibraryBtn) {
      openLibraryBtn.setAttribute('disabled', 'disabled');
      openLibraryBtn.title = 'Library bridge available when running inside the Studio hub.';
    }
  }

  openLibraryBtn?.addEventListener('click', async ()=>{
    if (!pinAssetBridge.available) {
      alert('Library bridge is available when running inside the Studio hub.');
      return;
    }
    openLibraryOverlay();
    await refreshLibrary();
  });

  closeLibraryBtn?.addEventListener('click', closeLibraryOverlay);
  libraryOverlay?.addEventListener('click', (event)=>{ if (event.target === libraryOverlay) closeLibraryOverlay(); });
  window.addEventListener('keydown', (event)=>{ if (event.key === 'Escape') closeLibraryOverlay(); });

  saveDesignBtn?.addEventListener('click', async ()=>{
    if (!pinAssetBridge.available) {
      alert('Library bridge is available when running inside the Studio hub.');
      return;
    }
    try {
      const snapshot = buildDesignSnapshot();
      const suggested = currentAssetName || `Pin ${new Date().toLocaleTimeString()}`;
      const name = prompt('Save design as…', suggested);
      if (!name) return;
      snapshot.meta = { name: name.trim() };
      const dataUrl = pinEncodeSnapshot(snapshot);
      const payload = await pinAssetBridge.save({
        id: currentAssetId || undefined,
        name: name.trim(),
        mimeType: 'application/json',
        dataUrl,
      });
      currentAssetId = (payload && payload.id) || currentAssetId;
      currentAssetName = name.trim();
      setSyncMsg(`Saved "${currentAssetName}" to Library ✓`);
      await refreshLibraryIfOpen();
    } catch (error) {
      console.error(error);
      alert(`Failed to save design: ${(error && error.message) || error}`);
    }
  });

  const regionGs = {
    body:  document.getElementById('region-body'),
    face:  document.getElementById('region-face'),
    eyeL:  document.getElementById('region-eyeL'),
    eyeR:  document.getElementById('region-eyeR'),
    mouth: document.getElementById('region-mouth')
  };
  const regions = { body:null, face:null, eyeL:null, eyeR:null, mouth:null };

  const regionKeys = ['body','face','eyeL','eyeR','mouth'];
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

  function visibleRegionKeys(){
    return (typeof designerViewMode !== 'undefined' && designerViewMode === 'face')
      ? ['face','eyeL','eyeR','mouth']
      : regionKeys;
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
    state.wires[regionKey] = v;
    const el = regions[regionKey];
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
      if (regionKey && state.glitterGrads[regionKey] && window.applyGlitter) {
        window.applyGlitter('region-' + regionKey, state.glitterGrads[regionKey], 'glitterOverlay');
      }
    }
  }

  function applyPaint(region){
    const st = state.regions[region];
    const el = regions[region];
    applyFinishTo(el, st.finish, st.color, region);
  }

  function applyAll(){ regionKeys.forEach(applyPaint); updateBubbleFills(); }

  function setRegionColor(region, color){
    targetsFor(region).forEach(r=>{
      state.regions[r].color = color;
      if (state.regions[r].finish === 'none') {
        state.regions[r].finish = 'solid';
      }
      applyPaint(r);
    });
    updateBubbleFills();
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
    regionKeys.forEach((k)=>{
      state.strokes[k] = color;
      const g = regionGs[k];
      if (g) g.querySelectorAll('*').forEach(el=>{ el.setAttribute('stroke', color); });
    });
    syncPlatingSwatchSelection(color);
  }

  function setPlating(color){
    const targets = targetsFor(state.selected);
    targets.forEach((k)=>{
      state.strokes[k] = color;
      const g = regionGs[k];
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
    const isGlit = state.regions[key]?.finish === 'glitter';
    if (sec) sec.style.display = isGlit ? 'block' : 'none';
    if (gbox) {
      gbox.style.display = isGlit ? 'grid' : 'none';
      const activeGrad = state.glitterGrads[key] || null;
      gbox.querySelectorAll('.finish').forEach(n => {
        n.classList.toggle('active', Boolean(activeGrad && n.dataset.grad === activeGrad));
      });
    }
  }

  function formatSelectionBadge(list){
    const vis = visibleRegionKeys();
    if (list.length === vis.length) return `All (${list.length})`;
    if (list.length === 1) return REGION_LABELS[list[0]] || list[0];
    if (list.length === 3 && ['eyeL','eyeR','mouth'].every(k => list.includes(k))) return 'Eyes + Mouth';
    if (list.length <= 2) return list.map(k => REGION_LABELS[k] || k).join(' + ');
    return `${list.length} regions`;
  }

  function setSelectedRegions(list, primaryKey){
    const vis = visibleRegionKeys();
    const deduped = [];
    (Array.isArray(list) ? list : [list]).forEach((k) => {
      if (vis.includes(k) && !deduped.includes(k)) deduped.push(k);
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
    const isAll = next.length === vis.length;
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
      editingRegionBadge.title = 'Editing: ' + next.map(k => REGION_LABELS[k] || k).join(', ');
    }

    finishRow.querySelectorAll('.finish').forEach(n=> n.classList.toggle('active', n.dataset.finish===state.regions[key].finish));
    ctxFinishRow.querySelectorAll('.finish').forEach(n=> n.classList.toggle('active', n.dataset.finish===state.regions[key].finish));
    updateGlitterUiFor(key);
    const nextCol = state.regions[key].color || '#7b5cff';
    wheel.value = nextCol;
    const wh = document.getElementById('wheelHex');
    if (wh) wh.textContent = nextCol.toUpperCase();
    wireW.value = state.wires[key] || wireW.value;
    syncPlatingSwatchSelection(state.strokes[key] || state.plating);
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
    target.addEventListener('click', (evt)=> {
      if (evt.shiftKey || evt.metaKey || evt.ctrlKey || multiSelectMode) {
        toggleRegionInSelection(regionKey);
      } else {
        selectRegion(regionKey);
      }
    });
    target.addEventListener('contextmenu', (evt)=>{ evt.preventDefault(); showCtx(evt.clientX, evt.clientY, regionKey); });
  }
  function placeInto(regionKey, sourceNode){
    const g = regionGs[regionKey];
    if(!g) return;
    g.innerHTML = '';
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
  }

  function importFromDoc(doc){
    return new Promise((resolve)=>{
      const glitterLayer = document.getElementById('glitter-layer');
      if (glitterLayer) glitterLayer.innerHTML = '';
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
      applyAll();
      selectRegion(state.selected || 'body');
      requestAnimationFrame(()=>{
        fitView();
        captureInitialSnapshot();
        resolve();
      });
    });
  }

  let vb = {x:0,y:0,w:1000,h:1000};
  function setViewBox(){ svgEl.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`); }
  function computeContentBounds(){
    const nodes = svgEl.querySelectorAll('#outline-plating, [data-region], [id^="region-"] path, [id^="region-"] polygon, [id^="region-"] rect, [id^="region-"] circle, [id^="region-"] ellipse');
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    nodes.forEach((node)=>{
      if (typeof node.getBBox !== 'function') return;
      try{
        const box = node.getBBox();
        if (!box) return;
        const x2 = box.x + box.width;
        const y2 = box.y + box.height;
        if (!Number.isFinite(box.x) || !Number.isFinite(box.y) || !Number.isFinite(x2) || !Number.isFinite(y2)) return;
        minX = Math.min(minX, box.x);
        minY = Math.min(minY, box.y);
        maxX = Math.max(maxX, x2);
        maxY = Math.max(maxY, y2);
      }catch(err){}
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
  function clampZoom() {
    const minSize = 320;
    const maxSize = 2800;
    vb.w = Math.max(minSize, Math.min(maxSize, vb.w));
    vb.h = Math.max(minSize, Math.min(maxSize, vb.h));
  }

  function fitView(){
    try{
      if (typeof designerViewMode !== 'undefined' && designerViewMode === 'face') {
        vb = { x: 70, y: 191, w: 983, h: 983 };
        setViewBox();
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

  let panning=false, start={x:0,y:0}, startV={x:0,y:0};
  svgEl.addEventListener('pointerdown', e=>{ if(e.button!==0) return; panning=true; svgEl.setPointerCapture(e.pointerId); start={x:e.clientX,y:e.clientY}; startV={...vb}; });
  svgEl.addEventListener('pointermove', e=>{ if(!panning) return; const r=svgEl.getBoundingClientRect(); const dx=(e.clientX-start.x)/r.width*vb.w; const dy=(e.clientY-start.y)/r.height*vb.h; vb.x=startV.x-dx; vb.y=startV.y-dy; setViewBox(); });
  svgEl.addEventListener('pointerup', ()=> panning=false);

  fitBtn.addEventListener('click', fitView);
  resetViewBtn.addEventListener('click', fitView);
  zoomInBtn.addEventListener('click', ()=>{ const r=svgEl.getBoundingClientRect(); const evt={clientX:r.left+r.width/2,clientY:r.top+r.height/2,deltaY:-1,preventDefault(){}}; svgEl.dispatchEvent(new WheelEvent('wheel',evt)); });
  zoomOutBtn.addEventListener('click', ()=>{ const r=svgEl.getBoundingClientRect(); const evt={clientX:r.left+r.width/2,clientY:r.top+r.height/2,deltaY:1,preventDefault(){}}; svgEl.dispatchEvent(new WheelEvent('wheel',evt)); });

  ['scroll','resize'].forEach(ev=> window.addEventListener(ev, ()=> ctx.style.display='none'));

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

  function buildStandaloneSVG(){ const clone = svgEl.cloneNode(true);
    clone.setAttribute('xmlns','http://www.w3.org/2000/svg');
    normalizeCloneStrokes(clone);
    const vbStr = clone.getAttribute('viewBox')||'0 0 1000 1000';
    const vb = vbStr.trim().split(/\s+/).map(Number);
    const w = Math.round(vb[2]||1000), h = Math.round(vb[3]||1000);
    clone.setAttribute('width', w); clone.setAttribute('height', h);
    return new XMLSerializer().serializeToString(clone);
  }

  function buildFaceOnlySVG(){
    const clone = svgEl.cloneNode(true);
    clone.setAttribute('xmlns','http://www.w3.org/2000/svg');
    normalizeCloneStrokes(clone);
    
    // Remove body region, keep only face-related regions
    const bodyGroup = clone.querySelector('#region-body');
    if(bodyGroup) bodyGroup.remove();
    
    // Remove outline-plating (full pin outline) and any body glitter overlay
    const outlinePlating = clone.querySelector('#outline-plating');
    if(outlinePlating) outlinePlating.remove();
    clone.querySelectorAll('#glitter-region-body, #glitter-g-body').forEach((n)=> n.remove());
    clone.querySelectorAll('#glitter-layer use').forEach((u)=>{
      const href = u.getAttribute('href') || u.getAttribute('xlink:href') || '';
      if(/body/i.test(href)) u.remove();
    });
    
    // Temporarily append clone to DOM to calculate bounds (getBBox requires DOM)
    clone.style.position = 'absolute';
    clone.style.visibility = 'hidden';
    clone.style.width = '1px';
    clone.style.height = '1px';
    clone.style.top = '-9999px';
    clone.style.left = '-9999px';
    document.body.appendChild(clone);
    
    // Calculate bounding box for face regions only (face, eyes, mouth) - no outline
    const faceNodes = clone.querySelectorAll('#region-face, #region-eyeL, #region-eyeR, #region-mouth');
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    let hasBounds = false;
    
    faceNodes.forEach((node)=>{
      if (typeof node.getBBox === 'function') {
        try{
          const box = node.getBBox();
          if (box && Number.isFinite(box.x) && Number.isFinite(box.y) && Number.isFinite(box.width) && Number.isFinite(box.height) && box.width > 0 && box.height > 0) {
            minX = Math.min(minX, box.x);
            minY = Math.min(minY, box.y);
            maxX = Math.max(maxX, box.x + box.width);
            maxY = Math.max(maxY, box.y + box.height);
            hasBounds = true;
          }
        }catch(err){}
      }
      // Also check children for paths within groups
      const children = node.querySelectorAll('path, polygon, rect, circle, ellipse');
      children.forEach((child)=>{
        if (typeof child.getBBox === 'function') {
          try{
            const box = child.getBBox();
            if (box && Number.isFinite(box.x) && Number.isFinite(box.y) && Number.isFinite(box.width) && Number.isFinite(box.height) && box.width > 0 && box.height > 0) {
              minX = Math.min(minX, box.x);
              minY = Math.min(minY, box.y);
              maxX = Math.max(maxX, box.x + box.width);
              maxY = Math.max(maxY, box.y + box.height);
              hasBounds = true;
            }
          }catch(err){}
        }
      });
    });
    
    // Remove clone from DOM
    document.body.removeChild(clone);
    
    // Fallback to original viewBox if no bounds found
    if (!hasBounds || !Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) {
      const vbStr = svgEl.getAttribute('viewBox')||'0 0 1000 1000';
      const vb = vbStr.trim().split(/\s+/).map(Number);
      minX = vb[0] || 0;
      minY = vb[1] || 0;
      maxX = (vb[0] || 0) + (vb[2] || 1000);
      maxY = (vb[1] || 0) + (vb[3] || 1000);
    }
    
    // Add padding (10% on each side)
    const padding = Math.max((maxX - minX) * 0.1, (maxY - minY) * 0.1, 20);
    minX -= padding;
    minY -= padding;
    maxX += padding;
    maxY += padding;
    
    // Set viewBox to fit face content
    const w = Math.max(maxX - minX, 100);
    const h = Math.max(maxY - minY, 100);
    clone.setAttribute('viewBox', `${minX} ${minY} ${w} ${h}`);
    clone.setAttribute('width', Math.round(w));
    clone.setAttribute('height', Math.round(h));
    
    return new XMLSerializer().serializeToString(clone);
  }

  function buildDesignSnapshot(){
    return {
      version: 1,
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
    if (!snapshot || snapshot.version !== 1) {
      throw new Error('Unsupported design format');
    }
    const incomingState = snapshot.state || {};
    if (incomingState.plating) state.plating = incomingState.plating;
    if (incomingState.selected) state.selected = incomingState.selected;
    if (incomingState.outlineW) state.outlineW = Number(incomingState.outlineW) || 8;
    if (incomingState.strokes) state.strokes = Object.assign({}, state.strokes, incomingState.strokes);
    else if (incomingState.plating) regionKeys.forEach((k)=>{ state.strokes[k] = incomingState.plating; });
    if (incomingState.glitterGrads) state.glitterGrads = Object.assign({}, state.glitterGrads, incomingState.glitterGrads);
    if (incomingState.wires) state.wires = Object.assign({}, state.wires, incomingState.wires);
    if (incomingState.regions) {
      Object.keys(incomingState.regions).forEach((key)=>{
        const src = incomingState.regions[key];
        if (src) state.regions[key] = { finish: src.finish, color: src.color };
      });
    }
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
    const outlineStroke = (snapshot.outline && snapshot.outline.stroke) || outline.getAttribute('stroke') || state.plating;
    const rawOutW = (incomingState.outlineW) || (snapshot.outline && snapshot.outline.strokeWidth) || '8';
    const parsedOutW = parseFloat(rawOutW);
    const outSliderVal = (Number.isFinite(parsedOutW) && parsedOutW > 20)
      ? fromSvgStrokeWidth(rawOutW, false, 2, 20, 8)
      : (Number.isFinite(parsedOutW) ? parsedOutW : 8);
    outline.setAttribute('stroke', outlineStroke);
    applyOutlineWidth(outSliderVal);
    regionKeys.forEach((key)=>{
      const g = regionGs[key];
      if (g) g.querySelectorAll('*').forEach(el => el.setAttribute('stroke', state.strokes[key] || state.plating));
      applyRegionStrokeWidth(key, state.wires[key] || 6);
    });
    applyAll();
    selectRegion(state.selected || 'body');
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
        targetsFor(state.selected).forEach(r=>{ state.regions[r].finish=val; applyPaint(r); });
        finishRow.querySelectorAll('.finish').forEach(n=> n.classList.toggle('active', n.dataset.finish===val));
        ctxFinishRow.querySelectorAll('.finish').forEach(n=> n.classList.toggle('active', n.dataset.finish===val));
        const key = (state.selected==='all') ? 'body' : state.selected;
        updateGlitterUiFor(key);
        updateBubbleFills();
      });
    });
  }

  const glitterChipsEl = document.getElementById('glitterChips');
  glitterChipsEl?.querySelectorAll('.finish').forEach((chip)=>{
    chip.addEventListener('click', ()=>{
      const grad = chip.dataset.grad || 'glitterGoldPink';
      targetsFor(state.selected).forEach((r)=>{
        state.glitterGrads[r] = grad;
        state.regions[r].finish = 'glitter';
        applyPaint(r);
      });
      const key = (state.selected === 'all') ? 'body' : state.selected;
      updateGlitterUiFor(key);
      updateBubbleFills();
    });
  });

  function showCtx(x,y,region){
    selectRegion(region);
    ctxRegionLabel.textContent = region.toUpperCase();
    ctxColor.value = state.regions[(region==='all')?'body':region].color || '#7b5cff';
    ctx.style.left = x+'px'; ctx.style.top = y+'px'; ctx.style.display='block';
  }
  function hideCtx(){ ctx.style.display='none'; }
  document.addEventListener('click', (e)=>{ if(!ctx.contains(e.target)) hideCtx(); });
  ctxColor.addEventListener('input', ()=>{ setRegionColor(state.selected, ctxColor.value); wheel.value=ctxColor.value; const wh=document.getElementById('wheelHex'); if(wh) wh.textContent=ctxColor.value.toUpperCase(); });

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
    regionKeys.forEach(k=>{
      regionGs[k].innerHTML = snapshot.regions[k];
      const t = findPaintable(regionGs[k]) || regionGs[k].firstElementChild;
      regions[k] = t || null;
      if(regions[k]){ attachRegionInteractions(k, regions[k]); }
    });
    Object.assign(state, JSON.parse(JSON.stringify(snapshot.state)));
    if (outlineW && state.outlineW) outlineW.value = String(state.outlineW);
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
  let designerViewMode = 'full';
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
    if(isFace){
      if(!savedFullViewBox) savedFullViewBox = { ...vb };
      vb = { x: 70, y: 191, w: 983, h: 983 };
      setViewBox();
      const filtered = (state.selectedRegions || [state.selected]).filter(k => k !== 'body' && k !== 'all');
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
      if (outline) {
        outline.setAttribute('stroke', snap.plating);
      }
      applyOutlineWidth(snap.outlineW || 8);
      regionKeys.forEach((k) => {
        if (snap.regions[k]) state.regions[k] = { ...snap.regions[k] };
        state.glitterGrads[k] = (snap.glitterGrads && snap.glitterGrads[k]) || null;
        const stCol = (snap.strokes && snap.strokes[k]) || snap.plating;
        state.strokes[k] = stCol;
        const g = regionGs[k];
        if (g) g.querySelectorAll('*').forEach(el => el.setAttribute('stroke', stCol));
        if (snap.wires && snap.wires[k]) {
          applyRegionStrokeWidth(k, snap.wires[k]);
        }
        applyPaint(k);
      });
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
  }
  function doRedo(){
    if (!redoStack.length) return;
    undoStack.push(captureStyleState());
    restoreStyleState(redoStack.pop());
    setSyncMsg('Redid change');
  }
  undoBtn?.addEventListener('click', doUndo);
  redoBtn?.addEventListener('click', doRedo);
  window.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey;
    if (!mod) return;
    if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
      e.preventDefault();
      doUndo();
    } else if ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y') {
      e.preventDefault();
      doRedo();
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
      const svgPayload = extracted ? extracted.svg : buildFaceOnlySVG();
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
    const faceSvg = extracted ? extracted.svg : buildFaceOnlySVG();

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

  loadDefaultMold()
    .catch(() => fitView())
    .finally(() => {
      if (initialModeParam === 'face' || initialModeParam === 'avatar') {
        setDesignerViewMode('face');
      }
    });
});
