/**
 * Errl Phone Profile Strip, Cloud Sync & Forum Avatar Bridge (landing page `/`).
 * Non-blocking, offline-safe, zero impact on WebGL dormancy.
 */

import {
  clearNotifications,
  deleteNotification,
  fetchNotifications,
  fetchPortalState,
  getCachedSessionSnapshot,
  getForumGoogleAuthUrl,
  getForumLoginUrl,
  getForumOrigin,
  getSession,
  loginWithPassword,
  logout,
  markNotificationRead,
  readStoredUiPrefs,
  sanitizeForumUrl,
  savePortalState,
  updateUiPrefs,
  uploadForumAvatar,
} from '../../../shared/scripts/errl-session.mjs';
import { getMoodTheme, getRoleMeta, getUsernameColorHex } from '../../../shared/scripts/errl-mood-themes.mjs';
import {
  extractFaceFromFullSvg,
  getFullHomeErrlSvg,
  mergeFaceIntoFullSvg,
  saveHomeErrlSvg,
} from '../../../shared/scripts/errl-design-sync.mjs';
import { PORTAL_CHANGELOG } from '../../../shared/content/portal-changelog.mjs';

const SETTINGS_KEY = 'errl_portal_settings_v1';
const RB_SCORES_KEY = 'errl_rb_score_state_v3';

let trayOpen = false;
let activeSubDrawer = null; // null | 'alerts' | 'sync' | 'updates' | 'docs'
let syncMessage = '';
let phoneNotifState = { loading: false, loaded: false, items: [], unreadCount: 0 };

function formatNotifTimeAgo(timestamp) {
  const diff = Math.max(0, Date.now() - Number(timestamp || 0));
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(mins / 60);
  const days = Math.floor(hrs / 24);
  if (days > 0) return `${days}d`;
  if (hrs > 0) return `${hrs}h`;
  if (mins > 0) return `${mins}m`;
  return 'now';
}

function formatPhoneNotif(n, forumOrigin) {
  const actor = n.actor_username || 'Someone';
  const cat = n.target_post_category || 'post';
  const postPath = (c) => {
    if (c === 'art' || c === 'nostalgia') return '/art-nostalgia';
    if (c === 'bugs' || c === 'rant') return '/bugs-rant';
    if (c === 'lore' || c === 'memories') return '/lore-memories';
    return `/${c}`;
  };
  let path = '';
  let label = 'Forum alert';
  if (n.type === 'welcome' && n.target_type === 'account') { path = '/account'; label = 'Account setup'; }
  else if (n.type === 'broadcast' && n.target_type === 'system') label = String(n.target_id || 'Forum update');
  else if (n.type === 'admin_signup') { path = `/profile/${n.target_id}`; label = `New user: ${actor}`; }
  else if (n.type === 'new_visitor') { path = '/admin?tab=system%20log'; label = n.actor_username ? `${actor} exploring` : 'New visitor'; }
  else if (n.type === 'admin_post' || n.type === 'new_content') { path = `${postPath(cat)}/${n.target_id}`; label = `${actor} posted in ${cat}`; }
  else if (n.type === 'new_forum_thread') { path = `/lobby/${n.target_id}`; label = `${actor} started a thread`; }
  else if (n.type === 'reply') { path = n.target_type === 'project' ? `/projects/${n.target_id}` : `/lobby/${n.target_id}`; label = `${actor} replied`; }
  else if (n.type === 'comment') { path = `/${n.target_type === 'music_post' ? 'music' : n.target_type === 'dev_log' ? 'devlog' : n.target_type === 'timeline_update' ? 'announcements' : n.target_type === 'project' ? 'projects' : n.target_type === 'event' ? 'events' : n.target_type}/${n.target_id}`; label = `${actor} commented`; }
  else if (n.type === 'rsvp') { path = `/events/${n.target_id}`; label = `${actor} RSVP'd`; }
  else if (n.type === 'event_invite') { path = `/events/${n.target_id}`; label = `${actor} invited you`; }
  else if (n.type === 'like') { path = n.target_type === 'post' ? `${postPath(cat)}/${n.target_id}` : '/feed'; label = `${actor} liked your post`; }
  else if (n.type === 'mention') { path = n.target_type === 'post' ? `${postPath(cat)}/${n.target_id}` : '/feed'; label = `${actor} mentioned you`; }
  else if (n.type === 'private_message') { path = `/messages?conversation=${encodeURIComponent(n.target_id)}`; label = `${actor} sent a message`; }
  return { label, href: path ? `${forumOrigin}${path}` : '', timeAgo: formatNotifTimeAgo(n.created_at) };
}

