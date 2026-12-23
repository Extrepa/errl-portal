export type PortalPresetRecord = {
  id: string;
  slug?: string;
  name: string;
  blurb?: string;
  scope: 'global' | 'user';
  canDelete?: boolean;
  payload: Record<string, unknown>;
  updatedAt?: number;
};

export function getCachedSessionSnapshot(): { user?: { username?: string; role?: string } | null } | null;
export function fetchPortalPresets(): Promise<{ ok: boolean; presets: PortalPresetRecord[]; isAdmin: boolean }>;
export function savePortalPreset(input: {
  name: string;
  blurb?: string;
  scope?: 'global' | 'user';
  payload: unknown;
}): Promise<{ ok: boolean; id?: string; error?: string }>;
export function deletePortalPreset(id: string): Promise<{ ok: boolean; id?: string; error?: string }>;
