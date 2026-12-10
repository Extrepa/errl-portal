/**
 * Unified Errl Ecosystem session & UI theme store for errl.wtf.
 * Shares cookie-authenticated identity, Forum UI color modes (0=Rainbow, 1=Mono, 2=Custom Neon),
 * invert preference, notifications, portal state cloud sync, and avatar upload with forum.errl.wtf.
 */

const DEFAULT_FORUM_ORIGIN = 'https://forum.errl.wtf';
const UI_PREFS_STORAGE_KEY = 'errl_ui_prefs_v1';
const SESSION_CACHE_KEY = 'errl_session_cache_v1';
const SESSION_CACHE_TTL_MS = 45_000;

let currentSession = {
  loaded: false,
  connected: false,
  user: null,
};
let inflightSessionPromise = null;

export function getForumOrigin() {
  if (typeof window === 'undefined') return DEFAULT_FORUM_ORIGIN;
  try {
    const override = window.localStorage.getItem('errl_forum_origin');
    if (override) {
      const parsed = new URL(override);
      if (parsed.protocol === 'https:' || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
        return parsed.origin;
      }
    }
  } catch (_) {}
  return DEFAULT_FORUM_ORIGIN;
}

export function shouldConnectForum() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  if (host === 'errl.wtf' || host === 'www.errl.wtf') return true;
  try {
    if (window.localStorage.getItem('errl_forum_origin')) return true;
    const params = new URLSearchParams(window.location.search);
    return params.get('pulse') === '1' || params.get('forumSync') === '1';
  } catch (_) {
    return false;
  }
}

export function sanitizeForumUrl(raw, fallback = '') {
  const value = String(raw || '').trim();
  if (!value) return fallback;
  const origin = getForumOrigin();
  if (value.startsWith('/') && !value.startsWith('//')) {
    return `${origin}${value}`;
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' || parsed.origin === origin) {
      return parsed.href;
    }
  } catch (_) {}
  return fallback;
}

export function getForumLoginUrl(mode = 'login') {
  const origin = getForumOrigin();
  const next = typeof window !== 'undefined' ? window.location.href : 'https://errl.wtf/';
  const safeMode = mode === 'signup' ? 'signup' : 'login';
  return `${origin}/?mode=${safeMode}&next=${encodeURIComponent(next)}`;
}

export function readStoredUiPrefs() {
  const fallback = { colorMode: 0, borderColor: '#34e1ff', invertColors: false, loreEnabled: false };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(UI_PREFS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const colorMode = Number.isInteger(parsed?.colorMode) && parsed.colorMode >= 0 && parsed.colorMode <= 2
      ? parsed.colorMode
      : 0;
    const borderColor =
      typeof parsed?.borderColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.borderColor)
        ? parsed.borderColor
        : '#34e1ff';
    return {
      colorMode,
      borderColor,
      invertColors: Boolean(parsed?.invertColors),
      loreEnabled: Boolean(parsed?.loreEnabled),
    };
  } catch (_) {
    return fallback;
  }
}

export function applyUiPrefsToDocument(prefs) {
  if (typeof document === 'undefined' || !prefs) return;
  const root = document.documentElement;
  const colorMode = Number.isInteger(prefs.colorMode) ? prefs.colorMode : 0;
  const invert = Boolean(prefs.invertColors);
  const borderColor =
    typeof prefs.borderColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(prefs.borderColor)
      ? prefs.borderColor
      : null;

  root.setAttribute('data-ui-color-mode', String(colorMode));
  root.setAttribute('data-ui-invert', String(invert));
  if (borderColor) {
    root.style.setProperty('--ui-border-color', borderColor);
  } else {
    root.style.removeProperty('--ui-border-color');
  }

  try {
    window.localStorage.setItem(
      UI_PREFS_STORAGE_KEY,
      JSON.stringify({
        colorMode,
        borderColor: borderColor || '#34e1ff',
        invertColors: invert,
        loreEnabled: Boolean(prefs.loreEnabled),
      })
    );
  } catch (_) {}

  try {
    window.dispatchEvent(new CustomEvent('errl:ui-prefs-changed', { detail: { ...prefs, colorMode, borderColor, invertColors: invert } }));
  } catch (_) {}
}

function readCachedSession() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - Number(parsed.ts || 0) > SESSION_CACHE_TTL_MS) return null;
    return parsed.user ?? null;
  } catch (_) {
    return null;
  }
}

function writeCachedSession(user) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify({ ts: Date.now(), user: user || null }));
  } catch (_) {}
}

function clearCachedSession() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(SESSION_CACHE_KEY);
  } catch (_) {}
}

function emitSessionChanged() {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(
      new CustomEvent('errl:session-changed', {
        detail: { ...currentSession },
      })
    );
  } catch (_) {}
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  } catch (_) {
    return { ok: false, status: 0, data: null };
  } finally {
    window.clearTimeout(timer);
  }
}

export function getCachedSessionSnapshot() {
  return { ...currentSession };
}