function buildDocsHtml() {
  return `
    <div class="phone-profile__subdrawer phone-profile__info-box" id="phoneProfileInfo" role="region" aria-label="Errl Phone quick docs">
      <div class="phone-profile__subdrawer-head">
        <strong>Errl Phone Quick Docs</strong>
      </div>
      <ul class="phone-profile__docs-list">
        <li><strong>Home Scene vs Site Style:</strong> Errl Phone tunes this Home scene (Paint, Nav Lab, Bubble Lab). Site-wide colors &amp; card borders live in <strong>Themes &amp; UI</strong> and <strong>Browse → Style</strong>.</li>
        <li><strong>Draft vs Save:</strong> Tweaks preview live. Hit <strong>Save</strong> in the bottom bar to keep them; leaving without saving reverts to defaults.</li>
        <li><strong>Sync Tab:</strong> Back up presets &amp; scores to your account, or swap faces with your Forum avatar.</li>
        <li><strong>Move &amp; Resize:</strong> Drag the top rainbow bar to float (double-click to dock). Drag the top-left <strong>↖↘</strong> corner to stretch.</li>
      </ul>
    </div>
  `;
}

function buildUpdatesHtml(forumOrigin) {
  const rows = PORTAL_CHANGELOG.slice(0, 5)
    .map((u) => {
      const scope = String(u.scope || 'Portal');
      const badge = Number.isFinite(Number(u.updateNumber))
        ? `<span class="phone-profile__update-num">#${escapeHtml(String(u.updateNumber))}</span>`
        : '';
      const heading = u.headline || u.title;
      const bullets = Array.isArray(u.highlights) && u.highlights.length
        ? `<ul class="phone-profile__update-bullets">${u.highlights.slice(0, 3).map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>`
        : '';
      return `<li class="phone-profile__update-item">
        <span class="phone-profile__update-meta">${badge}<span class="phone-profile__update-date">${escapeHtml(u.date)}</span><span class="phone-profile__scope phone-profile__scope--${escapeHtml(scope.toLowerCase())}">${escapeHtml(scope)}</span></span>
        <span class="phone-profile__update-title">${escapeHtml(heading)}</span>
        ${bullets}
      </li>`;
    })
    .join('');
  return `
    <div class="phone-profile__subdrawer" id="phoneProfileUpdates" role="region" aria-label="Latest portal and forum updates">
      <div class="phone-profile__subdrawer-head">
        <strong>What's New</strong>
        <div class="phone-profile__subdrawer-links">
          <button type="button" class="phone-profile__link phone-profile__link-btn" id="phoneOpenFullChangelogBtn">Full log</button>
          <a class="phone-profile__link" href="${escapeHtml(forumOrigin)}/devlog">Devlog ↗</a>
        </div>
      </div>
      <ul class="phone-profile__update-list">${rows}</ul>
    </div>
  `;
}

const CLOUD_UP_SVG =
  '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">' +
  '<path d="M4.2 12.2h7.8a2.6 2.6 0 0 0 .4-5.16A3.8 3.8 0 0 0 5.1 5.8a3.1 3.1 0 0 0-.9 6.4Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" fill="none"/>' +
  '<path d="M8 10.6V6.8M6.3 8.4L8 6.7l1.7 1.7" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';

const CLOUD_DOWN_SVG =
  '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">' +
  '<path d="M4.2 12.2h7.8a2.6 2.6 0 0 0 .4-5.16A3.8 3.8 0 0 0 5.1 5.8a3.1 3.1 0 0 0-.9 6.4Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" fill="none"/>' +
  '<path d="M8 6.7v3.8M6.3 8.9L8 10.6l1.7-1.7" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';

const ERRL_GUEST_ICON_SVG =
  '<svg class="phone-profile__errl-svg" viewBox="0 0 64 64" width="16" height="16" aria-hidden="true" focusable="false">' +
  '<circle cx="32" cy="32" r="28" fill="#040812" stroke="currentColor" stroke-width="3.2"/>' +
  '<ellipse cx="22.5" cy="27.5" rx="4.4" ry="7.2" fill="currentColor"/>' +
  '<ellipse cx="41.5" cy="27" rx="4.6" ry="7.4" fill="currentColor"/>' +
  '<ellipse cx="31.5" cy="43.5" rx="6.8" ry="3.2" fill="currentColor"/>' +
  '</svg>';

