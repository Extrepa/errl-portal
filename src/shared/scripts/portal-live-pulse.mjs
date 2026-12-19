/**
 * Connects errl.wtf with live forum.errl.wtf state via errl-session.mjs:
 * - Shows the logged-in identity (avatar + @handle + unread badge) inside the single combined
 *   Browse trigger in the header (no separate user pill — one button opens Browse + Account)
 * - Hydrates live "Live on Forum" and "Upcoming Events" sections inside the Browse mega-drawer
 */

import {
  fetchForumPulse,
  getForumOrigin,
  getSession,
  sanitizeForumUrl,
  shouldConnectForum,
} from './errl-session.mjs';
import { renderBrowseTrigger } from './portal-browse-drawer.mjs';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function syncHeaderUserPill(user) {
  // Legacy separate pill (older builds) — remove so Browse + account stay one button.
  document.getElementById('errl-forum-user-pill')?.remove();
  renderBrowseTrigger(user && user.username ? user : null);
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
    const emptyEl = document.getElementById('errl-browse-empty');
    if (emptyEl) container.insertBefore(evSection, emptyEl);
    else container.appendChild(evSection);
  }

  // Latest forum activity section (compact 3 items below primary nav)
  const latest = Array.isArray(pulse.latest) ? pulse.latest.slice(0, 3) : [];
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

  const emptyEl = document.getElementById('errl-browse-empty');
  if (emptyEl) container.insertBefore(section, emptyEl);
  else container.appendChild(section);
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
