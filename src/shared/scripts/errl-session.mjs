/**
 * Unified Errl Ecosystem session & UI theme store for errl.wtf.
 * Shares cookie-authenticated identity, Forum UI color modes (0=Rainbow, 1=Mono, 2=Custom Neon),
 * invert preference, notifications, portal state cloud sync, and avatar upload with forum.errl.wtf.
 */

const DEFAULT_FORUM_ORIGIN = 'https://forum.errl.wtf';
const UI_PREFS_STORAGE_KEY = 'errl_ui_prefs_v1';
const SESSION_CACHE_KEY = 'errl_session_cache_v1';
const SESSION_CACHE_TTL_MS = 10 * 60_000;

let currentSession = {
  loaded: false,
  connected: false,
  user: null,
};
let inflightSessionPromise = null;
let lastSessionCheckAt = 0;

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
  if (host === 'errl.wtf' || host.endsWith('.errl.wtf')) return true;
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
  const safeMode = mode === 'signup' ? 'signup' : mode === 'forgot' ? 'forgot' : 'login';
  return `${origin}/?mode=${safeMode}&next=${encodeURIComponent(next)}`;
}

export function getForumGoogleAuthUrl() {
  const origin = getForumOrigin();
  const next = typeof window !== 'undefined' ? window.location.href : 'https://errl.wtf/';
  return `${origin}/api/auth/google?next=${encodeURIComponent(next)}`;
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

export function previewUiPrefsToDocument(prefs) {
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
    window.dispatchEvent(new CustomEvent('errl:ui-prefs-changed', { detail: { ...prefs, colorMode, borderColor, invertColors: invert, previewOnly: true } }));
  } catch (_) {}
}

export function applyUiPrefsToDocument(prefs) {
  if (typeof document === 'undefined' || !prefs) return;
  const colorMode = Number.isInteger(prefs.colorMode) ? prefs.colorMode : 0;
  const invert = Boolean(prefs.invertColors);
  const borderColor =
    typeof prefs.borderColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(prefs.borderColor)
      ? prefs.borderColor
      : null;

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

  previewUiPrefsToDocument(prefs);
}

export function clearStoredUiPrefs() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(UI_PREFS_STORAGE_KEY);
  } catch (_) {}
}

function readCachedSession() {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.localStorage.getItem(SESSION_CACHE_KEY) ||
      window.sessionStorage.getItem(SESSION_CACHE_KEY);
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
  const payload = JSON.stringify({ ts: Date.now(), user: user || null });
  try {
    window.localStorage.setItem(SESSION_CACHE_KEY, payload);
  } catch (_) {}
  try {
    window.sessionStorage.setItem(SESSION_CACHE_KEY, payload);
  } catch (_) {}
}

function clearCachedSession() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SESSION_CACHE_KEY);
  } catch (_) {}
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
    if (cached && !currentSession.user) {
      currentSession = { loaded: false, connected: false, user: cached };
      emitSessionChanged();
    }
  }

  if (inflightSessionPromise && !forceRefresh) {
    return inflightSessionPromise;
  }

  const origin = getForumOrigin();
  const requestPromise = (async () => {
    lastSessionCheckAt = Date.now();
    let res = await fetchJsonWithTimeout(
      `${origin}/api/auth/me`,
      {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
      },
      6000
    );

    // Retry once on transient network/timeout failure so subpages don't get stuck signed out
    if (!res.ok && res.status === 0) {
      await new Promise((resolve) => window.setTimeout(resolve, 750));
      res = await fetchJsonWithTimeout(
        `${origin}/api/auth/me`,
        {
          method: 'GET',
          credentials: 'include',
          cache: 'no-store',
        },
        7500
      );
    }

    const { ok, data } = res;
    if (ok && data && 'user' in data) {
      const user = data.user || null;
      currentSession = { loaded: true, connected: true, user };
      if (user) {
        writeCachedSession(user);
        applyUiPrefsToDocument({
          colorMode: user.uiColorMode ?? 0,
          borderColor: user.uiBorderColor ?? '#34e1ff',
          invertColors: Boolean(user.uiInvertColors),
          loreEnabled: Boolean(user.uiLoreEnabled),
        });
      } else {
        clearCachedSession();
      }
    } else {
      currentSession = { loaded: true, connected: false, user: currentSession.user || null };
    }

    emitSessionChanged();
    if (inflightSessionPromise === requestPromise) {
      inflightSessionPromise = null;
    }
    return { ...currentSession };
  })();

  inflightSessionPromise = requestPromise;
  return requestPromise;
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
  clearStoredUiPrefs();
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