const GOOGLE_G_SVG =
  '<svg class="phone-profile__google-icon" viewBox="0 0 18 18" width="12" height="12" aria-hidden="true" focusable="false">' +
  '<path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"/>' +
  '<path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.83.86-3.04.86-2.34 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18z"/>' +
  '<path fill="#FBBC05" d="M3.96 10.71a5.41 5.41 0 0 1 0-3.42V4.96H.96a9 9 0 0 0 0 8.08l3-2.33z"/>' +
  '<path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58z"/>' +
  '</svg>';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeReadJsonStorage(key) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function renderPhoneProfileStrip(container, sessionSnapshot) {
  if (!container) return;
  const user = sessionSnapshot?.user || null;
  const forumOrigin = getForumOrigin();
  if (user && user.username) {
    const handleColor = getUsernameColorHex(
      user.username,
      user.usernameColorIndex ?? user.preferredUsernameColorIndex ?? null,
    );
    const roleMeta = getRoleMeta(user.role);
    const isAdmin = String(user.role || '').toLowerCase() === 'admin';
    const moodTheme = getMoodTheme(user.profileMoodText || '');
    const avatarSrc = sanitizeForumUrl(user.avatarUrl, '');
    const initial = String(user.username).charAt(0).toUpperCase() || 'E';
    const unread = phoneNotifState.loaded
      ? phoneNotifState.unreadCount
      : Number(user.unreadNotifications || 0);
    const profileHref = `${forumOrigin}/profile/${encodeURIComponent(user.username)}`;
    const messagesHref = `${forumOrigin}/messages`;
    const accountHref = `${forumOrigin}/account?tab=account`;
    const siteDefState = window.__errlSiteDefaultState || null;
    const defaultLabel = siteDefState && siteDefState.active
      ? `Custom${siteDefState.updatedAt ? ' · ' + new Date(siteDefState.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''}`
      : 'Shipped Default';
    const moodChip = user.profileMoodEmoji || user.profileMoodText
      ? `<span class="phone-profile__mood" style="color:${escapeHtml(moodTheme.accent)}">${escapeHtml(user.profileMoodEmoji || '✨')}</span>`
      : '';

    const buildAlertsHtml = () => {
      let body = '';
      if (phoneNotifState.loading && !phoneNotifState.loaded) {
        body = '<div class="phone-profile__empty">Loading alerts…</div>';
      } else if (!phoneNotifState.items.length) {
        body = '<div class="phone-profile__empty">All caught up — no notifications.</div>';
      } else {
        body = `<ul class="phone-profile__alerts-list">${phoneNotifState.items.slice(0, 12).map((n) => {
          const { label, href, timeAgo } = formatPhoneNotif(n, forumOrigin);
          const unreadCls = !n.read_at ? ' is-unread' : '';
          return `<li class="phone-profile__alert-item${unreadCls}">
            ${href
              ? `<a class="phone-profile__alert-link" href="${escapeHtml(href)}" data-phone-notif-id="${escapeHtml(n.id)}"><span class="phone-profile__alert-text">${escapeHtml(label)}</span><span class="phone-profile__alert-time">${escapeHtml(timeAgo)}</span></a>`
              : `<div class="phone-profile__alert-link"><span class="phone-profile__alert-text">${escapeHtml(label)}</span><span class="phone-profile__alert-time">${escapeHtml(timeAgo)}</span></div>`}
            <button type="button" class="phone-profile__alert-del" data-phone-notif-del="${escapeHtml(n.id)}" title="Delete alert" aria-label="Delete alert">✕</button>
          </li>`;
        }).join('')}</ul>`;
      }
      return `<div class="phone-profile__subdrawer" id="phoneProfileAlerts" role="region" aria-label="Forum notifications">
        <div class="phone-profile__subdrawer-head">
          <strong>Alerts${unread > 0 ? ` (${unread})` : ''}</strong>
          <span class="phone-profile__subdrawer-btns">
            <button type="button" class="phone-profile__mini-btn" id="phoneAlertsRefresh" title="Refresh alerts">↻</button>
            <button type="button" class="phone-profile__mini-btn" id="phoneAlertsMarkRead"${unread > 0 ? '' : ' disabled'}>Read all</button>
            <button type="button" class="phone-profile__mini-btn" id="phoneAlertsClear"${phoneNotifState.items.length ? '' : ' disabled'}>Clear</button>
          </span>
        </div>
        ${body}
      </div>`;
    };

    const buildSyncHtml = () => `
      <div class="phone-profile__subdrawer" id="phoneProfileSync" role="region" aria-label="Cloud backup and Forum face sync">
        <div class="phone-profile__sync-group">
          <div class="phone-profile__subdrawer-head">
            <strong>Cloud Backup</strong>
          </div>
          <div class="phone-profile__sync-row">
            <button type="button" class="phone-profile__chip phone-profile__chip--sync" id="phoneSyncPush" title="Saves locally &amp; uploads settings + scores to your account">${CLOUD_UP_SVG}<span>Back up</span></button>
            <button type="button" class="phone-profile__chip phone-profile__chip--sync" id="phoneSyncPull" title="Restores settings &amp; scores from your account and reloads">${CLOUD_DOWN_SVG}<span>Restore</span></button>
          </div>
        </div>
        <div class="phone-profile__sync-group">
          <div class="phone-profile__subdrawer-head">
            <strong>Forum Face Sync</strong>
            <a class="phone-profile__link" href="/errl-designer/">Errl Designer ↗</a>
          </div>
          <div class="phone-profile__sync-row">
            <button type="button" class="phone-profile__chip" id="phoneWearAvatar" title="Copy your Forum avatar face onto Home Errl">Forum → Errl</button>
            <button type="button" class="phone-profile__chip" id="phoneSaveAvatar" title="Copy Home Errl's face up to the Forum as your avatar">Errl → Forum</button>
          </div>
        </div>
      </div>
    `;

    const subDrawerHtml = activeSubDrawer === 'alerts'
      ? buildAlertsHtml()
      : activeSubDrawer === 'sync'
        ? buildSyncHtml()
        : activeSubDrawer === 'updates'
          ? buildUpdatesHtml(forumOrigin)
          : activeSubDrawer === 'docs'
            ? buildDocsHtml()
            : '';

    const adminBoxHtml = isAdmin
      ? `<div class="phone-profile__admin-box" id="phoneProfileAdminBox">
          <div class="phone-profile__admin-head">
            <strong>Site Default</strong>
            <span class="phone-profile__admin-status">${escapeHtml(defaultLabel)}</span>
          </div>
          <div class="phone-profile__actions">
            <button type="button" class="phone-profile__chip" id="phoneProfilePublishDefault" title="Publish current setup as default for new visitors">Publish Default</button>
            <button type="button" class="phone-profile__chip" id="phoneProfileClearDefault" title="Revert new visitors to shipped default">Revert</button>
            <a class="phone-profile__link" href="${escapeHtml(forumOrigin)}/admin" style="margin-left:auto;">Admin ↗</a>
          </div>
        </div>`
      : '';

    container.innerHTML = `
      <button type="button" class="phone-profile__bar" id="phoneProfileToggle" aria-expanded="${trayOpen ? 'true' : 'false'}" aria-controls="phoneProfileTray">
        ${
          avatarSrc
            ? `<img class="phone-profile__avatar phone-profile__avatar--bare" src="${escapeHtml(avatarSrc)}" alt="" width="22" height="22" />`
            : `<span class="phone-profile__avatar-ring" style="background:${escapeHtml(moodTheme.gradient)}"><span class="phone-profile__avatar-fallback">${escapeHtml(initial)}</span></span>`
        }
        <span class="phone-profile__handle" style="color:${escapeHtml(handleColor)}">${escapeHtml(user.username)}</span>
        ${moodChip}
        ${unread > 0 ? `<span class="phone-profile__badge">${unread > 99 ? '99+' : unread}</span>` : ''}
        <span class="phone-profile__chev" aria-hidden="true">${trayOpen ? '▴' : '▾'}</span>
      </button>
      <div class="phone-profile__tray" id="phoneProfileTray"${trayOpen ? '' : ' hidden'}>
        <div class="phone-profile__meta-row">
          <span class="phone-profile__role" style="color:${escapeHtml(roleMeta.color)};border-color:${escapeHtml(roleMeta.color)}66;background:${escapeHtml(roleMeta.color)}18">${escapeHtml(roleMeta.label)}</span>
          <button type="button" class="phone-profile__signout" id="phoneProfileSignout">Sign out</button>
        </div>
        <div class="phone-profile__nav-grid" role="group" aria-label="Forum links">
          <a class="phone-profile__nav-chip" href="${escapeHtml(profileHref)}">Profile ↗</a>
          <a class="phone-profile__nav-chip" href="${escapeHtml(messagesHref)}">Messages ↗</a>
          <a class="phone-profile__nav-chip" href="${escapeHtml(accountHref)}">Account ↗</a>
        </div>
        <div class="phone-profile__tabs" role="tablist" aria-label="Account utilities">
          <button type="button" role="tab" aria-selected="${activeSubDrawer === 'alerts' ? 'true' : 'false'}" class="phone-profile__tab${activeSubDrawer === 'alerts' ? ' is-active' : ''}" id="phoneProfileAlertsToggle" aria-expanded="${activeSubDrawer === 'alerts' ? 'true' : 'false'}" title="View Forum notifications">Alerts${unread > 0 ? ` <span class="phone-profile__chip-badge">${unread > 99 ? '99+' : unread}</span>` : ''}</button>
          <button type="button" role="tab" aria-selected="${activeSubDrawer === 'sync' ? 'true' : 'false'}" class="phone-profile__tab${activeSubDrawer === 'sync' ? ' is-active' : ''}" id="phoneProfileSyncToggle" aria-expanded="${activeSubDrawer === 'sync' ? 'true' : 'false'}" aria-controls="phoneProfileSync" title="Cloud backup &amp; Forum face sync">Sync</button>
          <button type="button" role="tab" aria-selected="${activeSubDrawer === 'updates' ? 'true' : 'false'}" class="phone-profile__tab${activeSubDrawer === 'updates' ? ' is-active' : ''}" id="phoneProfileUpdatesToggle" aria-expanded="${activeSubDrawer === 'updates' ? 'true' : 'false'}" title="View recent Portal &amp; Forum updates">Updates</button>
          <button type="button" role="tab" aria-selected="${activeSubDrawer === 'docs' ? 'true' : 'false'}" class="phone-profile__tab phone-profile__tab--icon${activeSubDrawer === 'docs' ? ' is-active' : ''}" id="phoneProfileInfoToggle" aria-expanded="${activeSubDrawer === 'docs' ? 'true' : 'false'}" aria-controls="phoneProfileInfo" aria-label="Errl Phone quick docs" title="Docs &amp; help">?</button>
        </div>
        ${subDrawerHtml}
        ${adminBoxHtml}
        <p class="phone-profile__status" id="phoneProfileStatus" role="status"${syncMessage ? '' : ' hidden'}>${escapeHtml(syncMessage)}</p>
      </div>
    `;

    const setStatus = (msg) => {
      syncMessage = msg;
      const el = container.querySelector('#phoneProfileStatus');
      if (el) {
        el.textContent = msg;
        el.hidden = !msg;
      }
    };

    const refreshAlerts = async () => {
      phoneNotifState.loading = true;
      renderPhoneProfileStrip(container, getCachedSessionSnapshot());
      const res = await fetchNotifications();
      phoneNotifState = {
        loading: false,
        loaded: true,
        items: res.items || [],
        unreadCount: res.unreadCount || 0,
      };
      renderPhoneProfileStrip(container, getCachedSessionSnapshot());
    };

    container.querySelector('#phoneProfileSignout')?.addEventListener('click', async () => {
      setStatus('Signing out…');
      activeSubDrawer = null;
      phoneNotifState = { loading: false, loaded: false, items: [], unreadCount: 0 };
      await logout();
    });

    container.querySelector('#phoneProfileAlertsToggle')?.addEventListener('click', () => {
      activeSubDrawer = activeSubDrawer === 'alerts' ? null : 'alerts';
      if (activeSubDrawer === 'alerts') refreshAlerts();
      else renderPhoneProfileStrip(container, getCachedSessionSnapshot());
    });

    container.querySelector('#phoneProfileSyncToggle')?.addEventListener('click', () => {
      activeSubDrawer = activeSubDrawer === 'sync' ? null : 'sync';
      renderPhoneProfileStrip(container, getCachedSessionSnapshot());
    });

    container.querySelector('#phoneGuestWhatsNewBtn')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (typeof window.errlOpenChangelog === 'function') {
        window.errlOpenChangelog();
      } else {
        trayOpen = true;
        activeSubDrawer = 'updates';
        renderPhoneProfileStrip(container, getCachedSessionSnapshot());
      }
    });
    container.querySelector('#phoneOpenFullChangelogBtn')?.addEventListener('click', () => {
      if (typeof window.errlOpenChangelog === 'function') window.errlOpenChangelog();
    });
    container.querySelector('#phoneProfileUpdatesToggle')?.addEventListener('click', () => {
      activeSubDrawer = activeSubDrawer === 'updates' ? null : 'updates';
      renderPhoneProfileStrip(container, getCachedSessionSnapshot());
    });

    container.querySelector('#phoneProfileInfoToggle')?.addEventListener('click', () => {
      activeSubDrawer = activeSubDrawer === 'docs' ? null : 'docs';
      renderPhoneProfileStrip(container, getCachedSessionSnapshot());
    });

    container.querySelector('#phoneAlertsRefresh')?.addEventListener('click', refreshAlerts);
    container.querySelector('#phoneAlertsMarkRead')?.addEventListener('click', async () => {
      const res = await markNotificationRead({ all: true });
      if (res.ok) {
        phoneNotifState.unreadCount = 0;
        phoneNotifState.items = phoneNotifState.items.map((n) => ({ ...n, read_at: Date.now() }));
        renderPhoneProfileStrip(container, getCachedSessionSnapshot());
      }
    });
    container.querySelector('#phoneAlertsClear')?.addEventListener('click', async () => {
      if (!window.confirm('Clear all notifications?')) return;
      const res = await clearNotifications();
      if (res.ok) {
        phoneNotifState.unreadCount = 0;
        phoneNotifState.items = [];
        renderPhoneProfileStrip(container, getCachedSessionSnapshot());
      }
    });
    container.querySelectorAll('[data-phone-notif-id]').forEach((link) => {
      link.addEventListener('click', () => {
        const id = link.getAttribute('data-phone-notif-id');
        if (id) markNotificationRead({ id });
      });
    });
    container.querySelectorAll('[data-phone-notif-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-phone-notif-del');
        if (!id) return;
        btn.disabled = true;
        const res = await deleteNotification(id);
        if (res.ok) {
          phoneNotifState.items = phoneNotifState.items.filter((n) => String(n.id) !== String(id));
          phoneNotifState.unreadCount = res.unreadCount;
          renderPhoneProfileStrip(container, getCachedSessionSnapshot());
        }
      });
    });

    container.querySelector('#phoneProfilePublishDefault')?.addEventListener('click', (ev) => {
      if (typeof window.__errlPublishSiteDefault === 'function') {
        window.__errlPublishSiteDefault(ev.currentTarget);
      }
    });
    container.querySelector('#phoneProfileClearDefault')?.addEventListener('click', (ev) => {
      if (typeof window.__errlClearSiteDefault === 'function') {
        window.__errlClearSiteDefault(ev.currentTarget);
      }
    });

    container.querySelector('#phoneSyncPush')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      setStatus('Backing up presets & scores…');
      const liveBundle = typeof window.__errlGetCurrentBundle === 'function'
        ? window.__errlGetCurrentBundle()
        : safeReadJsonStorage(SETTINGS_KEY);
      if (liveBundle && typeof window.__errlCommitBundle === 'function') {
        window.__errlCommitBundle(liveBundle);
      }
      const settings = liveBundle || safeReadJsonStorage(SETTINGS_KEY);
      const rbScores = safeReadJsonStorage(RB_SCORES_KEY);
      const res = await savePortalState({ settings, rbScores });
      btn.disabled = false;
      setStatus(res.ok ? 'Backed up to your Errl account ✓' : (res.error || 'Backup failed.'));
    });

    container.querySelector('#phoneSyncPull')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      if (!window.confirm('Restore your cloud backup? This replaces the Errl Phone settings in this browser and reloads the page.')) return;
      btn.disabled = true;
      setStatus('Loading your backup…');
      const res = await fetchPortalState();
      btn.disabled = false;
      if (!res.ok) {
        setStatus(res.error || 'Unable to load cloud state.');
        return;
      }
      if (!res.settings && !res.rbScores) {
        setStatus('No cloud backup yet. Tap ⬆ Back up on the device you want to copy from.');
        return;
      }
      try {
        if (res.settings) window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(res.settings));
        if (res.rbScores) window.localStorage.setItem(RB_SCORES_KEY, JSON.stringify(res.rbScores));
        setStatus('Backup restored ✓ Reloading…');
        window.setTimeout(() => window.location.reload(), 500);
      } catch (_) {
        setStatus('Storage blocked in this browser.');
      }
    });

    container.querySelector('#phoneWearAvatar')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      if (!avatarSrc && !user.avatarState) {
        setStatus('No custom Forum avatar set yet.');
        return;
      }
      btn.disabled = true;
      setStatus('Merging Forum avatar face onto Home Errl…');
      try {
        const [baseFullSvg, avatarSvg] = await Promise.all([
          getFullHomeErrlSvg(),
          avatarSrc ? fetch(avatarSrc).then((r) => (r.ok ? r.text() : null)).catch(() => null) : Promise.resolve(null),
        ]);
        if (!baseFullSvg) {
          setStatus('Base Errl SVG unavailable.');
          return;
        }
        const merged = mergeFaceIntoFullSvg(baseFullSvg, {
          avatarSvg,
          avatarState: user.avatarState || null,
        });
        if (merged && saveHomeErrlSvg(merged.svg)) {
          setStatus('Forum face copied onto your Errl ✓');
        } else {
          setStatus('Could not extract face layers from Forum avatar.');
        }
      } catch (_) {
        setStatus('Could not fetch Forum avatar SVG.');
      } finally {
        btn.disabled = false;
      }
    });

    container.querySelector('#phoneSaveAvatar')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      if (!window.confirm("Replace your Forum avatar with this Errl's face?")) return;
      btn.disabled = true;
      setStatus('Extracting face & uploading Forum avatar…');
      try {
        const fullSvg = await getFullHomeErrlSvg();
        if (!fullSvg) {
          setStatus('No Errl SVG available to upload.');
          return;
        }
        const extracted = extractFaceFromFullSvg(fullSvg, { source: 'errl-phone' });
        if (!extracted) {
          setStatus('Could not extract face from Home Errl.');
          return;
        }
        const res = await uploadForumAvatar({ svg: extracted.svg, state: extracted.avatarState });
        setStatus(res.ok ? 'Forum avatar updated from Home Errl face ✓' : (res.error || 'Upload failed.'));
      } catch (_) {
        setStatus('Upload failed.');
      } finally {
        btn.disabled = false;
      }
    });
  } else {
    const signupUrl = getForumLoginUrl('signup');
    const forgotUrl = getForumLoginUrl('forgot');
    const googleUrl = getForumGoogleAuthUrl();

    container.innerHTML = `
      <div class="phone-profile__guest-bar-row">
        <button type="button" class="phone-profile__bar" id="phoneProfileToggle" aria-expanded="${trayOpen ? 'true' : 'false'}" aria-controls="phoneProfileTray">
          ${ERRL_GUEST_ICON_SVG}
          <span class="phone-profile__guest-label">Errl Account · Sign in</span>
          <span class="phone-profile__chev" aria-hidden="true">${trayOpen ? '▴' : '▾'}</span>
        </button>
        <button type="button" class="phone-profile__whats-new-btn" id="phoneGuestWhatsNewBtn" title="Scroll latest Portal &amp; Forum updates without signing in">What's New</button>
      </div>
      <div class="phone-profile__tray" id="phoneProfileTray"${trayOpen ? '' : ' hidden'}>
        <a class="phone-profile__google-btn" href="${escapeHtml(googleUrl)}">
          ${GOOGLE_G_SVG}
          <span>Continue with Google</span>
        </a>
        <div class="phone-profile__divider" aria-hidden="true"><span>or</span></div>
        <form class="phone-profile__form" id="phoneLoginForm">
          <div class="phone-profile__field">
            <label for="phoneLoginId">Username or email</label>
            <input id="phoneLoginId" name="username" type="text" autocomplete="username" spellcheck="false" autocorrect="off" autocapitalize="none" enterkeyhint="next" required />
          </div>
          <div class="phone-profile__field">
            <label for="phoneLoginPw">Password</label>
            <input id="phoneLoginPw" name="password" type="password" autocomplete="current-password" enterkeyhint="done" required />
          </div>
          <div class="phone-profile__actions">
            <button type="submit" class="phone-profile__chip phone-profile__chip--primary" id="phoneLoginSubmit">Sign In</button>
            <a class="phone-profile__chip" href="${escapeHtml(signupUrl)}">Create account ↗</a>
            <a class="phone-profile__link phone-profile__forgot" href="${escapeHtml(forgotUrl)}">Forgot?</a>
          </div>
          <p class="phone-profile__status" id="phoneLoginStatus" role="alert" hidden></p>
        </form>
        <div class="phone-profile__meta-row phone-profile__guest-utils">
          <button type="button" class="phone-profile__chip${activeSubDrawer === 'updates' ? ' is-active' : ''}" id="phoneProfileUpdatesToggle" aria-expanded="${activeSubDrawer === 'updates' ? 'true' : 'false'}">Updates</button>
          <button type="button" class="phone-profile__icon-btn phone-profile__icon-btn--info${activeSubDrawer === 'docs' ? ' is-active' : ''}" id="phoneProfileInfoToggle" aria-expanded="${activeSubDrawer === 'docs' ? 'true' : 'false'}" title="Docs &amp; help">?</button>
        </div>
        ${activeSubDrawer === 'updates' ? buildUpdatesHtml(forumOrigin) : (activeSubDrawer === 'docs' ? buildDocsHtml() : '')}
      </div>
    `;

    container.querySelector('#phoneGuestWhatsNewBtn')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (typeof window.errlOpenChangelog === 'function') {
        window.errlOpenChangelog();
      } else {
        trayOpen = true;
        activeSubDrawer = 'updates';
        renderPhoneProfileStrip(container, getCachedSessionSnapshot());
      }
    });
    container.querySelector('#phoneOpenFullChangelogBtn')?.addEventListener('click', () => {
      if (typeof window.errlOpenChangelog === 'function') window.errlOpenChangelog();
    });
    container.querySelector('#phoneProfileUpdatesToggle')?.addEventListener('click', () => {
      activeSubDrawer = activeSubDrawer === 'updates' ? null : 'updates';
      renderPhoneProfileStrip(container, getCachedSessionSnapshot());
    });
    container.querySelector('#phoneProfileInfoToggle')?.addEventListener('click', () => {
      activeSubDrawer = activeSubDrawer === 'docs' ? null : 'docs';
      renderPhoneProfileStrip(container, getCachedSessionSnapshot());
    });

    const form = container.querySelector('#phoneLoginForm');
    const idInput = container.querySelector('#phoneLoginId');
    const pwInput = container.querySelector('#phoneLoginPw');
    const submitBtn = container.querySelector('#phoneLoginSubmit');
    const statusEl = container.querySelector('#phoneLoginStatus');

    if (form && idInput && pwInput && submitBtn) {
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        if (statusEl) {
          statusEl.hidden = true;
          statusEl.textContent = '';
        }
        submitBtn.disabled = true;
        submitBtn.textContent = 'Signing in…';
        const res = await loginWithPassword(idInput.value, pwInput.value);
        if (!res.ok) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Sign In';
          if (statusEl) {
            statusEl.textContent = res.error || 'Invalid credentials.';
            statusEl.hidden = false;
          }
        }
      });
    }
  }

  // Toggle expand/collapse tray
  container.querySelector('#phoneProfileToggle')?.addEventListener('click', () => {
    trayOpen = !trayOpen;
    renderPhoneProfileStrip(container, getCachedSessionSnapshot());
  });
}

