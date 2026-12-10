import type { SceneSettings } from '../sceneTypes';
import { DEFAULT_SCENE_SETTINGS } from '../sceneTypes';
import { patchSceneSettings } from './sceneControls';

export type ScenePresetId = 'atmospheric' | 'portal';

export type ScenePresetDef = {
  id: ScenePresetId;
  label: string;
  blurb: string;
  scene: Partial<SceneSettings>;
  controls?: Record<string, string | boolean | number>;
};

export const SCENE_PRESETS: Record<ScenePresetId, ScenePresetDef> = {
  atmospheric: {
    id: 'atmospheric',
    label: 'Atmospheric (Default)',
    blurb: 'Slow drift, deep vignette frame, classic DOM nav.',
    scene: {
      preset: 'atmospheric',
      navRenderMode: 'dom',
      sculpture: { scrollInfluence: 0.85 },
    },
    controls: {
      rbInteractionMode: 'ambient',
      rbWobble: '0.28',
      rbFreq: '0.42',
      rbAlpha: '0.52',
      navOrbitSpeed: '0.55',
      navRadius: '1.05',
      hueEnabled: false,
      shimmerToggle: false,
      vignetteToggle: true,
    },
  },
  portal: {
    id: 'portal',
    label: 'Portal Classic',
    blurb: 'Brighter bubbles, slightly faster orbit, classic DOM nav.',
    scene: {
      preset: 'portal',
      navRenderMode: 'dom',
      sculpture: { scrollInfluence: 1 },
    },
    controls: {
      rbInteractionMode: 'ambient',
      rbWobble: '0.45',
      rbFreq: '0.72',
      rbAlpha: '0.68',
      navOrbitSpeed: '0.72',
      navRadius: '1.1',
      hueEnabled: false,
      shimmerToggle: false,
      vignetteToggle: true,
    },
  },
};

function setControlValue(id: string, value: string | boolean | number) {
  const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
  if (!el) return;
  if (el instanceof HTMLInputElement && el.type === 'checkbox') {
    el.checked = !!value;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  } else {
    el.value = String(value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

export function applyScenePreset(id: ScenePresetId): { needsReload: boolean } {
  const def = SCENE_PRESETS[id];
  if (!def) return { needsReload: false };

  patchSceneSettings({
    ...def.scene,
    navRenderMode: 'dom',
    sculpture: { ...DEFAULT_SCENE_SETTINGS.sculpture, ...def.scene.sculpture },
  });

  if (def.controls) {
    Object.entries(def.controls).forEach(([key, val]) => setControlValue(key, val));
  }

  return { needsReload: false };
}
