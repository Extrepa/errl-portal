import type { SceneSettings } from '../sceneTypes';
import { DEFAULT_SCENE_SETTINGS } from '../sceneTypes';
import { patchSceneSettings } from './sceneControls';

export type ScenePresetId = 'atmospheric' | 'portal';

export type PresetScopeFlags = {
  bubbles?: boolean;
  nav?: boolean;
  errl?: boolean;
  bg?: boolean;
  scroll?: boolean;
};

export type CustomPresetPayload = {
  v?: number;
  scrollInfluence?: number;
  controls?: Record<string, string | boolean | number>;
  bubbleLab?: Record<string, unknown>;
  navLab?: Record<string, unknown>;
  hueLayers?: Record<string, unknown>;
  glMood?: string;
  scopes?: PresetScopeFlags;
};

export type ScenePresetDef = {
  id: ScenePresetId;
  label: string;
  blurb: string;
  scene: Partial<SceneSettings>;
  controls?: Record<string, string | boolean | number>;
  bubbleLab?: Record<string, unknown>;
  navLab?: Record<string, unknown>;
};

export const SCENE_PRESETS: Record<ScenePresetId, ScenePresetDef> = {
  atmospheric: {
    id: 'atmospheric',
    label: 'Atmospheric (Default)',
    blurb: 'Current look: Lava Lamp nav, calm Soap Pearl spheres & deep vignette.',
    scene: {
      preset: 'atmospheric',
      navRenderMode: 'dom',
      sculpture: { scrollInfluence: 0.8 },
    },
    controls: {
      rbInteractionMode: 'ambient',
      rbSpeed: '0.45',
      rbDensity: '1.2',
      rbScale: '0.95',
      rbWobble: '0.28',
      rbFreq: '0.42',
      rbAlpha: '0.52',
      navOrbitSpeed: '0.55',
      navRadius: '1.05',
      hueEnabled: false,
      shimmerToggle: false,
      vignetteToggle: true,
    },
    bubbleLab: {
      form: 'spheres',
      activeForms: ['spheres'],
      mixForms: false,
      fillStyle: 'hollow',
      activeFills: ['hollow'],
      blendFills: false,
      finish: 'thin-film',
      activeFinishes: ['thin-film'],
      mixFinishes: false,
      palette: 'soap-pearl',
      activePalettes: ['soap-pearl'],
      mixPalettes: false,
      interaction: 'ambient',
      backdrop: 'portal-default',
      riseSpeed: 0.45,
      count: 31,
      scale: 0.95,
      opacity: 0.52,
      wobble: 0.28,
      avoidErrl: true,
      avoidErrlStrength: 0.35,
    },
    navLab: {
      mode: 'lava',
      styleEnabled: false,
      palette: 'soap-pearl',
      activePalettes: ['soap-pearl'],
      mixPalettes: false,
      finish: 'frosted-pearl',
      activeFinishes: ['frosted-pearl'],
      mixFinishes: false,
      spacing: 1.0,
    },
  },
  portal: {
    id: 'portal',
    label: 'Portal Classic',
    blurb: 'Classic look: orbital nav bubbles, Soap Pearl oil halos & shimmer backdrop.',
    scene: {
      preset: 'portal',
      navRenderMode: 'dom',
      sculpture: { scrollInfluence: 1.0 },
    },
    controls: {
      rbInteractionMode: 'ambient',
      rbSpeed: '0.7',
      rbDensity: '1.08',
      rbScale: '1.0',
      rbWobble: '0.55',
      rbFreq: '0.7',
      rbAlpha: '0.7',
      navOrbitSpeed: '0.65',
      navRadius: '1.08',
      classicGooEnabled: true,
      hueEnabled: false,
      shimmerToggle: true,
      vignetteToggle: false,
    },
    bubbleLab: {
      form: 'rings',
      activeForms: ['rings'],
      mixForms: false,
      fillStyle: 'hollow',
      activeFills: ['hollow'],
      blendFills: false,
      finish: 'frosted-pearl',
      activeFinishes: ['frosted-pearl'],
      mixFinishes: false,
      palette: 'soap-pearl',
      activePalettes: ['soap-pearl'],
      mixPalettes: false,
      interaction: 'ambient',
      backdrop: 'portal-default',
      blendMode: 'screen',
      riseSpeed: 0.7,
      count: 28,
      scale: 1.0,
      opacity: 0.7,
      wobble: 0.55,
      avoidErrl: true,
      avoidErrlStrength: 0.35,
    },
    navLab: {
      mode: 'orbital',
      styleEnabled: false,
      palette: 'soap-pearl',
      activePalettes: ['soap-pearl'],
      mixPalettes: false,
      finish: 'frosted-pearl',
      activeFinishes: ['frosted-pearl'],
      mixFinishes: false,
      spacing: 1.04,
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

const SCOPED_CONTROL_IDS: Record<Exclude<keyof PresetScopeFlags, 'scroll'>, readonly string[]> = {
  bubbles: ['rbInteractionMode', 'rbSpeed', 'rbDensity', 'rbScale', 'rbWobble', 'rbFreq', 'rbAlpha'],
  nav: ['navOrbitSpeed', 'navRadius', 'navOrbSize'],
  errl: [
    'errlSize',
    'errlOutlineThickness',
    'classicGooEnabled',
    'classicGooStrength',
    'classicGooWobble',
    'classicGooSpeed',
  ],
  bg: ['hueEnabled', 'hueTarget', 'hueInt', 'hueSat', 'shimmerToggle', 'vignetteToggle', 'bgSpeed', 'bgDensity', 'glAlpha'],
};

type PresetWindow = Window & {
  errlBubbleLab?: { getConfig?: () => Record<string, unknown> };
  errlNavLab?: { getConfig?: () => Record<string, unknown> };
  ErrlHueController?: { layers?: Record<string, unknown> };
  __errlApplyBubbleLabBundle?: (raw: Record<string, unknown> | null) => void;
  __errlApplyNavLabBundle?: (raw: Record<string, unknown> | null) => void;
  __errlApplyHueLayers?: (layers: Record<string, unknown>) => void;
  __errlGetCurrentBundle?: () => { ui?: { glMood?: string } };
  __errlSyncGlMoodFromBundle?: () => void;
  __errlRecordExternalHistory?: (before: string | null, after: string | null) => void;
};

export function describePresetScopes(payload: CustomPresetPayload | null | undefined): string {
  if (!payload || typeof payload !== 'object') return 'Legacy';
  const s = payload.scopes;
  if (!s) return 'Full';
  const parts: string[] = [];
  if (s.bubbles !== false) parts.push('Bubbles');
  if (s.nav !== false) parts.push('Nav');
  if (s.errl !== false) parts.push('Errl');
  if (s.bg !== false) parts.push('BG');
  if (parts.length === 4) return 'Full';
  return parts.join(' · ') || 'Custom';
}

export function captureCurrentScenePresetPayload(scopes: PresetScopeFlags = {
  bubbles: true,
  nav: true,
  errl: true,
  bg: true,
  scroll: true,
}): CustomPresetPayload {
  const w = window as PresetWindow;
  const normalizedScopes: PresetScopeFlags = {
    bubbles: scopes.bubbles !== false,
    nav: scopes.nav !== false,
    errl: scopes.errl !== false,
    bg: scopes.bg !== false,
    scroll: scopes.scroll !== false,
  };
  const controls: Record<string, string | boolean | number> = {};
  (Object.keys(SCOPED_CONTROL_IDS) as Array<keyof typeof SCOPED_CONTROL_IDS>).forEach((scope) => {
    if (!normalizedScopes[scope]) return;
    SCOPED_CONTROL_IDS[scope].forEach((id) => {
      const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
      if (!el) return;
      if (el instanceof HTMLInputElement && el.type === 'checkbox') {
        controls[id] = el.checked;
      } else {
        controls[id] = el.value;
      }
    });
  });

  const payload: CustomPresetPayload = {
    v: 2,
    scopes: normalizedScopes,
    controls,
  };

  if (normalizedScopes.scroll) {
    const scrollEl = document.getElementById('sceneSculptureScroll') as HTMLInputElement | null;
    const scrollInfluence = scrollEl ? Number(scrollEl.value) : 0.85;
    payload.scrollInfluence = Number.isFinite(scrollInfluence) ? scrollInfluence : 0.85;
  }

  if (normalizedScopes.bubbles && w.errlBubbleLab?.getConfig) {
    payload.bubbleLab = JSON.parse(JSON.stringify(w.errlBubbleLab.getConfig()));
  }

  if (normalizedScopes.nav && w.errlNavLab?.getConfig) {
    payload.navLab = JSON.parse(JSON.stringify(w.errlNavLab.getConfig()));
  }

  if (normalizedScopes.bg) {
    if (w.ErrlHueController?.layers) {
      payload.hueLayers = JSON.parse(JSON.stringify(w.ErrlHueController.layers));
    }
    const mood = w.__errlGetCurrentBundle?.()?.ui?.glMood;
    if (mood) payload.glMood = String(mood);
  }

  return payload;
}

function emitPresetApplied(id: string | null, label: string | null) {
  try {
    window.dispatchEvent(new CustomEvent('errl:scene-preset-applied', { detail: { id, label } }));
  } catch (_) {}
}

export function applyCustomPresetPayload(
  payload: CustomPresetPayload,
  meta: { id?: string | null; label?: string | null } = {},
) {
  if (!payload || typeof payload !== 'object') return;
  const w = window as PresetWindow;
  let beforeRaw: string | null = null;
  try {
    beforeRaw = w.__errlGetCurrentBundle ? JSON.stringify(w.__errlGetCurrentBundle()) : null;
  } catch (_) {}

  if (typeof payload.scrollInfluence === 'number' && Number.isFinite(payload.scrollInfluence)) {
    patchSceneSettings({
      navRenderMode: 'dom',
      sculpture: { ...DEFAULT_SCENE_SETTINGS.sculpture, scrollInfluence: payload.scrollInfluence },
    });
  }
  if (payload.bubbleLab && typeof payload.bubbleLab === 'object' && w.__errlApplyBubbleLabBundle) {
    w.__errlApplyBubbleLabBundle(payload.bubbleLab);
  }
  if (payload.navLab && typeof payload.navLab === 'object' && w.__errlApplyNavLabBundle) {
    w.__errlApplyNavLabBundle(payload.navLab);
  }
  if (payload.hueLayers && typeof payload.hueLayers === 'object' && w.__errlApplyHueLayers) {
    w.__errlApplyHueLayers(payload.hueLayers);
  }
  if (payload.controls && typeof payload.controls === 'object') {
    for (const [k, v] of Object.entries(payload.controls)) {
      setControlValue(k, v);
    }
  }
  if (typeof payload.glMood === 'string' && w.__errlSyncGlMoodFromBundle) {
    const btn = document.querySelector(`[data-gl-mood="${payload.glMood}"]`) as HTMLButtonElement | null;
    if (btn && payload.glMood !== 'off') btn.click();
  }

  try {
    const afterRaw = w.__errlGetCurrentBundle ? JSON.stringify(w.__errlGetCurrentBundle()) : null;
    if (w.__errlRecordExternalHistory && beforeRaw && afterRaw && beforeRaw !== afterRaw) {
      w.__errlRecordExternalHistory(beforeRaw, afterRaw);
    }
  } catch (_) {}

  emitPresetApplied(meta.id ?? null, meta.label ?? 'Custom');
}

export function applyScenePreset(id: ScenePresetId): { needsReload: boolean } {
  const def = SCENE_PRESETS[id];
  if (!def) return { needsReload: false };
  const w = window as PresetWindow;
  let beforeRaw: string | null = null;
  try {
    beforeRaw = w.__errlGetCurrentBundle ? JSON.stringify(w.__errlGetCurrentBundle()) : null;
  } catch (_) {}

  patchSceneSettings({
    ...def.scene,
    navRenderMode: 'dom',
    sculpture: { ...DEFAULT_SCENE_SETTINGS.sculpture, ...def.scene.sculpture },
  });

  if (def.bubbleLab && w.__errlApplyBubbleLabBundle) {
    w.__errlApplyBubbleLabBundle(def.bubbleLab);
  }
  if (def.navLab && w.__errlApplyNavLabBundle) {
    w.__errlApplyNavLabBundle(def.navLab);
  }
  if (def.controls) {
    Object.entries(def.controls).forEach(([key, val]) => setControlValue(key, val));
  }

  try {
    const afterRaw = w.__errlGetCurrentBundle ? JSON.stringify(w.__errlGetCurrentBundle()) : null;
    if (w.__errlRecordExternalHistory && beforeRaw && afterRaw && beforeRaw !== afterRaw) {
      w.__errlRecordExternalHistory(beforeRaw, afterRaw);
    }
  } catch (_) {}

  emitPresetApplied(id, id === 'portal' ? 'Portal Classic' : 'Atmospheric');
  return { needsReload: false };
}
