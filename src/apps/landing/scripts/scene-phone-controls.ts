/**
 * Errl Phone Scene tab — scene presets, intro preview, and scroll-orbit influence.
 */
import { mountSceneControlsGlobal, SCENE_CONTROLS_EVENT } from '../scene/bridge/sceneControls';
import {
  applyCustomPresetPayload,
  applyScenePreset,
  captureCurrentScenePresetPayload,
  SCENE_PRESETS,
  type CustomPresetPayload,
  type ScenePresetId,
} from '../scene/bridge/scene-presets';
import type { SceneSculptureSettings } from '../scene/sceneTypes';
import {
  deletePortalPreset,
  fetchPortalPresets,
  getCachedSessionSnapshot,
  savePortalPreset,
} from '../../../shared/scripts/errl-session.mjs';

const SCENE_PRESET_KEY = 'errl_scene_last_preset_v1';
const LOCAL_CUSTOM_PRESETS_KEY = 'errl_local_scene_presets_v1';

type SavedPresetItem = {
  id: string;
  name: string;
  scope: 'global' | 'user' | 'local';
  canDelete?: boolean;
  payload: CustomPresetPayload;
};

function bindRange(
  id: string,
  apply: (value: number) => void,
  parse: (raw: string) => number = Number,
) {
  const el = document.getElementById(id) as HTMLInputElement | null;
  if (!el || el.dataset.sceneBound === '1') return;
  el.dataset.sceneBound = '1';
  el.addEventListener('input', () => apply(parse(el.value)));
}

function hydrateFromBus() {
  const api = window.errlSceneControls;
  if (!api) return;
  const s = api.getSceneSettings();
  const sc = s.sculpture;
  const el = document.getElementById('sceneSculptureScroll') as HTMLInputElement | null;
  if (el) el.value = String(sc.scrollInfluence ?? 0.85);
}

function bindSculptureControls() {
  const api = window.errlSceneControls;
  if (!api) return;

  const patch = (partial: Partial<SceneSculptureSettings>) => api.setSculpture(partial);
  bindRange('sceneSculptureScroll', (v) => patch({ scrollInfluence: v }));
}

function bindPreviewIntro() {
  const btn = document.getElementById('scenePreviewIntro');
  if (!btn || btn.dataset.sceneBound === '1') return;
  btn.dataset.sceneBound = '1';
  btn.addEventListener('click', () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('skipIntro');
    url.searchParams.delete('scene3d');
    url.searchParams.set('intro', '1');
    window.location.assign(url.toString());
  });
}

function setPresetStatus(text: string) {
  const el = document.getElementById('scenePresetStatus');
  if (el) el.textContent = text;
}

function syncActivePresetUi(activeId: ScenePresetId | null) {
  document.querySelectorAll('[data-scene-preset]').forEach((node) => {
    node.classList.toggle('active', activeId !== null && node.getAttribute('data-scene-preset') === activeId);
  });
}

function bindScenePresets() {
  const ids: ScenePresetId[] = ['atmospheric', 'portal'];
  ids.forEach((id) => {
    const btn = document.getElementById(`scenePreset${id[0].toUpperCase()}${id.slice(1)}`);
    if (!btn || btn.dataset.sceneBound === '1') return;
    btn.dataset.sceneBound = '1';
    btn.addEventListener('click', () => {
      const def = SCENE_PRESETS[id];
      applyScenePreset(id);
      try {
        localStorage.setItem(SCENE_PRESET_KEY, id);
      } catch (_) {}

      syncActivePresetUi(id);
      setPresetStatus(`Applied: ${def.label} — ${def.blurb} (Use Undo to revert.)`);
      hydrateFromBus();
    });
  });

  try {
    const last = localStorage.getItem(SCENE_PRESET_KEY) as ScenePresetId | null;
    if (last && SCENE_PRESETS[last]) {
      syncActivePresetUi(last);
      setPresetStatus(`Active: ${SCENE_PRESETS[last].label} (tap to re-apply).`);
    } else {
      if (last === ('metaball' as string)) {
        localStorage.removeItem(SCENE_PRESET_KEY);
      }
      syncActivePresetUi('atmospheric');
      setPresetStatus('Default: Atmospheric.');
    }
  } catch (_) {}
}

function bindCopySceneLink() {
  const btn = document.getElementById('sceneCopyLink');
  if (!btn || btn.dataset.sceneBound === '1') return;
  btn.dataset.sceneBound = '1';
  btn.addEventListener('click', async () => {
    const api = window.errlSceneControls;
    if (!api) return;
    const qs = api.buildSceneQuery();
    const url = `${window.location.origin}${window.location.pathname}${qs ? `?${qs}` : ''}`;
    try {
      await navigator.clipboard.writeText(url);
      setPresetStatus('Scene link copied to clipboard.');
    } catch (_) {
      setPresetStatus('Copy failed — select and copy the address bar manually.');
    }
  });
}

function readLocalPresets(): SavedPresetItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function writeLocalPresets(list: SavedPresetItem[]) {
  try {
    localStorage.setItem(LOCAL_CUSTOM_PRESETS_KEY, JSON.stringify(list.slice(0, 12)));
  } catch (_) {}
}