export async function fetchPortalPresets() {
  if (!shouldConnectForum()) return { ok: false, presets: [], isAdmin: false, siteDefault: null };
  const origin = getForumOrigin();
  const { ok, data } = await fetchJsonWithTimeout(
    `${origin}/api/portal/presets`,
    { method: 'GET', credentials: 'include', cache: 'no-store' },
    5000
  );
  return ok && data?.ok
    ? {
        ok: true,
        presets: Array.isArray(data.presets) ? data.presets : [],
        isAdmin: Boolean(data.isAdmin),
        siteDefault: data.siteDefault || null,
      }
    : { ok: false, presets: [], isAdmin: false, siteDefault: null };
}

export async function fetchPortalSiteDefault() {
  const res = await fetchPortalPresets();
  return {
    ok: res.ok,
    siteDefault: res.siteDefault || null,
    isAdmin: Boolean(res.isAdmin),
  };
}

export async function savePortalSiteDefault(payload) {
  if (!shouldConnectForum()) return { ok: false, error: 'Not connected.' };
  const origin = getForumOrigin();
  const { ok, data } = await fetchJsonWithTimeout(
    `${origin}/api/portal/presets`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'site_default', payload }),
    },
    6000
  );
  return ok && data?.ok ? { ok: true, ...data } : { ok: false, error: data?.error || 'Unable to publish site default.' };
}

export async function clearPortalSiteDefault() {
  if (!shouldConnectForum()) return { ok: false, error: 'Not connected.' };
  const origin = getForumOrigin();
  const { ok, data } = await fetchJsonWithTimeout(
    `${origin}/api/portal/presets?kind=site_default`,
    { method: 'DELETE', credentials: 'include' },
    5000
  );
  return ok && data?.ok ? { ok: true, cleared: true } : { ok: false, error: data?.error || 'Unable to clear site default.' };
}

export async function savePortalPreset({ name, blurb = '', scope = 'user', payload }) {
  if (!shouldConnectForum()) return { ok: false, error: 'Not connected.' };
  const origin = getForumOrigin();
  const { ok, data } = await fetchJsonWithTimeout(
    `${origin}/api/portal/presets`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, blurb, scope, payload }),
    },
    6000
  );
  return ok && data?.ok ? { ok: true, ...data } : { ok: false, error: data?.error || 'Unable to save preset.' };
}

export async function deletePortalPreset(id) {
  if (!shouldConnectForum() || !id) return { ok: false, error: 'Not connected.' };
  const origin = getForumOrigin();
  const { ok, data } = await fetchJsonWithTimeout(
    `${origin}/api/portal/presets?id=${encodeURIComponent(id)}`,
    { method: 'DELETE', credentials: 'include' },
    5000
  );
  return ok && data?.ok ? { ok: true, id } : { ok: false, error: data?.error || 'Unable to delete preset.' };
}

export async function fetchNotifications() {
  if (!shouldConnectForum()) return { ok: false, unreadCount: 0, items: [] };
  const origin = getForumOrigin();
  const { ok, data } = await fetchJsonWithTimeout(
    `${origin}/api/notifications`,
    { method: 'GET', credentials: 'include', cache: 'no-store' },
    6000
  );
  if (!ok || !data) return { ok: false, unreadCount: 0, items: [] };
  const unreadCount = Number(data.unreadCount || 0);
  if (currentSession.user && Number(currentSession.user.unreadNotifications || 0) !== unreadCount) {
    currentSession = {
      ...currentSession,
      user: { ...currentSession.user, unreadNotifications: unreadCount },
    };
    writeCachedSession(currentSession.user);
    emitSessionChanged();
  }
  return { ok: true, unreadCount, items: Array.isArray(data.items) ? data.items : [] };
}

export async function markNotificationRead({ id, all = false } = {}) {
  if (!shouldConnectForum()) return { ok: false };
  const origin = getForumOrigin();
  const { ok, data } = await fetchJsonWithTimeout(
    `${origin}/api/notifications/read`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(all ? { all: true } : { id }),
    },
    5000
  );
  if (ok && data && currentSession.user) {
    const unreadCount = Number(data.unreadCount || 0);
    currentSession = {
      ...currentSession,
      user: { ...currentSession.user, unreadNotifications: unreadCount },
    };
    writeCachedSession(currentSession.user);
    emitSessionChanged();
  }
  return { ok, unreadCount: Number(data?.unreadCount || 0) };
}

