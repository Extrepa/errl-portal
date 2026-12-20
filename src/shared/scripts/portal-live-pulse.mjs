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
import { getMoodTheme, getRoleMeta, getUsernameColorHex } from './errl-mood-themes.mjs';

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

let activeUserCard = null;

function closeUserCard() {
  if (activeUserCard) {
    activeUserCard.remove();
    activeUserCard = null;
  }
}

export function showErrlUserCard(profile, anchorEl) {
  if (typeof document === 'undefined' || !profile?.username) return;
  closeUserCard();

  const forumOrigin = getForumOrigin();
  const username = String(profile.username);
  const color = getUsernameColorHex(
    username,
    typeof profile.colorIndex === 'number' ? profile.colorIndex : null,
  );
  const roleMeta = getRoleMeta(profile.role);
  const showRole = profile.showRole !== false;
  const moodTheme = getMoodTheme(profile.moodText || '');
  const avatarSrc = sanitizeForumUrl(profile.avatarUrl, '');
  const initial = username.charAt(0).toUpperCase() || 'E';
  const profileHref = `${forumOrigin}/profile/${encodeURIComponent(username)}`;

  const card = document.createElement('div');
  card.className = 'errl-user-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', `${username} forum profile`);
  card.style.setProperty('--user-card-color', color);
  card.style.setProperty('--user-card-role', roleMeta.color);
  card.style.setProperty('--user-card-mood', moodTheme.accent);

  const avatarHtml = avatarSrc
    ? `<img class="errl-user-card__avatar" src="${escapeHtml(avatarSrc)}" alt="" width="40" height="40" />`
    : `<span class="errl-user-card__avatar errl-user-card__avatar--fallback" aria-hidden="true">${escapeHtml(initial)}</span>`;
  const moodHtml =
    profile.moodText || profile.moodEmoji
      ? `<span class="errl-user-card__mood">${escapeHtml(profile.moodEmoji || '✨')} ${escapeHtml(profile.moodText || '')}</span>`
      : '';
  const roleHtml = showRole
    ? `<span class="errl-user-card__role">${escapeHtml(roleMeta.label)}</span>`
    : '';

  card.innerHTML = `
    <div class="errl-user-card__top">
      ${avatarHtml}
      <div class="errl-user-card__meta">
        <div class="errl-user-card__name-row">
          <span class="errl-user-card__handle">@${escapeHtml(username)}</span>
          ${roleHtml}
        </div>
        ${moodHtml}
      </div>
      <button type="button" class="errl-user-card__close" aria-label="Close profile preview">✕</button>
    </div>
    <div class="errl-user-card__actions">
      <a class="errl-user-card__btn" href="${escapeHtml(profileHref)}">View Forum Profile ↗</a>
    </div>
  `;

  // Mount inside open <dialog> if clicked from Browse drawer so it sits in the top layer
  const openDialog = anchorEl?.closest?.('dialog[open]') || null;
  (openDialog || document.body).appendChild(card);
  activeUserCard = card;

  // Position near anchorEl, clamped inside viewport
  if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function') {
    const r = anchorEl.getBoundingClientRect();
    const cardW = 248;
    const cardH = 112;
    const vw = window.innerWidth || 1024;
    const vh = window.innerHeight || 768;
    const left = Math.max(10, Math.min(r.left, vw - cardW - 10));
    const top = r.bottom + 8 + cardH > vh ? Math.max(10, r.top - cardH - 8) : r.bottom + 8;
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
  }

  card.querySelector('.errl-user-card__close')?.addEventListener('click', closeUserCard);
  window.setTimeout(() => {
    const onDocClick = (ev) => {
      if (activeUserCard && !activeUserCard.contains(ev.target) && ev.target !== anchorEl) {
        closeUserCard();
        document.removeEventListener('click', onDocClick, true);
      }
    };
    document.addEventListener('click', onDocClick, true);
  }, 0);
}

try {
  if (typeof window !== 'undefined') {
    window.errlShowUserCard = showErrlUserCard;
  }
} catch (_) {}