function bindCustomPresets() {
  const listEl = document.getElementById('sceneCustomPresetList');
  const nameInput = document.getElementById('scenePresetNameInput') as HTMLInputElement | null;
  const saveBtn = document.getElementById('scenePresetSaveBtn') as HTMLButtonElement | null;
  const globalWrap = document.getElementById('scenePresetGlobalWrap');
  const globalCheck = document.getElementById('scenePresetGlobalCheck') as HTMLInputElement | null;
  if (!listEl || !nameInput || !saveBtn || saveBtn.dataset.sceneBound === '1') return;
  saveBtn.dataset.sceneBound = '1';

  let cachedItems: SavedPresetItem[] = [];
  let isAdminUser = false;

  const syncAdminToggle = () => {
    const snap = getCachedSessionSnapshot() as { user?: { role?: string } } | null;
    const roleAdmin = String(snap?.user?.role || '').toLowerCase() === 'admin';
    const showGlobal = isAdminUser || roleAdmin;
    if (globalWrap) globalWrap.style.display = showGlobal ? 'flex' : 'none';
    if (!showGlobal && globalCheck) globalCheck.checked = false;
  };

  const renderList = () => {
    listEl.innerHTML = '';
    if (!cachedItems.length) {
      const hint = document.createElement('span');
      hint.className = 'phone-helper-copy';
      hint.textContent = 'Save your current setup as a reusable preset.';
      listEl.appendChild(hint);
      return;
    }
    cachedItems.forEach((item) => {
      const wrap = document.createElement('span');
      wrap.style.display = 'inline-flex';
      wrap.style.alignItems = 'center';
      wrap.style.gap = '2px';

      const applyBtn = document.createElement('button');
      applyBtn.type = 'button';
      applyBtn.className = 'mini-reset';
      applyBtn.textContent = item.scope === 'global' ? `★ ${item.name}` : item.name;
      applyBtn.title = item.scope === 'global' ? `Global preset: ${item.name}` : `Apply preset: ${item.name}`;
      applyBtn.addEventListener('click', () => {
        applyCustomPresetPayload(item.payload);
        syncActivePresetUi(null);
        setPresetStatus(`Applied preset: ${item.name} (Use Undo to revert.)`);
        hydrateFromBus();
      });
      wrap.appendChild(applyBtn);

      if (item.canDelete || item.scope === 'local') {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'mini-reset';
        delBtn.textContent = '×';
        delBtn.title = `Delete preset "${item.name}"`;
        delBtn.style.padding = '2px 5px';
        delBtn.addEventListener('click', async () => {
          if (item.scope === 'local') {
            const next = readLocalPresets().filter((p) => p.id !== item.id);
            writeLocalPresets(next);
            cachedItems = cachedItems.filter((p) => p.id !== item.id);
            renderList();
            setPresetStatus(`Deleted local preset: ${item.name}.`);
            return;
          }
          delBtn.disabled = true;
          const res = await deletePortalPreset(item.id);
          if (res.ok) {
            cachedItems = cachedItems.filter((p) => p.id !== item.id);
            renderList();
            setPresetStatus(`Deleted preset: ${item.name}.`);
          } else {
            delBtn.disabled = false;
            setPresetStatus(res.error || 'Could not delete preset.');
          }
        });
        wrap.appendChild(delBtn);
      }

      listEl.appendChild(wrap);
    });
  };

  const loadPresets = async () => {
    syncAdminToggle();
    const localItems = readLocalPresets();
    const remote = await fetchPortalPresets();
    if (remote.ok) {
      isAdminUser = Boolean(remote.isAdmin);
      syncAdminToggle();
      const serverItems: SavedPresetItem[] = (remote.presets || []).map((p: any) => ({
        id: String(p.id),
        name: String(p.name || 'Preset'),
        scope: p.scope === 'global' ? 'global' : 'user',
        canDelete: Boolean(p.canDelete),
        payload: p.payload || { controls: {} },
      }));
      cachedItems = [...serverItems, ...localItems];
    } else {
      cachedItems = localItems;
    }
    renderList();
  };

  saveBtn.addEventListener('click', async () => {
    const name = nameInput.value.trim();
    if (!name) {
      setPresetStatus('Enter a preset name first.');
      nameInput.focus();
      return;
    }
    const payload = captureCurrentScenePresetPayload();
    const snap = getCachedSessionSnapshot() as { user?: { username?: string } } | null;
    const scope = globalCheck?.checked ? 'global' : 'user';
    saveBtn.disabled = true;
    try {
      if (snap?.user?.username) {
        const res = await savePortalPreset({ name, scope, payload });
        if (res.ok) {
          nameInput.value = '';
          if (globalCheck) globalCheck.checked = false;
          setPresetStatus(`Saved ${scope === 'global' ? 'global' : 'cloud'} preset: ${name}.`);
          await loadPresets();
          return;
        }
      }
      // Fallback to localStorage for signed-out guests or offline mode
      const localItem: SavedPresetItem = {
        id: `local-${Date.now()}`,
        name,
        scope: 'local',
        canDelete: true,
        payload,
      };
      const nextLocal = [localItem, ...readLocalPresets().filter((p) => p.name.toLowerCase() !== name.toLowerCase())];
      writeLocalPresets(nextLocal);
      nameInput.value = '';
      setPresetStatus(`Saved local preset: ${name}.`);
      await loadPresets();
    } finally {
      saveBtn.disabled = false;
    }
  });

  loadPresets();
  window.addEventListener('errl:session-changed', () => {
    loadPresets();
  });
}

function init() {
  mountSceneControlsGlobal();
  bindSculptureControls();
  bindScenePresets();
  bindCustomPresets();
  bindPreviewIntro();
  bindCopySceneLink();
  hydrateFromBus();
  window.addEventListener(SCENE_CONTROLS_EVENT, hydrateFromBus);
  window.addEventListener('errl:scene-preset-reset', () => {
    syncActivePresetUi('atmospheric');
    setPresetStatus('Default: Atmospheric.');
    hydrateFromBus();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
