import {
  getNavRenderMode as getModeFromBus,
  getSceneSettings as getSettingsFromBus,
  mountSceneControlsGlobal,
  patchSceneSettings,
  SCENE_CONTROLS_EVENT,
} from './bridge/sceneControls';
import type { NavRenderMode, SceneSettings } from './sceneTypes';

export const NAV_RENDER_MODE_EVENT = SCENE_CONTROLS_EVENT;

export function ensureSceneControlsInit() {
  if (typeof window !== 'undefined' && !window.errlSceneControls) {
    mountSceneControlsGlobal();
  }
}

export function getNavRenderMode(): NavRenderMode {
  ensureSceneControlsInit();
  return getModeFromBus();
}

export function isMetaballNavActive(): boolean {
  return false;
}

export function applyNavRenderModeToDocument() {
  if (typeof document === 'undefined') return;
  const body = document.body;
  body.classList.remove('errl-nav-mode-metaball', 'errl-scene-3d-nav');
  body.classList.add('errl-nav-mode-dom');
  try {
    const toggle = document.getElementById('glOrbsToggle') as HTMLInputElement | null;
    const w = window as Window & { errlGLLoaded?: boolean; errlGLShowOrbs?: (show: boolean) => void };
    if (w.errlGLLoaded) {
      w.errlGLShowOrbs?.(toggle ? toggle.checked : false);
    }
  } catch (_) {}
  try {
    window.dispatchEvent(new CustomEvent(NAV_RENDER_MODE_EVENT, { detail: { mode: 'dom', settings: getSceneSettings() } }));
  } catch (_) {}
}

export function setNavRenderMode(_mode: NavRenderMode = 'dom') {
  ensureSceneControlsInit();
  patchSceneSettings({ navRenderMode: 'dom' });
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('scene3d') || url.searchParams.has('dom')) {
      url.searchParams.delete('scene3d');
      url.searchParams.delete('dom');
      window.history.replaceState(null, '', url.toString());
    }
  } catch (_) {}
  applyNavRenderModeToDocument();
}

export function getSceneSettings(): SceneSettings {
  ensureSceneControlsInit();
  return getSettingsFromBus();
}
