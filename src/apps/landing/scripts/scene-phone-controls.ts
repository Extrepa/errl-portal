/**
 * Errl Phone Scene tab — full-scene presets, saved/global presets, admin site defaults,
 * and scroll-orbit influence with live readout.
 */
import { mountSceneControlsGlobal, SCENE_CONTROLS_EVENT } from '../scene/bridge/sceneControls';
import {
  applyCustomPresetPayload,
  applyScenePreset,
  captureCurrentScenePresetPayload,
  describePresetScopes,
  SCENE_PRESETS,
  type CustomPresetPayload,
  type PresetScopeFlags,
  type ScenePresetId,
} from '../scene/bridge/scene-presets';
import type { SceneSculptureSettings } from '../scene/sceneTypes';
import {
  deletePortalPreset,
  fetchPortalPresets,
  getCachedSessionSnapshot,
  savePortalPreset,
} from '../../../shared/scripts/errl-session.mjs';

const LOCAL_CUSTOM_PRESETS_KEY = 'errl_local_scene_presets_v1';

type SavedPresetItem = {
  id: string;
  slug?: string;
  name: string;
  blurb?: string;
  scope: 'global' | 'user' | 'local';
  canDelete?: boolean;
  payload: CustomPresetPayload;
};

let activePresetKey: string | null = 'atmospheric';
let activePresetLabel: string | null = 'Atmospheric';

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

function updateScrollReadout(val: number) {
  const rEl = document.getElementById('sceneScrollReadout');
  if (!rEl) return;
  rEl.textContent = val <= 0.005 ? 'Off' : `${val.toFixed(2)}×`;
}

function hydrateFromBus() {
  const api = window.errlSceneControls;
  if (!api) return;
  const s = api.getSceneSettings();
  const val = s.sculpture.scrollInfluence ?? 0.85;
  const el = document.getElementById('sceneSculptureScroll') as HTMLInputElement | null;
  if (el) el.value = String(val);
  updateScrollReadout(val);
}

function bindSculptureControls() {
  const api = window.errlSceneControls;
  if (!api) return;

  const patch = (partial: Partial<SceneSculptureSettings>) => api.setSculpture(partial);
  bindRange('sceneSculptureScroll', (v) => {
    updateScrollReadout(v);
    patch({ scrollInfluence: v });
  });
}

function setPresetStatus(text: string) {
  const el = document.getElementById('scenePresetStatus');
  if (el) el.textContent = text;
}

function refreshPresetDebugWarning(scopeText?: string) {
  const warnEl = document.getElementById('scenePresetWarning');
  if (!warnEl) return;
  const dbgApi = (window as unknown as {
    errlDebug?: {
      config?: () => { risingBubbles?: boolean; bgParticles?: boolean; vignette?: boolean };
      set?: (k: string, v: boolean) => void;
    };
  }).errlDebug;
  const cfg = dbgApi?.config?.();
  const hidden: Array<{ key: string; label: string }> = [];
  if (cfg) {
    if (cfg.risingBubbles === false) hidden.push({ key: 'risingBubbles', label: 'Bubbles Layer' });
    if (cfg.bgParticles === false) hidden.push({ key: 'bgParticles', label: 'BG Particles' });
  }
  warnEl.innerHTML = '';
  if (!hidden.length && !scopeText) {
    warnEl.hidden = true;
    return;
  }
  warnEl.hidden = false;
  const msg = document.createElement('span');
  if (hidden.length) {
    msg.textContent = `Dev tab is hiding: ${hidden.map((h) => h.label).join(', ')}. `;
    warnEl.appendChild(msg);
    const fixBtn = document.createElement('button');
    fixBtn.type = 'button';
    fixBtn.className = 'mini-reset';
    fixBtn.textContent = 'Show layers';
    fixBtn.addEventListener('click', () => {
      hidden.forEach((h) => dbgApi?.set?.(h.key, true));
      (window as unknown as { __errlRefreshDevStatus?: () => void }).__errlRefreshDevStatus?.();
      refreshPresetDebugWarning();
    });
    warnEl.appendChild(fixBtn);
  } else if (scopeText) {
    msg.textContent = scopeText;
    warnEl.appendChild(msg);
  }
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
      activePresetKey = id;
      activePresetLabel = id === 'portal' ? 'Portal Classic' : 'Atmospheric';
      syncActivePresetUi(id);
      setPresetStatus(`Previewing: ${def.label} — ${def.blurb} Use Undo below to revert or Save to keep.`);
      refreshPresetDebugWarning('Replaced Bubbles, Nav, Backdrop & Scroll settings.');
      hydrateFromBus();
    });
  });

  const cur = window.errlSceneControls?.getSceneSettings?.()?.preset as ScenePresetId | undefined;
  const valid: ScenePresetId = cur === 'portal' ? 'portal' : 'atmospheric';
  activePresetKey = valid;
  activePresetLabel = valid === 'portal' ? 'Portal Classic' : 'Atmospheric';
  syncActivePresetUi(valid);
  setPresetStatus(
    valid === 'portal'
      ? 'Active: Portal Classic (Orbital Nav + Soap Pearl Halos).'
      : 'Default: Atmospheric (Lava Nav + Soap Pearl Spheres).'
  );
  refreshPresetDebugWarning();
}