export async function getSession({ forceRefresh = false } = {}) {
  if (typeof window === 'undefined') return { loaded: true, connected: false, user: null };

  if (!shouldConnectForum()) {
    currentSession = { loaded: true, connected: false, user: null };
    return { ...currentSession };
  }

  if (!forceRefresh && currentSession.loaded && currentSession.connected) {
    return { ...currentSession };
  }

  if (!forceRefresh) {
    const cached = readCachedSession();
    if (cached) {
      currentSession = { loaded: true, connected: true, user: cached };
      emitSessionChanged();
    }
  }

  if (inflightSessionPromise && !forceRefresh) {
    return inflightSessionPromise;
  }

  const origin = getForumOrigin();
  inflightSessionPromise = (async () => {
    const { ok, data } = await fetchJsonWithTimeout(`${origin}/api/auth/me`, {
      method: 'GET',
      credentials: 'include',
    });

    if (ok && data && 'user' in data) {
      const user = data.user || null;
      currentSession = { loaded: true, connected: true, user };
      writeCachedSession(user);
      if (user) {
        applyUiPrefsToDocument({
          colorMode: user.uiColorMode ?? 0,
          borderColor: user.uiBorderColor ?? '#34e1ff',
          invertColors: Boolean(user.uiInvertColors),
          loreEnabled: Boolean(user.uiLoreEnabled),
        });
      }
    } else {
      currentSession = { loaded: true, connected: false, user: currentSession.user || null };
    }

    emitSessionChanged();
    inflightSessionPromise = null;
    return { ...currentSession };
  })();

  return inflightSessionPromise;
}

export async function loginWithPassword(identifier, password) {
  const origin = getForumOrigin();
  const { ok, data } = await fetchJsonWithTimeout(
    `${origin}/api/auth/login`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: String(identifier || '').trim(), password: String(password || '') }),
    },
    7000
  );

  if (!ok || !data?.ok) {
    return { ok: false, error: data?.error || 'Unable to sign in right now.' };
  }

  clearCachedSession();
  const next = await getSession({ forceRefresh: true });
  return { ok: true, user: next.user };
}

export async function logout() {
  const origin = getForumOrigin();
  await fetchJsonWithTimeout(
    `${origin}/api/auth/logout`,
    {
      method: 'POST',
      credentials: 'include',
    },
    5000
  );
  clearCachedSession();
  currentSession = { loaded: true, connected: true, user: null };
  emitSessionChanged();
  return { ok: true };
}

export async function updateUiPrefs(patch = {}) {
  const merged = { ...readStoredUiPrefs(), ...patch };
  applyUiPrefsToDocument(merged);

  if (currentSession.user) {
    currentSession = {
      ...currentSession,
      user: {
        ...currentSession.user,
        uiColorMode: merged.colorMode,
        uiBorderColor: merged.borderColor,
        uiInvertColors: merged.invertColors,
        uiLoreEnabled: merged.loreEnabled,
      },
    };
    writeCachedSession(currentSession.user);
  }

  if (!shouldConnectForum() || !currentSession.user) {
    return { ok: true, localOnly: true, prefs: merged };
  }

  const origin = getForumOrigin();
  const { ok, data } = await fetchJsonWithTimeout(
    `${origin}/api/auth/ui-prefs`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        colorMode: merged.colorMode,
        borderColor: merged.borderColor,
        invertColors: merged.invertColors,
        loreEnabled: merged.loreEnabled,
      }),
    },
    5000
  );

  return { ok, prefs: merged, data };
}

export async function fetchForumPulse() {
  if (!shouldConnectForum()) return null;
  const origin = getForumOrigin();
  const { ok, data } = await fetchJsonWithTimeout(`${origin}/api/public/pulse`, { method: 'GET' }, 4500);
  return ok && data?.ok ? data : null;
}

export async function fetchPortalState() {
  if (!shouldConnectForum()) return { ok: false, error: 'Not connected.' };
  const origin = getForumOrigin();
  const { ok, data } = await fetchJsonWithTimeout(
    `${origin}/api/account/portal-state`,
    { method: 'GET', credentials: 'include' },
    5000
  );
  return ok && data?.ok ? { ok: true, ...data } : { ok: false, error: data?.error || 'Unable to load cloud state.' };
}

export async function savePortalState(payload) {
  if (!shouldConnectForum()) return { ok: false, error: 'Not connected.' };
  const origin = getForumOrigin();
  const { ok, data } = await fetchJsonWithTimeout(
    `${origin}/api/account/portal-state`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {}),
    },
    6000
  );
  return ok && data?.ok ? { ok: true, ...data } : { ok: false, error: data?.error || 'Unable to save cloud state.' };
}

export async function uploadForumAvatar({ svg, state = {} }) {
  if (!shouldConnectForum()) return { ok: false, error: 'Forum sync is only active on errl.wtf.' };
  const origin = getForumOrigin();
  const { ok, data } = await fetchJsonWithTimeout(
    `${origin}/api/account/avatar`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ svg, state }),
    },
    8000
  );
  if (!ok || !data?.success) {
    return { ok: false, error: data?.error || 'Failed to save Forum avatar.' };
  }
  await getSession({ forceRefresh: true });
  return { ok: true, avatarUrl: sanitizeForumUrl(data.avatarUrl, '') };
}

// Immediately apply cached UI color preferences on boot (zero flash before /api/auth/me resolves)
applyUiPrefsToDocument(readStoredUiPrefs());

// Expose global bridge for non-module landing scripts (Errl Phone / SVG Colorer)
if (typeof window !== 'undefined') {
  window.errlSession = {
    getForumOrigin,
    shouldConnectForum,
    sanitizeForumUrl,
    getForumLoginUrl,
    readStoredUiPrefs,
    applyUiPrefsToDocument,
    getCachedSessionSnapshot,
    getSession,
    loginWithPassword,
    logout,
    updateUiPrefs,
    fetchForumPulse,
    fetchPortalState,
    savePortalState,
    uploadForumAvatar,
  };
}