export async function deleteNotification(id) {
  if (!shouldConnectForum() || !id) return { ok: false };
  const origin = getForumOrigin();
  const { ok, data } = await fetchJsonWithTimeout(
    `${origin}/api/notifications/${encodeURIComponent(id)}/delete`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    },
    5000
  );
  if (ok && data && currentSession.user) {
    const unreadCount = Number(data.unreadCount || 0);
    currentSession = {
      ...currentSession,
      user: { ...currentSession.user, unreadNotifications: unreadCount },
    };
    writeCachedSession(currentSession.user);
    emitSessionChanged();
  }
  return { ok, unreadCount: Number(data?.unreadCount || 0) };
}

export async function clearNotifications() {
  if (!shouldConnectForum()) return { ok: false };
  const origin = getForumOrigin();
  const { ok } = await fetchJsonWithTimeout(
    `${origin}/api/notifications/clear`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    },
    5000
  );
  if (ok && currentSession.user) {
    currentSession = {
      ...currentSession,
      user: { ...currentSession.user, unreadNotifications: 0 },
    };
    writeCachedSession(currentSession.user);
    emitSessionChanged();
  }
  return { ok, unreadCount: 0 };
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

export async function listCloudErrlDesigns() {
  if (!shouldConnectForum()) return { ok: false, designs: [] };
  const origin = getForumOrigin();
  const { ok, status, data } = await fetchJsonWithTimeout(
    `${origin}/api/account/errl-designs`,
    {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    },
    6000
  );
  if (!ok || status === 401 || !Array.isArray(data?.designs)) {
    return { ok: false, designs: [] };
  }
  return {
    ok: true,
    designs: data.designs.map((d) => ({
      ...d,
      url: sanitizeForumUrl(d.url, ''),
    })),
  };
}

export async function getCloudErrlDesign(id) {
  if (!shouldConnectForum() || !id) return { ok: false, design: null };
  const origin = getForumOrigin();
  const { ok, data } = await fetchJsonWithTimeout(
    `${origin}/api/account/errl-designs/${encodeURIComponent(id)}`,
    {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    },
    7000
  );
  if (!ok || !data?.design) return { ok: false, design: null };
  return {
    ok: true,
    design: {
      ...data.design,
      url: sanitizeForumUrl(data.design.url, ''),
    },
  };
}

export async function saveCloudErrlDesign({ id, name, svg, state = null, pieceCount = 5 }) {
  if (!shouldConnectForum()) return { ok: false, design: null };
  const origin = getForumOrigin();
  const { ok, data } = await fetchJsonWithTimeout(
    `${origin}/api/account/errl-designs`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, name, svg, state, pieceCount }),
    },
    9000
  );
  if (!ok || !data?.design) {
    return { ok: false, error: data?.error || 'Could not sync design to account.', design: null };
  }
  return {
    ok: true,
    design: {
      ...data.design,
      url: sanitizeForumUrl(data.design.url, ''),
    },
  };
}

export async function renameCloudErrlDesign(id, name) {
  if (!shouldConnectForum() || !id) return { ok: false };
  const origin = getForumOrigin();
  const { ok } = await fetchJsonWithTimeout(
    `${origin}/api/account/errl-designs/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    },
    6000
  );
  return { ok };
}

export async function deleteCloudErrlDesign(id) {
  if (!shouldConnectForum() || !id) return { ok: false };
  const origin = getForumOrigin();
  const { ok } = await fetchJsonWithTimeout(
    `${origin}/api/account/errl-designs/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      credentials: 'include',
    },
    6000
  );
  return { ok };
}

// Immediately apply cached UI color preferences on boot (zero flash before /api/auth/me resolves)
// Use previewUiPrefsToDocument so cold guest visits never auto-write defaults into localStorage.
previewUiPrefsToDocument(readStoredUiPrefs());

// Synchronously pre-hydrate cached user on boot so subpages render signed-in state immediately
if (typeof window !== 'undefined' && shouldConnectForum()) {
  const bootCachedUser = readCachedSession();
  if (bootCachedUser) {
    currentSession = { loaded: false, connected: false, user: bootCachedUser };
  }

  // Keep session in sync across tabs (e.g. signing in/out on another subpage)
  window.addEventListener('storage', (ev) => {
    if (ev.key !== SESSION_CACHE_KEY) return;
    const nextUser = readCachedSession();
    currentSession = { ...currentSession, user: nextUser };
    emitSessionChanged();
  });

  // Revalidate when returning from bfcache (e.g. Back button after signing in on Forum)
  window.addEventListener('pageshow', (ev) => {
    if (ev.persisted) {
      getSession({ forceRefresh: true });
    }
  });

  // Revalidate when tab regains focus if not connected or currently signed out
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    const stale = Date.now() - lastSessionCheckAt > 10_000;
    if (!currentSession.connected || (!currentSession.user && stale)) {
      getSession({ forceRefresh: true });
    }
  });
}

