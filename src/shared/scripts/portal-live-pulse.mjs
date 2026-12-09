/**
 * Connects errl.wtf with live forum.errl.wtf state:
 * - Shows logged-in Errl Forum identity pill in the header when session cookie is shared
 * - Hydrates a live "Latest on Forum" section inside the Browse mega-drawer from /api/public/pulse
 *
 * Runs only on production errl.wtf hosts (or when ?pulse=1 is explicitly set) so offline/local
 * smoke tests stay completely silent and self-contained.
 */

const FORUM_ORIGIN = 'https://forum.errl.wtf';

function shouldConnectForum() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  if (host === 'errl.wtf' || host === 'www.errl.wtf') return true;
  try {
    return new URLSearchParams(window.location.search).get('pulse') === '1';
  } catch (_) {
    return false;
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeSafeUrl(raw, fallback = '') {
  const value = String(raw || '').trim();
  if (!value) return fallback;
  // Allow same-origin relative paths (reject protocol-relative `//...`)
  if (value.startsWith('/') && !value.startsWith('//')) {
    return `${FORUM_ORIGIN}${value}`;
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch (_) {}
  return fallback;
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 4000) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

function renderHeaderUserPill(user) {
  const nav = document.querySelector('.errl-header .errl-nav');
  if (!nav || !user?.username) return;
  if (document.getElementById('errl-forum-user-pill')) return;

  const pill = document.createElement('a');
  pill.id = 'errl-forum-user-pill';
  pill.className = 'errl-bubble-btn errl-user-pill';
  pill.href = `${FORUM_ORIGIN}/profile/${encodeURIComponent(user.username)}`;
  pill.setAttribute('aria-label', `Signed in as ${user.username} on Errl Forum`);
  const avatarSrc = sanitizeSafeUrl(user.avatarUrl, '');
  pill.innerHTML = avatarSrc
    ? `<img class="errl-user-pill__avatar" src="${escapeHtml(avatarSrc)}" alt="" width="18" height="18" /><span class="errl-nav-label errl-nav-label--full">${escapeHtml(user.username)}</span>`
    : `<span class="errl-nav-label errl-nav-label--full">@${escapeHtml(user.username)}</span>`;
  nav.appendChild(pill);
}

function renderDrawerPulse(pulse) {
  const container = document.getElementById('errl-browse-groups');
  if (!container || !pulse?.ok) return;
  if (document.getElementById('errl-browse-live-pulse')) return;

  const latest = Array.isArray(pulse.latest) ? pulse.latest.slice(0, 4) : [];
  if (latest.length === 0) return;

  const section = document.createElement('section');
  section.id = 'errl-browse-live-pulse';
  section.className = 'errl-browse-group errl-browse-group--pulse';
  section.setAttribute('data-browse-group', '1');

  const membersLabel = pulse.stats?.members ? ` · ${pulse.stats.members} members` : '';
  const itemsHtml = latest
    .map((item) => {
      const safeHref = sanitizeSafeUrl(item.url, `${FORUM_ORIGIN}/`);
      const searchText = `${item.title} ${item.section} ${item.author} forum live`.toLowerCase();
      return `
        <li class="errl-browse-item" data-search="${escapeHtml(searchText)}">
          <a class="errl-browse-link" href="${escapeHtml(safeHref)}">
            <span class="errl-browse-link__row">
              <span class="errl-browse-link__title">${escapeHtml(item.title)}</span>
              <span class="errl-browse-link__ext" aria-hidden="true">↗</span>
            </span>
            <span class="errl-browse-link__desc">${escapeHtml(item.section)} · by ${escapeHtml(item.author)}</span>
          </a>
        </li>
      `;
    })
    .join('');

  section.innerHTML = `
    <h3 class="errl-browse-group__title">Live on Forum${escapeHtml(membersLabel)}</h3>
    <ul class="errl-browse-list">${itemsHtml}</ul>
  `;

  container.insertBefore(section, container.firstChild);
}

export function mountForumPulse() {
  if (!shouldConnectForum()) return;

  fetchJsonWithTimeout(`${FORUM_ORIGIN}/api/auth/me`, { credentials: 'include' }).then((payload) => {
    if (payload?.user) renderHeaderUserPill(payload.user);
  });

  fetchJsonWithTimeout(`${FORUM_ORIGIN}/api/public/pulse`).then((pulse) => {
    if (pulse?.ok) renderDrawerPulse(pulse);
  });
}
