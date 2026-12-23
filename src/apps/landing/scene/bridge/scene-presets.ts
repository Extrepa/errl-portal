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
    blurb: 'Slow drift, deep vignette frame, calm ambient bubbles.',
    scene: {
      preset: 'atmospheric',
      navRenderMode: 'dom',
      sculpture: { scrollInfluence: 0.8 },
    },
    controls: {
      rbInteractionMode: 'ambient',
      rbSpeed: '0.78',
      rbDensity: '0.95',
      rbScale: '0.95',
      rbWobble: '0.24',
      rbFreq: '0.38',
      rbAlpha: '0.48',
      navOrbitSpeed: '0.42',
      navRadius: '1.02',
      hueEnabled: false,
      shimmerToggle: false,
      vignetteToggle: true,
    },
  },
  portal: {
    id: 'portal',
    label: 'Portal Classic',
    blurb: 'Lively bright bubbles, larger shimmer orbit, open cosmic backdrop.',
    scene: {
      preset: 'portal',
      navRenderMode: 'dom',
      sculpture: { scrollInfluence: 1.15 },
    },
    controls: {
      rbInteractionMode: 'classic',
      rbSpeed: '1.38',
      rbDensity: '1.45',
      rbScale: '1.18',
      rbWobble: '0.62',
      rbFreq: '0.88',
      rbAlpha: '0.82',
      navOrbitSpeed: '0.92',
      navRadius: '1.16',
      hueEnabled: false,
      shimmerToggle: true,
      vignetteToggle: false,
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

const CAPTURED_CONTROL_IDS = [
  'rbInteractionMode',
  'rbSpeed',
  'rbDensity',
  'rbScale',
  'rbWobble',
  'rbFreq',
  'rbAlpha',
  'navOrbitSpeed',
  'navRadius',
  'navOrbSize',
  'errlSize',
  'hueEnabled',
  'hueTarget',
  'hueInt',
  'hueSat',
  'shimmerToggle',
  'vignetteToggle',
] as const;

export type CustomPresetPayload = {
  scrollInfluence?: number;
  controls: Record<string, string | boolean | number>;
};

export function captureCurrentScenePresetPayload(): CustomPresetPayload {
  const controls: Record<string, string | boolean | number> = {};
  CAPTURED_CONTROL_IDS.forEach((id) => {
    const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
    if (!el) return;
    if (el instanceof HTMLInputElement && el.type === 'checkbox') {
      controls[id] = el.checked;
    } else {
      controls[id] = el.value;
    }
  });
  const scrollEl = document.getElementById('sceneSculptureScroll') as HTMLInputElement | null;
  const scrollInfluence = scrollEl ? Number(scrollEl.value) : 0.85;
  return { scrollInfluence: Number.isFinite(scrollInfluence) ? scrollInfluence : 0.85, controls };
}

export function applyCustomPresetPayload(payload: CustomPresetPayload) {
  if (!payload || typeof payload !== 'object') return;
  if (typeof payload.scrollInfluence === 'number' && Number.isFinite(payload.scrollInfluence)) {
    patchSceneSettings({
      navRenderMode: 'dom',
      sculpture: { ...DEFAULT_SCENE_SETTINGS.sculpture, scrollInfluence: payload.scrollInfluence },
    });
  }
  if (payload.controls && typeof payload.controls === 'object') {
    for (const [k, v] of Object.entries(payload.controls)) {
      setControlValue(k, v);
    }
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