// Lightweight batched interaction & new-visitor tracker (shares errl_vid cookie with forum.errl.wtf)
export function initPortalInteractionTracker() {
  if (typeof window === 'undefined' || window.__errlPortalTrackerInit) return;
  if (!shouldConnectForum()) return;
  window.__errlPortalTrackerInit = true;

  const COOKIE_NAME = 'errl_vid';
  const STORAGE_KEY = 'errl_visitor_id';
  const queue = [];

  const readCookie = (name) => {
    const parts = document.cookie ? document.cookie.split('; ') : [];
    for (const part of parts) {
      const idx = part.indexOf('=');
      if (idx > 0 && part.slice(0, idx) === name) {
        return decodeURIComponent(part.slice(idx + 1));
      }
    }
    return null;
  };

  let visitorId = readCookie(COOKIE_NAME);
  if (!visitorId) {
    try {
      visitorId = window.localStorage.getItem(STORAGE_KEY);
    } catch (_) {
      visitorId = null;
    }
  }
  if (!visitorId) {
    visitorId =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }

  const host = window.location.hostname.toLowerCase();
  const domainAttr = host === 'errl.wtf' || host.endsWith('.errl.wtf') ? '; Domain=.errl.wtf' : '';
  const secureAttr = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${COOKIE_NAME}=${encodeURIComponent(visitorId)}; Path=/; Max-Age=31536000; SameSite=Lax${domainAttr}${secureAttr}`;
  try {
    window.localStorage.setItem(STORAGE_KEY, visitorId);
  } catch (_) {}

  const readLabel = (el) => {
    if (!el) return null;
    const aria = el.getAttribute('aria-label');
    if (aria && aria.trim()) return aria.trim().slice(0, 240);
    const title = el.getAttribute('title');
    if (title && title.trim()) return title.trim().slice(0, 240);
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    return text ? text.slice(0, 240) : null;
  };

  const flush = () => {
    if (!queue.length) return;
    const batch = queue.splice(0, queue.length);
    const endpoint = `${getForumOrigin()}/api/telemetry/click`;
    fetch(endpoint, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId, source: 'portal', events: batch }),
      keepalive: true,
    }).catch(() => {});
  };

  let flushTimer = null;
  const scheduleFlush = () => {
    if (flushTimer) window.clearTimeout(flushTimer);
    flushTimer = window.setTimeout(() => {
      flushTimer = null;
      flush();
    }, 2500);
  };

  queue.push({
    eventType: 'pageview',
    path: `${window.location.pathname}${window.location.search || ''}`,
    href: null,
    tagName: 'page',
    label: (document.title || window.location.pathname).slice(0, 240),
    createdAt: Date.now(),
  });
  scheduleFlush();

  // Track only navigation link clicks passively (no capture-phase interception, no polling interval)
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target;
      if (!target || !(target instanceof Element)) return;
      const link = target.closest('a[href]');
      if (!link) return;
      queue.push({
        eventType: 'click',
        path: `${window.location.pathname}${window.location.search || ''}`,
        href: link.href || link.getAttribute('href') || null,
        tagName: 'a',
        label: readLabel(link),
        createdAt: Date.now(),
      });
      scheduleFlush();
    },
    { passive: true }
  );

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush();
  });
  window.addEventListener('pagehide', flush);
}

initPortalInteractionTracker();

// Expose global bridge for non-module landing scripts (Errl Phone / SVG Colorer)
if (typeof window !== 'undefined') {
  window.errlSession = {
    getForumOrigin,
    shouldConnectForum,
    sanitizeForumUrl,
    getForumLoginUrl,
    readStoredUiPrefs,
    previewUiPrefsToDocument,
    applyUiPrefsToDocument,
    clearStoredUiPrefs,
    getCachedSessionSnapshot,
    getSession,
    loginWithPassword,
    logout,
    updateUiPrefs,
    fetchForumPulse,
    fetchPortalState,
    savePortalState,
    fetchNotifications,
    markNotificationRead,
    deleteNotification,
    clearNotifications,
    uploadForumAvatar,
    listCloudErrlDesigns,
    getCloudErrlDesign,
    saveCloudErrlDesign,
    renameCloudErrlDesign,
    deleteCloudErrlDesign,
    initPortalInteractionTracker,
  };
}