/**
 * (No element ids here on purpose: the HUD settings snapshot captures every input[id] in #errlPanel.)
 * Site color style (Rainbow / Mono / Custom Neon) — intentionally lives low in the HUD tab,
 * not in the account tray, so most visitors stay on the default Rainbow look.
 * Synced with the Forum's Account → Settings → Color theme via errl-session.
 */
function renderHudSiteStyle(container) {
  if (!container) return;
  const prefs = readStoredUiPrefs();
  const mode = Number.isInteger(prefs?.colorMode) ? prefs.colorMode : 0;
  const borderColor = prefs?.borderColor || '#34e1ff';
  const swatch = (value, label, kind, title, isDefault = false) =>
    `<button type="button" class="phone-theme-swatch${mode === value ? ' is-active' : ''}" data-hud-color-mode="${value}" role="radio" aria-checked="${mode === value ? 'true' : 'false'}" title="${title}">` +
    `<span class="phone-theme-swatch__dot phone-theme-swatch__dot--${kind}" aria-hidden="true"></span>` +
    `<span>${label}</span>` +
    `${isDefault ? '<span class="phone-default-dot" title="Default" aria-label="Default"></span>' : ''}` +
    `</button>`;

  container.innerHTML = `
    <div class="phone-theme-swatches" role="radiogroup" aria-label="Site color style">
      ${swatch(0, 'Rainbow', 'rainbow', 'The standard Errl look (Default)', true)}
      ${swatch(1, 'Mono', 'mono', 'Black & white accents — calmer for sensitive eyes')}
      ${swatch(2, 'Neon', 'neon', 'One steady neon accent color of your choice')}
      <input type="color" data-hud-neon-color="1" value="${escapeHtml(borderColor)}" aria-label="Custom neon accent color" title="Pick your neon accent color" style="width:22px;height:22px;padding:0;border-radius:999px;border:1px solid rgba(255,255,255,0.3);background:transparent;cursor:pointer;"${mode !== 2 ? ' hidden' : ''} />
    </div>
  `;

  container.querySelectorAll('[data-hud-color-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = Number(btn.getAttribute('data-hud-color-mode'));
      const cur = readStoredUiPrefs();
      updateUiPrefs({ colorMode: nextMode, borderColor: cur.borderColor });
    });
  });
  container.querySelector('[data-hud-neon-color]')?.addEventListener('input', (ev) => {
    updateUiPrefs({ colorMode: 2, borderColor: ev.currentTarget.value });
  });
}

function initPhoneAccountBridge() {
  const container = document.getElementById('phone-profile-strip');
  const styleContainer = document.getElementById('hudSiteStyle');

  renderHudSiteStyle(styleContainer);
  window.addEventListener('errl:ui-prefs-changed', () => renderHudSiteStyle(styleContainer));

  if (!container) return;

  renderPhoneProfileStrip(container, getCachedSessionSnapshot());

  window.addEventListener('errl:session-changed', (ev) => {
    renderPhoneProfileStrip(container, ev.detail || getCachedSessionSnapshot());
  });
  window.addEventListener('errl:site-default-changed', () => {
    renderPhoneProfileStrip(container, getCachedSessionSnapshot());
  });

  getSession();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPhoneAccountBridge, { once: true });
} else {
  initPhoneAccountBridge();
}
