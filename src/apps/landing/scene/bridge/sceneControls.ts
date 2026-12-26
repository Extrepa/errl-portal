import {
  DEFAULT_SCENE_SETTINGS,
  normalizeSceneSettings,
  type NavRenderMode,
  type SceneSculptureSettings,
  type SceneSettings,
} from '../sceneTypes';
import { PORTAL_LAYOUT_VERSION } from '../portalVersion';

export const SCENE_CONTROLS_EVENT = 'errl:scene-controls-changed';
const SETTINGS_KEY = 'errl_portal_settings_v1';

function migrateStoredBundle(): void {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return;
    const bundle = JSON.parse(raw) as {
      version?: number;
      scene?: { navRenderMode?: string; preset?: string; metaball?: unknown; sculpture?: unknown };
      ui?: unknown;
    };
    const storedVer = bundle.version ?? 1;
    const hasLegacyMetaball =
      bundle.scene &&
      (bundle.scene.navRenderMode === 'metaball' ||
        bundle.scene.preset === 'metaball' ||
        'metaball' in bundle.scene);

    if (storedVer >= PORTAL_LAYOUT_VERSION && !hasLegacyMetaball) return;

    bundle.scene = normalizeSceneSettings(bundle.scene);
    bundle.version = PORTAL_LAYOUT_VERSION;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(bundle));
    const params = new URLSearchParams(window.location.search);
    if (params.get('debug') === 'migrate') {
      console.info('[errl] layout migration v' + PORTAL_LAYOUT_VERSION + ' applied');
    }
  } catch (_) {}
}

type Listener = (settings: SceneSettings) => void;
const listeners = new Set<Listener>();

let cached: SceneSettings = {
  ...DEFAULT_SCENE_SETTINGS,
  sculpture: { ...DEFAULT_SCENE_SETTINGS.sculpture },
};

function readFromStorage(): SceneSettings {
  migrateStoredBundle();
  try {
    const w = window as unknown as { __errlGetCurrentBundle?: () => { scene?: unknown } };
    if (typeof w.__errlGetCurrentBundle === 'function') {
      const mem = w.__errlGetCurrentBundle();
      if (mem && mem.scene) return normalizeSceneSettings(mem.scene);
    }
  } catch (_) {}
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return normalizeSceneSettings(null);
    const bundle = JSON.parse(raw) as { scene?: unknown };
    return normalizeSceneSettings(bundle.scene);
  } catch (_) {
    return normalizeSceneSettings(null);
  }
}

function writeToStorage(settings: SceneSettings) {
  try {
    const w = window as unknown as { __errlPatchSceneDraft?: (s: SceneSettings) => void };
    if (typeof w.__errlPatchSceneDraft === 'function') {
      w.__errlPatchSceneDraft(settings);
    }
  } catch (_) {}
}

function emit(settings: SceneSettings) {
  cached = settings;
  try {
    window.dispatchEvent(new CustomEvent(SCENE_CONTROLS_EVENT, { detail: { settings } }));
  } catch (_) {}
  listeners.forEach((fn) => fn(settings));
}

function patch(partial: Partial<SceneSettings>) {
  const w = window as unknown as {
    __errlGetCurrentBundle?: () => unknown;
    __errlRecordExternalHistory?: (before: string | null, after: string | null) => void;
  };
  let beforeRaw: string | null = null;
  try {
    beforeRaw = typeof w.__errlGetCurrentBundle === 'function'
      ? JSON.stringify(w.__errlGetCurrentBundle())
      : localStorage.getItem(SETTINGS_KEY);
  } catch (_) {}
  const next = normalizeSceneSettings({
    ...cached,
    ...partial,
    sculpture: { ...cached.sculpture, ...(partial.sculpture || {}) },
  });
  writeToStorage(next);
  try {
    const afterRaw = typeof w.__errlGetCurrentBundle === 'function'
      ? JSON.stringify(w.__errlGetCurrentBundle())
      : localStorage.getItem(SETTINGS_KEY);
    if (typeof w.__errlRecordExternalHistory === 'function' && beforeRaw && afterRaw && beforeRaw !== afterRaw) {
      w.__errlRecordExternalHistory(beforeRaw, afterRaw);
    }
  } catch (_) {}
  emit(next);
  return next;
}

export function initSceneControls() {
  cached = readFromStorage();
  emit(cached);
}

/** Re-read bundle.scene from localStorage after portal-app setBundle (no write). */
export function reloadFromStorage() {
  cached = readFromStorage();
  emit(cached);
  return cached;
}

export function getSceneSettings(): SceneSettings {
  return cached;
}

export function getNavRenderMode(): NavRenderMode {
  return 'dom';
}

export function getSculpture(): SceneSculptureSettings {
  return { ...cached.sculpture };
}

export function setSculpture(partial: Partial<SceneSculptureSettings>) {
  return patch({ sculpture: { ...cached.sculpture, ...partial } });
}

export function patchSceneSettings(partial: Partial<SceneSettings>) {
  return patch(partial);
}

/** Shareable query fragment for scene preset (e.g. ?scenePreset=atmospheric). */
export function buildSceneQuery(settings?: SceneSettings): string {
  const s = settings ?? cached;
  const q = new URLSearchParams();
  if (s.preset && s.preset !== 'metaball') q.set('scenePreset', s.preset);
  return q.toString();
}

export function subscribeSceneControls(fn: Listener) {
  listeners.add(fn);
  fn(cached);
  return () => listeners.delete(fn);
}

export function buildSceneControlsApi() {
  return {
    getSceneSettings,
    getNavRenderMode,
    getSculpture,
    setSculpture,
    patchSceneSettings,
    buildSceneQuery,
    subscribe: subscribeSceneControls,
    reloadFromStorage,
  };
}

declare global {
  interface Window {
    errlSceneControls?: ReturnType<typeof buildSceneControlsApi>;
  }
}

export function mountSceneControlsGlobal() {
  if (typeof window === 'undefined') return;
  initSceneControls();
  window.errlSceneControls = buildSceneControlsApi();
}
