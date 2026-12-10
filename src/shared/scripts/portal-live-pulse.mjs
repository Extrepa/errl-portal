/**
 * Connects errl.wtf with live forum.errl.wtf state via errl-session.mjs:
 * - Shows logged-in Errl Forum identity pill (with username color & unread badge) in the header
 * - Adds a subtle session dot on the Browse trigger for mobile visibility
 * - Hydrates live "Live on Forum" and "Upcoming Events" sections inside the Browse mega-drawer
 */

import {
  fetchForumPulse,
  getForumOrigin,
  getSession,
  sanitizeForumUrl,
  shouldConnectForum,
} from './errl-session.mjs';
import { getUsernameColorHex } from './errl-mood-themes.mjs';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function syncHeaderUserPill(user) {
  const nav = document.querySelector('.errl-header .errl-nav');
  const existing = document.getElementById('errl-forum-user-pill');
  const browseBtn = document.getElementById('errl-browse-open');

  if (!user || !user.username) {
    if (existing) existing.remove();
    browseBtn?.querySelector('.errl-browse-trigger__dot')?.remove();
    return;
  }

  if (browseBtn && !browseBtn.querySelector('.errl-browse-trigger__dot')) {
    const dot = document.createElement('span');
    dot.className = 'errl-browse-trigger__dot';
    dot.setAttribute('aria-hidden', 'true');
    browseBtn.appendChild(dot);
  }

  if (!nav) return;

  const pill = existing || document.createElement('button');
  pill.type = 'button';
  pill.id = 'errl-forum-user-pill';
  pill.className = 'errl-bubble-btn errl-user-pill';
  pill.setAttribute('aria-label', `Signed in as ${user.username} on Errl — open account menu`);

  const avatarSrc = sanitizeForumUrl(user.avatarUrl, '');
  const handleColor = getUsernameColorHex(
    user.username,
    user.usernameColorIndex ?? user.preferredUsernameColorIndex ?? null,
  );
  const unread = Number(user.unreadNotifications || 0);
  const badgeHtml =
    unread > 0
      ? `<span class="errl-user-pill__badge" aria-label="${unread} unread">${unread > 99 ? '99+' : unread}</span>`
      : '';

  pill.innerHTML =
    (avatarSrc
      ? `<img class="errl-user-pill__avatar" src="${escapeHtml(avatarSrc)}" alt="" width="18" height="18" />`
      : '') +
    `<span class="errl-nav-label errl-nav-label--full" style="color:${escapeHtml(handleColor)}">@${escapeHtml(user.username)}</span>` +
    badgeHtml;

  if (!existing) {
    pill.addEventListener('click', () => {
      if (typeof window.errlOpenBrowseDrawer === 'function') {
        window.errlOpenBrowseDrawer();
      } else {
        window.location.href = `${getForumOrigin()}/profile/${encodeURIComponent(user.username)}`;
      }
    });
    nav.appendChild(pill);
  }
}

function renderDrawerPulse(pulse) {
  const container = document.getElementById('errl-browse-groups');
  if (!container || !pulse?.ok) return;

  const forumOrigin = getForumOrigin();

  // Upcoming events section (if present)
  const events = Array.isArray(pulse.upcomingEvents) ? pulse.upcomingEvents.slice(0, 3) : [];
  if (events.length > 0 && !document.getElementById('errl-browse-upcoming-events')) {
    const evSection = document.createElement('section');
    evSection.id = 'errl-browse-upcoming-events';
    evSection.className = 'errl-browse-group errl-browse-group--events';
    evSection.setAttribute('data-browse-group', '1');

    const evItems = events
      .map((ev) => {
        const safeHref = sanitizeForumUrl(ev.url, `${forumOrigin}/events`);
        const dateLabel = ev.startsAt
          ? new Date(Number(ev.startsAt)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
          : 'Upcoming';
        const rsvpLabel = ev.attendeeCount ? ` · ${ev.attendeeCount} going` : '';
        const searchText = `${ev.title} event rsvp forum`.toLowerCase();
        return `
          <li class="errl-browse-item" data-search="${escapeHtml(searchText)}">
            <a class="errl-browse-link" href="${escapeHtml(safeHref)}">
              <span class="errl-browse-link__row">
                <span class="errl-browse-link__title">${escapeHtml(ev.title)}</span>
                <span class="errl-browse-link__ext" aria-hidden="true">↗</span>
              </span>
              <span class="errl-browse-link__desc">${escapeHtml(dateLabel)}${escapeHtml(rsvpLabel)}</span>
            </a>
          </li>
        `;
      })
      .join('');

    evSection.innerHTML = `
      <h3 class="errl-browse-group__title">Upcoming Events</h3>
      <ul class="errl-browse-list">${evItems}</ul>
    `;
    container.insertBefore(evSection, container.firstChild);
  }

  // Latest forum activity section
  const latest = Array.isArray(pulse.latest) ? pulse.latest.slice(0, 4) : [];
  if (latest.length === 0 || document.getElementById('errl-browse-live-pulse')) return;

  const section = document.createElement('section');
  section.id = 'errl-browse-live-pulse';
  section.className = 'errl-browse-group errl-browse-group--pulse';
  section.setAttribute('data-browse-group', '1');

  const membersLabel = pulse.stats?.members ? ` · ${pulse.stats.members} members` : '';
  const itemsHtml = latest
    .map((item) => {
      const safeHref = sanitizeForumUrl(item.url, `${forumOrigin}/`);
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

  window.addEventListener('errl:session-changed', (ev) => {
    syncHeaderUserPill(ev.detail?.user || null);
  });

  getSession().then((snap) => {
    syncHeaderUserPill(snap?.user || null);
  });

  fetchForumPulse().then((pulse) => {
    if (pulse?.ok) renderDrawerPulse(pulse);
  });
}
