import {
  DEFAULT_SCENE_SETTINGS,
  normalizeSceneSettings,
  type NavRenderMode,
  type SceneMetaballSettings,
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
    const bundle = JSON.parse(raw) as { version?: number; scene?: unknown; ui?: unknown };
    const storedVer = bundle.version ?? 1;
    if (storedVer >= PORTAL_LAYOUT_VERSION) return;

    const params = new URLSearchParams(window.location.search);
    const scene3dOverride = params.get('scene3d') === '1';
    if (!scene3dOverride) {
      bundle.scene = normalizeSceneSettings({
        ...(typeof bundle.scene === 'object' && bundle.scene ? bundle.scene : {}),
        navRenderMode: 'dom',
      });
    }
    bundle.version = PORTAL_LAYOUT_VERSION;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(bundle));
    if (params.get('debug') === 'migrate') {
      console.info('[errl] layout migration v' + PORTAL_LAYOUT_VERSION + ' applied');
    }
  } catch (_) {}
}

type Listener = (settings: SceneSettings) => void;
const listeners = new Set<Listener>();

let cached: SceneSettings = { ...DEFAULT_SCENE_SETTINGS, metaball: { ...DEFAULT_SCENE_SETTINGS.metaball }, sculpture: { ...DEFAULT_SCENE_SETTINGS.sculpture } };

function readFromStorage(): SceneSettings {
  migrateStoredBundle();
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
    const raw = localStorage.getItem(SETTINGS_KEY);
    const bundle = raw ? JSON.parse(raw) : { version: 1, ui: {} };
    bundle.scene = settings;
    bundle.version = PORTAL_LAYOUT_VERSION;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(bundle));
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
  let beforeRaw: string | null = null;
  try {
    beforeRaw = localStorage.getItem(SETTINGS_KEY);
  } catch (_) {}
  const next = normalizeSceneSettings({
    ...cached,
    ...partial,
    metaball: { ...cached.metaball, ...(partial.metaball || {}) },
    sculpture: { ...cached.sculpture, ...(partial.sculpture || {}) },
  });
  writeToStorage(next);
  try {
    const afterRaw = localStorage.getItem(SETTINGS_KEY);
    const w = window as unknown as { __errlRecordExternalHistory?: (before: string | null, after: string | null) => void };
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
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('dom') === '1' || params.get('scene3d') === '0') return 'dom';
    if (params.get('scene3d') === '1') return 'metaball';
  } catch (_) {}
  return cached.navRenderMode;
}

export function getMetaball(): SceneMetaballSettings {
  return { ...cached.metaball };
}

export function getSculpture(): SceneSculptureSettings {
  return { ...cached.sculpture };
}

export function setMetaball(partial: Partial<SceneMetaballSettings>) {
  return patch({ metaball: { ...cached.metaball, ...partial } });
}

export function setSculpture(partial: Partial<SceneSculptureSettings>) {
  return patch({ sculpture: { ...cached.sculpture, ...partial } });
}

export function patchSceneSettings(partial: Partial<SceneSettings>) {
  return patch(partial);
}

/** Shareable query fragment for scene mode (e.g. copy link with ?scene3d=1&scenePreset=metaball). */
export function buildSceneQuery(settings?: SceneSettings): string {
  const s = settings ?? cached;
  const q = new URLSearchParams();
  if (s.navRenderMode === 'metaball') q.set('scene3d', '1');
  if (s.preset) q.set('scenePreset', s.preset);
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
    getMetaball,
    getSculpture,
    setMetaball,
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