function renderDrawerPulse(pulse) {
  const slot = document.getElementById('errl-browse-forum-pulse');
  const container = slot || document.getElementById('errl-browse-groups');
  if (!container || !pulse?.ok) return;

  const forumOrigin = getForumOrigin();

  // Latest forum activity section (compact collapsible fold directly beneath Community grid)
  const latest = Array.isArray(pulse.latest) ? pulse.latest.slice(0, 5) : [];
  if (latest.length > 0 && !document.getElementById('errl-browse-live-pulse')) {
    const section = document.createElement('details');
    section.id = 'errl-browse-live-pulse';
    section.className = 'errl-browse-fold errl-browse-pulse';

    const membersBadge = pulse.stats?.members ? `${latest.length} · ${pulse.stats.members}m` : String(latest.length);
    const itemsHtml = latest
      .map((item, idx) => {
        const safeHref = sanitizeForumUrl(item.url, `${forumOrigin}/`);
        const colorIndex = typeof item.authorColorIndex === 'number' ? item.authorColorIndex : null;
        const authorColor = getUsernameColorHex(item.author, colorIndex);
        const searchText = `${item.title} ${item.section} ${item.author} forum live`.toLowerCase();
        return `
          <li class="errl-browse-item" data-search="${escapeHtml(searchText)}">
            <div class="errl-browse-link errl-browse-link--pulse">
              <a class="errl-browse-link__main" href="${escapeHtml(safeHref)}">
                <span class="errl-browse-link__row">
                  <span class="errl-browse-link__title">${escapeHtml(item.title)}</span>
                  <span class="errl-browse-link__ext" aria-hidden="true">↗</span>
                </span>
              </a>
              <span class="errl-browse-link__desc">
                ${escapeHtml(item.section)} · by
                <button
                  type="button"
                  class="errl-browse-author-btn"
                  data-pulse-author-idx="${idx}"
                  style="--author-color:${escapeHtml(authorColor)};"
                  title="Preview @${escapeHtml(item.author)}'s forum profile"
                >@${escapeHtml(item.author)}</button>
              </span>
            </div>
          </li>
        `;
      })
      .join('');

    section.innerHTML = `
      <summary class="errl-browse-fold__summary">
        <span class="errl-browse-fold__label">Recent Forum Posts</span>
        <span class="errl-browse-fold__count">${escapeHtml(membersBadge)}</span>
      </summary>
      <ul class="errl-browse-list errl-browse-list--pulse errl-browse-fold__list">${itemsHtml}</ul>
    `;
    section.querySelectorAll('[data-pulse-author-idx]').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const item = latest[Number(btn.getAttribute('data-pulse-author-idx'))];
        if (!item) return;
        showErrlUserCard(
          {
            username: item.author,
            colorIndex: typeof item.authorColorIndex === 'number' ? item.authorColorIndex : null,
            role: item.authorRole || 'user',
            avatarUrl: item.authorAvatarUrl || null,
            moodText: item.authorMoodText || null,
            moodEmoji: item.authorMoodEmoji || null,
            showRole: item.authorShowRole !== false,
          },
          btn,
        );
      });
    });
    container.appendChild(section);
  }

  // Upcoming events section (compact collapsible fold)
  const events = Array.isArray(pulse.upcomingEvents) ? pulse.upcomingEvents.slice(0, 3) : [];
  if (events.length > 0 && !document.getElementById('errl-browse-upcoming-events')) {
    const evSection = document.createElement('details');
    evSection.id = 'errl-browse-upcoming-events';
    evSection.className = 'errl-browse-fold errl-browse-pulse';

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
      <summary class="errl-browse-fold__summary">
        <span class="errl-browse-fold__label">Upcoming Events</span>
        <span class="errl-browse-fold__count">${events.length}</span>
      </summary>
      <ul class="errl-browse-list errl-browse-list--pulse errl-browse-fold__list">${evItems}</ul>
    `;
    container.appendChild(evSection);
  }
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
