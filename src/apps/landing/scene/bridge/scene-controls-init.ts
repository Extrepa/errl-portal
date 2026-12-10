import { applyNavRenderModeToDocument } from '../navRenderMode';
import { mountSceneControlsGlobal } from './sceneControls';
import { applyScenePreset, type ScenePresetId } from './scene-presets';

const VALID_PRESETS = new Set<ScenePresetId>(['atmospheric', 'portal']);

export function hydrateScenePresetFromUrl(): void {
  try {
    const id = new URLSearchParams(window.location.search).get('scenePreset') as ScenePresetId | null;
    if (!id || !VALID_PRESETS.has(id)) return;
    // Wait until portal-app has bound listeners & loaded persisted defaults so preset wins cleanly
    const apply = () => applyScenePreset(id);
    if (document.readyState === 'complete') {
      setTimeout(apply, 60);
    } else {
      window.addEventListener('load', () => setTimeout(apply, 60), { once: true });
    }
  } catch (_) {}
}

mountSceneControlsGlobal();
applyNavRenderModeToDocument();
hydrateScenePresetFromUrl();
