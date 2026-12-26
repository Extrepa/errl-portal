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

export type PortalSiteDefaultRecord = {
  id: string;
  payload: Record<string, unknown>;
  updatedAt?: number;
};

export function getCachedSessionSnapshot(): { user?: { username?: string; role?: string } | null } | null;
export function fetchPortalPresets(): Promise<{
  ok: boolean;
  presets: PortalPresetRecord[];
  isAdmin: boolean;
  siteDefault?: PortalSiteDefaultRecord | null;
}>;
export function fetchPortalSiteDefault(): Promise<{
  ok: boolean;
  siteDefault: PortalSiteDefaultRecord | null;
  isAdmin: boolean;
}>;
export function savePortalSiteDefault(payload: unknown): Promise<{
  ok: boolean;
  id?: string;
  updatedAt?: number;
  error?: string;
}>;
export function clearPortalSiteDefault(): Promise<{ ok: boolean; cleared?: boolean; error?: string }>;
export function savePortalPreset(input: {
  name: string;
  blurb?: string;
  scope?: 'global' | 'user';
  payload: unknown;
}): Promise<{ ok: boolean; id?: string; error?: string }>;
export function deletePortalPreset(id: string): Promise<{ ok: boolean; id?: string; error?: string }>;
