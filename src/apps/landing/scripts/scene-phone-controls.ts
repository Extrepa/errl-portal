/**
 * Errl Phone Scene tab — scene presets, intro preview, and scroll-orbit influence.
 */
import { mountSceneControlsGlobal, SCENE_CONTROLS_EVENT } from '../scene/bridge/sceneControls';
import { applyScenePreset, SCENE_PRESETS, type ScenePresetId } from '../scene/bridge/scene-presets';
import type { SceneSculptureSettings } from '../scene/sceneTypes';

const SCENE_PRESET_KEY = 'errl_scene_last_preset_v1';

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
      const msg = `Apply “${def.label}”? Updates scene, Rising Bubbles, and background controls. The panel footer Undo button can revert.`;
      if (!window.confirm(msg)) return;

      applyScenePreset(id);
      try {
        localStorage.setItem(SCENE_PRESET_KEY, id);
      } catch (_) {}

      syncActivePresetUi(id);
      setPresetStatus(`Applied: ${def.label}. ${def.blurb}`);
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

function init() {
  mountSceneControlsGlobal();
  bindSculptureControls();
  bindScenePresets();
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