function bindCopySceneLink() {
  const btn = document.getElementById('sceneCopyLink');
  if (!btn || btn.dataset.sceneBound === '1') return;
  btn.dataset.sceneBound = '1';
  btn.addEventListener('click', async () => {
    const q = new URLSearchParams();
    if (activePresetKey) {
      q.set('scenePreset', activePresetKey.replace(/^global:/, ''));
    } else {
      const qs = window.errlSceneControls?.buildSceneQuery?.() || '';
      if (qs) qs.split('&').forEach((kv) => { const [k, v] = kv.split('='); if (k) q.set(k, v || ''); });
    }
    const qsFinal = q.toString();
    const url = `${window.location.origin}${window.location.pathname}${qsFinal ? `?${qsFinal}` : ''}`;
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

function getSelectedScopes(): PresetScopeFlags {
  const flags: PresetScopeFlags = { bubbles: true, nav: true, errl: true, bg: true, scroll: true };
  document.querySelectorAll('#scenePresetScopeChips [data-preset-scope]').forEach((btn) => {
    const key = btn.getAttribute('data-preset-scope') as keyof PresetScopeFlags | null;
    if (key) flags[key] = btn.classList.contains('is-active');
  });
  return flags;
}

function emitPresetsUpdated(presets: SavedPresetItem[]) {
  try {
    window.dispatchEvent(
      new CustomEvent('errl:presets-updated', {
        detail: {
          presets,
          activeId: activePresetKey,
          activeLabel: activePresetLabel,
        },
      })
    );
  } catch (_) {}
}

function bindCustomPresets() {
  const listEl = document.getElementById('sceneCustomPresetList');
  const countEl = document.getElementById('scenePresetCountLabel');
  const nameInput = document.getElementById('scenePresetNameInput') as HTMLInputElement | null;
  const blurbInput = document.getElementById('scenePresetBlurbInput') as HTMLInputElement | null;
  const saveBtn = document.getElementById('scenePresetSaveBtn') as HTMLButtonElement | null;
  const globalWrap = document.getElementById('scenePresetGlobalWrap');
  const globalCheck = document.getElementById('scenePresetGlobalCheck') as HTMLInputElement | null;
  const adminDefWrap = document.getElementById('sceneAdminDefaultWrap');
  const adminDefBadge = document.getElementById('sceneSiteDefaultBadge');
  const adminPubBtn = document.getElementById('scenePublishSiteDefaultBtn') as HTMLButtonElement | null;
  const adminClrBtn = document.getElementById('sceneClearSiteDefaultBtn') as HTMLButtonElement | null;
  if (!listEl || !nameInput || !saveBtn || saveBtn.dataset.sceneBound === '1') return;
  saveBtn.dataset.sceneBound = '1';

  let cachedItems: SavedPresetItem[] = [];
  let isAdminUser = false;

  // Bind scope chips
  document.querySelectorAll('#scenePresetScopeChips [data-preset-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = !btn.classList.contains('is-active');
      btn.classList.toggle('is-active', next);
      btn.setAttribute('aria-pressed', next ? 'true' : 'false');
    });
  });

  const syncAdminUi = () => {
    const snap = getCachedSessionSnapshot() as { user?: { role?: string } } | null;
    const roleAdmin = String(snap?.user?.role || '').toLowerCase() === 'admin';
    const showAdmin = isAdminUser || roleAdmin;
    if (globalWrap) globalWrap.style.display = showAdmin ? 'flex' : 'none';
    if (!showAdmin && globalCheck) globalCheck.checked = false;
    if (adminDefWrap) adminDefWrap.hidden = !showAdmin;
    const siteDefState = (window as unknown as { __errlSiteDefaultState?: { active?: boolean } }).__errlSiteDefaultState;
    if (adminDefBadge) {
      adminDefBadge.textContent = siteDefState?.active ? 'Custom Admin Default' : 'Shipped default';
    }
  };

  if (adminPubBtn) {
    adminPubBtn.addEventListener('click', () => {
      const fn = (window as unknown as { __errlPublishSiteDefault?: (b: HTMLElement) => void }).__errlPublishSiteDefault;
      if (typeof fn === 'function') fn(adminPubBtn);
    });
  }
  if (adminClrBtn) {
    adminClrBtn.addEventListener('click', () => {
      const fn = (window as unknown as { __errlClearSiteDefault?: (b: HTMLElement) => void }).__errlClearSiteDefault;
      if (typeof fn === 'function') fn(adminClrBtn);
    });
  }

  const applyItem = (item: SavedPresetItem) => {
    activePresetKey = item.scope === 'global' ? `global:${item.id}` : item.id;
    activePresetLabel = item.name;
    applyCustomPresetPayload(item.payload, { id: activePresetKey, label: item.name });
    syncActivePresetUi(null);
    setPresetStatus(`Previewing: ${item.name} (Click Save to keep.)`);
    hydrateFromBus();
  };

  (window as unknown as { __errlApplySavedPresetById?: (id: string) => void }).__errlApplySavedPresetById = (id: string) => {
    const item = cachedItems.find((p) => p.id === id);
    if (item) applyItem(item);
  };

  const renderList = () => {
    listEl.innerHTML = '';
    if (countEl) countEl.textContent = cachedItems.length ? `${cachedItems.length} saved` : '';
    if (!cachedItems.length) {
      const hint = document.createElement('span');
      hint.className = 'phone-helper-copy';
      hint.textContent = 'Save your current setup as a reusable preset.';
      listEl.appendChild(hint);
      return;
    }
    cachedItems.forEach((item) => {
      const row = document.createElement('div');
      row.className = `scene-preset-item${item.scope === 'global' ? ' is-global' : ''}`;

      const applyBtn = document.createElement('button');
      applyBtn.type = 'button';
      applyBtn.className = 'scene-preset-item__apply';
      applyBtn.title = item.blurb || `${item.scope === 'global' ? 'Global preset' : 'Apply preset'}: ${item.name}`;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'scene-preset-item__name';
      nameSpan.textContent = item.scope === 'global' ? `★ ${item.name}` : item.name;
      const metaSpan = document.createElement('span');
      metaSpan.className = 'scene-preset-item__meta';
      const scopeDesc = describePresetScopes(item.payload);
      metaSpan.textContent = item.blurb ? `${scopeDesc} · ${item.blurb}` : scopeDesc;

      applyBtn.append(nameSpan, metaSpan);
      applyBtn.addEventListener('click', () => applyItem(item));
      row.appendChild(applyBtn);

      if (item.canDelete || item.scope === 'local') {
        const actions = document.createElement('div');
        actions.className = 'scene-preset-item__actions';

        const updBtn = document.createElement('button');
        updBtn.type = 'button';
        updBtn.className = 'mini-reset';
        updBtn.textContent = '↻';
        updBtn.title = `Update "${item.name}" with current live setup`;
        updBtn.style.padding = '2px 5px';
        updBtn.addEventListener('click', async () => {
          const payload = captureCurrentScenePresetPayload(getSelectedScopes());
          if (item.scope === 'local') {
            const next = readLocalPresets().map((p) => (p.id === item.id ? { ...p, payload } : p));
            writeLocalPresets(next);
            item.payload = payload;
            renderList();
            setPresetStatus(`Updated local preset: ${item.name}.`);
            return;
          }
          updBtn.disabled = true;
          const res = await savePortalPreset({ name: item.name, blurb: item.blurb || '', scope: item.scope, payload });
          updBtn.disabled = false;
          if (res.ok) {
            setPresetStatus(`Updated preset: ${item.name}.`);
            await loadPresets();
          } else {
            setPresetStatus(res.error || 'Could not update preset.');
          }
        });
        actions.appendChild(updBtn);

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
            emitPresetsUpdated(cachedItems);
            setPresetStatus(`Deleted local preset: ${item.name}.`);
            return;
          }
          delBtn.disabled = true;
          const res = await deletePortalPreset(item.id);
          if (res.ok) {
            cachedItems = cachedItems.filter((p) => p.id !== item.id);
            renderList();
            emitPresetsUpdated(cachedItems);
            setPresetStatus(`Deleted preset: ${item.name}.`);
          } else {
            delBtn.disabled = false;
            setPresetStatus(res.error || 'Could not delete preset.');
          }
        });
        actions.appendChild(delBtn);

        row.appendChild(actions);
      }

      listEl.appendChild(row);
    });
  };

  let deepLinkHandled = false;
  const loadPresets = async () => {
    syncAdminUi();
    const localItems = readLocalPresets();
    const remote = await fetchPortalPresets();
    if (remote.ok) {
      isAdminUser = Boolean(remote.isAdmin);
      syncAdminUi();
      const serverItems: SavedPresetItem[] = (remote.presets || []).map((p: any) => ({
        id: String(p.id),
        slug: p.slug ? String(p.slug) : undefined,
        name: String(p.name || 'Preset'),
        blurb: p.blurb ? String(p.blurb) : '',
        scope: p.scope === 'global' ? 'global' : 'user',
        canDelete: Boolean(p.canDelete),
        payload: p.payload || { controls: {} },
      }));
      cachedItems = [...serverItems, ...localItems];
    } else {
      cachedItems = localItems;
    }
    renderList();
    emitPresetsUpdated(cachedItems);

    if (!deepLinkHandled) {
      deepLinkHandled = true;
      try {
        const wanted = new URLSearchParams(window.location.search).get('scenePreset');
        if (wanted && wanted !== 'atmospheric' && wanted !== 'portal') {
          const match = cachedItems.find((p) => p.id === wanted || p.slug === wanted);
          if (match) applyItem(match);
        }
      } catch (_) {}
    }
  };

  saveBtn.addEventListener('click', async () => {
    const name = nameInput.value.trim();
    if (!name) {
      setPresetStatus('Enter a preset name first.');
      nameInput.focus();
      return;
    }
    const scopes = getSelectedScopes();
    if (!scopes.bubbles && !scopes.nav && !scopes.errl && !scopes.bg) {
      setPresetStatus('Select at least one section to include.');
      return;
    }
    const blurb = blurbInput?.value.trim() || '';
    const payload = captureCurrentScenePresetPayload(scopes);
    const snap = getCachedSessionSnapshot() as { user?: { username?: string } } | null;
    const scope = globalCheck?.checked ? 'global' : 'user';
    saveBtn.disabled = true;
    try {
      if (snap?.user?.username) {
        const res = await savePortalPreset({ name, blurb, scope, payload });
        if (res.ok) {
          nameInput.value = '';
          if (blurbInput) blurbInput.value = '';
          if (globalCheck) globalCheck.checked = false;
          setPresetStatus(`Saved ${scope === 'global' ? 'global' : 'cloud'} preset: ${name}.`);
          await loadPresets();
          return;
        }
      }
      const localItem: SavedPresetItem = {
        id: `local-${Date.now()}`,
        name,
        blurb,
        scope: 'local',
        canDelete: true,
        payload,
      };
      const nextLocal = [localItem, ...readLocalPresets().filter((p) => p.name.toLowerCase() !== name.toLowerCase())];
      writeLocalPresets(nextLocal);
      nameInput.value = '';
      if (blurbInput) blurbInput.value = '';
      setPresetStatus(`Saved local preset: ${name}.`);
      await loadPresets();
    } finally {
      saveBtn.disabled = false;
    }
  });

  loadPresets();
  window.addEventListener('errl:session-changed', () => loadPresets());
  window.addEventListener('errl:site-default-changed', () => syncAdminUi());
}

function init() {
  mountSceneControlsGlobal();
  bindSculptureControls();
  bindScenePresets();
  bindCustomPresets();
  bindCopySceneLink();
  hydrateFromBus();
  window.addEventListener(SCENE_CONTROLS_EVENT, hydrateFromBus);
  window.addEventListener('errl:scene-preset-reset', () => {
    activePresetKey = 'atmospheric';
    activePresetLabel = 'Atmospheric';
    syncActivePresetUi('atmospheric');
    setPresetStatus('Default: Atmospheric.');
    hydrateFromBus();
    try {
      window.dispatchEvent(new CustomEvent('errl:scene-preset-applied', { detail: { id: 'atmospheric', label: 'Atmospheric' } }));
    } catch (_) {}
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
