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

function formatCompactTimeAgo(timestamp) {
  const ts = Number(timestamp || 0);
  if (!ts) return '';
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(mins / 60);
  const days = Math.floor(hrs / 24);
  if (days > 0) return `${days}d ago`;
  if (hrs > 0) return `${hrs}h ago`;
  if (mins > 0) return `${mins}m ago`;
  return 'just now';
}

function toUserCardProfile(item) {
  if (!item?.author) return null;
  return {
    username: item.author,
    colorIndex: typeof item.authorColorIndex === 'number' ? item.authorColorIndex : null,
    role: item.authorRole || 'user',
    avatarUrl: item.authorAvatarUrl || null,
    moodText: item.authorMoodText || null,
    moodEmoji: item.authorMoodEmoji || null,
    showRole: item.authorShowRole !== false,
  };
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
          <span class="errl-user-card__handle">${escapeHtml(username)}</span>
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
    section.className = 'errl-browse-fold errl-browse-fold--pulse errl-browse-pulse';

    const membersBadge = latest.length === 1 ? '1 post' : `${latest.length} posts`;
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
                  title="Preview ${escapeHtml(item.author)}'s forum profile"
                >${escapeHtml(item.author)}</button>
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
        const profile = toUserCardProfile(item);
        if (!profile) return;
        showErrlUserCard(profile, btn);
      });
    });
    container.appendChild(section);
  }

  // Forum Activity collapsible (compact mirror of forum homepage vitals, stats & recent replies)
  const activity = pulse.activity || {};
  const stats = pulse.stats || {};
  const activeUsers = Array.isArray(activity.activeUsers) ? activity.activeUsers : [];
  const newestMember = activity.newestMember && activity.newestMember.author ? activity.newestMember : null;
  const recentReplies = Array.isArray(activity.recentReplies) ? activity.recentReplies.slice(0, 3) : [];
  const hasActivityData =
    activeUsers.length > 0 ||
    Boolean(newestMember) ||
    recentReplies.length > 0 ||
    Number(stats.members || 0) > 0 ||
    Number(stats.totalPosts || 0) > 0;

  if (hasActivityData && !document.getElementById('errl-browse-forum-activity')) {
    const actSection = document.createElement('details');
    actSection.id = 'errl-browse-forum-activity';
    actSection.className = 'errl-browse-fold errl-browse-fold--pulse errl-browse-pulse errl-browse-activity';

    const recentPosts24h = Number(stats.recentPosts24h || 0);
    const recentReplies24h = Number(stats.recentReplies24h || 0);
    const recentTotal24h = recentPosts24h + recentReplies24h;
    const active24h = Number(stats.activeUsers24h || 0);
    const totalMembers = Number(stats.members || 0);
    const totalPosts = Number(stats.totalPosts || 0);

    const activityBadge =
      recentTotal24h > 0
        ? `${recentTotal24h} · 24h`
        : active24h > 0
          ? `${active24h} active`
          : totalPosts > 0
            ? `${totalPosts}p`
            : totalMembers > 0
              ? `${totalMembers}m`
              : 'live';

    const activityProfiles = [];
    const registerAuthorBtn = (profileObj, extraClass = '') => {
      if (!profileObj?.author) return '';
      const idx = activityProfiles.length;
      activityProfiles.push(profileObj);
      const color = getUsernameColorHex(
        profileObj.author,
        typeof profileObj.authorColorIndex === 'number' ? profileObj.authorColorIndex : null,
      );
      return `<button type="button" class="errl-browse-author-btn${extraClass ? ` ${extraClass}` : ''}" data-activity-author-idx="${idx}" style="--author-color:${escapeHtml(color)};" title="Preview ${escapeHtml(profileObj.author)}'s forum profile">${escapeHtml(profileObj.author)}</button>`;
    };

    const statCells = [];
    if (totalMembers > 0) {
      statCells.push(
        `<div class="errl-browse-activity__stat"><span class="errl-browse-activity__stat-val">${totalMembers}</span><span class="errl-browse-activity__stat-lbl">Members</span></div>`,
      );
    }
    if (totalPosts > 0) {
      statCells.push(
        `<div class="errl-browse-activity__stat"><span class="errl-browse-activity__stat-val">${totalPosts}</span><span class="errl-browse-activity__stat-lbl">Posts</span></div>`,
      );
    }
    if (typeof stats.recentPosts24h === 'number' || typeof stats.recentReplies24h === 'number') {
      const val24h =
        recentTotal24h > 0 ? `${recentPosts24h}p · ${recentReplies24h}r` : active24h > 0 ? `${active24h} on` : '0';
      statCells.push(
        `<div class="errl-browse-activity__stat"><span class="errl-browse-activity__stat-val">${escapeHtml(val24h)}</span><span class="errl-browse-activity__stat-lbl">Last 24h</span></div>`,
      );
    }

    const vitalRows = [];

    if (activeUsers[0]?.author) {
      const topActive = activeUsers[0];
      const ago = formatCompactTimeAgo(topActive.lastSeen);
      const searchText = `forum activity active online ${topActive.author}`.toLowerCase();
      vitalRows.push(`
        <li class="errl-browse-item errl-browse-activity__vital errl-browse-activity__vital--live" data-search="${escapeHtml(searchText)}">
          <span class="errl-browse-activity__dot" aria-hidden="true"></span>
          <span class="errl-browse-activity__vital-text">
            ${registerAuthorBtn(topActive)}
            <span class="errl-browse-activity__muted">active ${escapeHtml(ago || 'recently')}</span>
          </span>
        </li>
      `);
    }

    const moodUser = activeUsers.find((u) => u.authorMoodText || u.authorMoodEmoji);
    if (moodUser) {
      const moodStr = `${moodUser.authorMoodEmoji ? `${moodUser.authorMoodEmoji} ` : ''}${moodUser.authorMoodText || ''}`.trim();
      const searchText = `forum activity mood ${moodUser.author} ${moodStr}`.toLowerCase();
      vitalRows.push(`
        <li class="errl-browse-item errl-browse-activity__vital" data-search="${escapeHtml(searchText)}">
          <span class="errl-browse-activity__vital-text">
            ${registerAuthorBtn(moodUser)}<span class="errl-browse-activity__muted">:</span>
            <span class="errl-browse-activity__mood">${escapeHtml(moodStr)}</span>
          </span>
        </li>
      `);
    }

    if (newestMember) {
      const searchText = `forum activity newest member ${newestMember.author}`.toLowerCase();
      vitalRows.push(`
        <li class="errl-browse-item errl-browse-activity__vital" data-search="${escapeHtml(searchText)}">
          <span class="errl-browse-activity__vital-text">
            <span class="errl-browse-activity__muted">Newest member:</span>
            ${registerAuthorBtn(newestMember)}
          </span>
        </li>
      `);
    }

    const replyRows = recentReplies.map((rep) => {
      const safeHref = sanitizeForumUrl(rep.url, `${forumOrigin}/feed`);
      const verb = rep.kind === 'reply' ? 'replied on' : 'commented on';
      const ago = formatCompactTimeAgo(rep.createdAt);
      const searchText = `forum activity reply comment ${rep.author} ${rep.postTitle} ${rep.section}`.toLowerCase();
      return `
        <li class="errl-browse-item" data-search="${escapeHtml(searchText)}">
          <div class="errl-browse-link errl-browse-link--pulse errl-browse-activity__reply">
            <span class="errl-browse-activity__reply-head">
              ${registerAuthorBtn(rep)}
              <span class="errl-browse-activity__muted">${escapeHtml(verb)}</span>
              ${ago ? `<span class="errl-browse-activity__time">${escapeHtml(ago)}</span>` : ''}
            </span>
            <a class="errl-browse-link__main" href="${escapeHtml(safeHref)}">
              <span class="errl-browse-link__row">
                <span class="errl-browse-link__title">${escapeHtml(rep.postTitle)}</span>
                <span class="errl-browse-link__ext" aria-hidden="true">↗</span>
              </span>
            </a>
          </div>
        </li>
      `;
    });

    const statsSearchText = `forum activity stats members posts 24h ${totalMembers} ${totalPosts}`.toLowerCase();
    const statsStripHtml = statCells.length
      ? `<ul class="errl-browse-activity__meta-list"><li class="errl-browse-item errl-browse-activity__stats-row" data-search="${escapeHtml(statsSearchText)}">${statCells.join('')}</li></ul>`
      : '';

    const vitalsListHtml = vitalRows.length
      ? `<ul class="errl-browse-activity__vitals">${vitalRows.join('')}</ul>`
      : '';

    const repliesListHtml = replyRows.length
      ? `<ul class="errl-browse-list errl-browse-list--pulse errl-browse-activity__replies">${replyRows.join('')}</ul>`
      : '';

    actSection.innerHTML = `
      <summary class="errl-browse-fold__summary">
        <span class="errl-browse-fold__label">Forum Activity</span>
        <span class="errl-browse-fold__count">${escapeHtml(activityBadge)}</span>
      </summary>
      <div class="errl-browse-fold__list errl-browse-activity__body">
        ${statsStripHtml}
        ${vitalsListHtml}
        ${repliesListHtml}
      </div>
    `;

    actSection.querySelectorAll('[data-activity-author-idx]').forEach((btn) => {
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const item = activityProfiles[Number(btn.getAttribute('data-activity-author-idx'))];
        const profile = toUserCardProfile(item);
        if (!profile) return;
        showErrlUserCard(profile, btn);
      });
    });

    container.appendChild(actSection);
  }

  // Upcoming events section (compact collapsible fold)
  const events = Array.isArray(pulse.upcomingEvents) ? pulse.upcomingEvents.slice(0, 3) : [];
  if (events.length > 0 && !document.getElementById('errl-browse-upcoming-events')) {
    const evSection = document.createElement('details');
    evSection.id = 'errl-browse-upcoming-events';
    evSection.className = 'errl-browse-fold errl-browse-fold--events errl-browse-pulse';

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
