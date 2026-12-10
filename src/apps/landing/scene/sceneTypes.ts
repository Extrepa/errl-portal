export type NavRenderMode = 'dom';

export type SceneSculptureSettings = {
  /** How much wheel / scroll shifts the nav orbit (0 = off). */
  scrollInfluence: number;
};

export type SceneSettings = {
  navRenderMode: NavRenderMode;
  sculpture: SceneSculptureSettings;
  preset?: string;
};

export const DEFAULT_SCENE_SETTINGS: SceneSettings = {
  navRenderMode: 'dom',
  preset: 'atmospheric',
  sculpture: {
    scrollInfluence: 0.85,
  },
};

export function normalizeSceneSettings(raw: unknown): SceneSettings {
  const base: SceneSettings = {
    ...DEFAULT_SCENE_SETTINGS,
    sculpture: { ...DEFAULT_SCENE_SETTINGS.sculpture },
  };
  if (!raw || typeof raw !== 'object') return base;
  const s = raw as Partial<SceneSettings> & { navRenderMode?: string };
  base.navRenderMode = 'dom';
  if (s.sculpture && typeof s.sculpture === 'object' && typeof s.sculpture.scrollInfluence === 'number' && Number.isFinite(s.sculpture.scrollInfluence)) {
    base.sculpture.scrollInfluence = s.sculpture.scrollInfluence;
  }
  if (typeof s.preset === 'string' && s.preset !== 'metaball') {
    base.preset = s.preset;
  } else {
    base.preset = 'atmospheric';
  }
  return base;
}
