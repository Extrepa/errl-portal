/**
 * Shared Browse Mega-Drawer & separate Account Mini-Popout for Errl Portal.
 * - Header right-side controls:
 *   1. `☰ Browse` button (moving rainbow border) → opens the native `<dialog>` Browse Mega-Drawer
 *      with search, Portal/Studio/Vault/Community directory, live Forum pulse, and a low-key
 *      collapsed "Display style" footer at the very bottom.
 *   2. Separate Account button (`Sign in` when signed out; borderless avatar + `@handle` in the
 *      user's chosen color when signed in) → opens an anchored mini popout (`popover="auto"`)
 *      with inline sign-in or profile/edit/sign-out actions.
 */

import {
  getCachedSessionSnapshot,
  getForumLoginUrl,
  getForumOrigin,
  loginWithPassword,
  logout,
  readStoredUiPrefs,
  sanitizeForumUrl,
  updateUiPrefs,
} from './errl-session.mjs';
import { getMoodTheme, getRoleMeta, getUsernameColorHex } from './errl-mood-themes.mjs';
import { PORTAL_CHANGELOG } from '../content/portal-changelog.mjs';

const STUDIO_SUBITEMS = [
  { label: 'Studio Hub', desc: 'Browse all interactive tools, customizers & retro toys', href: '/studio/', tag: 'studio hub tools create' },
  { label: 'Errl Designer', desc: 'Full-body & face avatar studio with live preview & Forum sync', href: '/errl-designer/', tag: 'errl designer pin face color svg paint customizer avatar merch' },
  { label: 'LimeWire Simulator', desc: 'Retro 2000s Windows XP & LimeWire PRO desktop toy', href: '/studio/limewire-simulator/', tag: 'retro music nostalgia limewire simulator xp' },
];

const BROWSE_SECTIONS = [
  {
    title: 'Portal',
    themeClass: 'errl-browse-group--core',
    layout: 'grid',
    studioSubTray: true,
    items: [
      { label: 'Home', desc: 'Cosmic landing & Phone', href: '/', tag: 'home portal landing phone' },
      { label: 'Gallery', desc: '315 works · 8 collections', href: '/gallery/', tag: 'art images collections gallery' },
      { label: 'Studio', desc: 'Tools, Designer & toys', href: '/studio/', expandableStudio: true, tag: 'tools create studio hub designer limewire' },
      { label: 'About', desc: 'Errl lore & continuum', href: '/about/', tag: 'lore info about story' },
    ],
  },
  {
    title: 'Community & Forum',
    themeClass: 'errl-browse-group--community',
    layout: 'compact-grid',
    forumPulseSlot: true,
    items: [
      { label: 'Forum Feed', desc: 'Latest posts & live activity across rooms', href: 'https://forum.errl.wtf/feed', external: true, tag: 'community forum feed' },
      { label: 'Sections', desc: 'Browse all 10 forum categories & topics', href: 'https://forum.errl.wtf/?home=1', external: true, tag: 'forum directory rooms explore' },
      { label: 'Events', desc: 'Upcoming meetups, dates & RSVPs', href: 'https://forum.errl.wtf/events', external: true, tag: 'events calendar rsvp' },
      { label: 'Music', desc: 'Shared tracks, embeds & vibe ratings', href: 'https://forum.errl.wtf/music', external: true, tag: 'music boombox soundcloud' },
      { label: 'Art & Retro', desc: 'Art drops, throwbacks & nostalgia finds', href: 'https://forum.errl.wtf/art-nostalgia', external: true, tag: 'art nostalgia showcase' },
      { label: 'Projects', desc: 'Community builds, prototypes & devlogs', href: 'https://forum.errl.wtf/projects', external: true, tag: 'projects devlog builds' },
    ],
  },
];

const ADMIN_SECTION = {
  title: 'Admin & Nomads',
  themeClass: 'errl-browse-group--vault',
  roles: ['admin', 'drip_nomad'],
  items: [
    { label: 'Element Vault', desc: 'Curated Errl loaders, badges & Forum UI building blocks', href: '/assets/', tag: 'components ui vault admin nomad', roles: ['admin', 'drip_nomad'] },
  ],
};

const MENU_ICON_SVG =
  '<svg class="errl-browse-trigger__icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">' +
  '<path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/></svg>';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizePath(href) {
  try {
    const u = new URL(href, window.location.origin);
    if (u.origin !== window.location.origin) return '';
    return u.pathname.replace(/\/index\.html$/, '/').replace(/\/$/, '') || '/';
  } catch (_) {
    return '';
  }
}

function buildDisplayStyleFooterHtml(prefs, open) {
  const mode = Number.isInteger(prefs?.colorMode) ? prefs.colorMode : 0;
  const borderColor = prefs?.borderColor || '#34e1ff';
  const modeLabel = mode === 1 ? 'Mono' : mode === 2 ? 'Neon' : 'Rainbow (default)';

  return `
    <details class="errl-browse-style"${open ? ' open' : ''}>
      <summary class="errl-browse-style__summary" title="Change the site color style (synced with your Forum account)">
        Display style · <span class="errl-browse-style__current">${escapeHtml(modeLabel)}</span>
      </summary>
      <div class="errl-browse-style__body">
        <div class="errl-browse-style__pills" role="group" aria-label="Site color style">
          <button type="button" class="errl-vibe-pill${mode === 0 ? ' is-active' : ''}" data-errl-color-mode="0" aria-pressed="${mode === 0 ? 'true' : 'false'}" title="The standard Errl look (recommended)">Rainbow</button>
          <button type="button" class="errl-vibe-pill${mode === 1 ? ' is-active' : ''}" data-errl-color-mode="1" aria-pressed="${mode === 1 ? 'true' : 'false'}" title="Black &amp; white accents — calmer if bright color cycling bothers you">Mono</button>
          <button type="button" class="errl-vibe-pill${mode === 2 ? ' is-active' : ''}" data-errl-color-mode="2" aria-pressed="${mode === 2 ? 'true' : 'false'}" title="One steady neon accent color of your choice">Neon</button>
          <input type="color" class="errl-vibe-color" id="errl-browse-neon-color" value="${escapeHtml(borderColor)}" aria-label="Custom neon accent color" title="Pick your neon accent color"${mode !== 2 ? ' hidden' : ''} />
        </div>
        <p class="errl-browse-style__hint">Rainbow is the intended Errl look. Mono is gentler on sensitive eyes.</p>
        <div class="errl-browse-style__footer-row">
          <a class="errl-browse-style__lab-link" href="/fx/hue-examples.html" title="Open Theme Lab to preview Portal/Forum themes &amp; Background FX">Open Theme Lab ↗</a>
        </div>
      </div>
    </details>
  `;
}

function renderDisplayStyleFooter(container) {
  if (!container) return;
  const wasOpen = Boolean(container.querySelector('details.errl-browse-style')?.open);
  container.innerHTML = `
    <div class="errl-browse-foot-bar">
      ${buildDisplayStyleFooterHtml(readStoredUiPrefs(), wasOpen)}
      <button type="button" class="errl-browse-changelog-btn" id="errl-browse-changelog-btn" title="View ecosystem changelog &amp; copy as a dev update">Changelog</button>
    </div>
  `;

  container.querySelectorAll('[data-errl-color-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = Number(btn.getAttribute('data-errl-color-mode'));
      const current = readStoredUiPrefs();
      updateUiPrefs({ colorMode: nextMode, borderColor: current.borderColor });
    });
  });

  const colorInput = container.querySelector('#errl-browse-neon-color');
  if (colorInput) {
    colorInput.addEventListener('input', () => {
      updateUiPrefs({ colorMode: 2, borderColor: colorInput.value });
    });
  }

  const changelogBtn = container.querySelector('#errl-browse-changelog-btn');
  if (changelogBtn) {
    changelogBtn.addEventListener('click', () => {
      openChangelogDialog();
    });
  }
}

let changelogDialogEl = null;

function openChangelogDialog() {
  if (typeof document === 'undefined') return;
  if (!changelogDialogEl) {
    const dlg = document.createElement('dialog');
    dlg.id = 'errl-changelog-dialog';
    dlg.className = 'errl-changelog-dialog';
    dlg.setAttribute('aria-label', 'Errl Ecosystem Changelog');

    const rowsHtml = PORTAL_CHANGELOG.map((u) => {
      const scope = String(u.scope || 'Portal');
      return `
        <li class="errl-changelog__item" data-scope="${escapeHtml(scope.toLowerCase())}">
          <span class="errl-changelog__meta">
            <span class="errl-changelog__date">${escapeHtml(u.date)}</span>
            <span class="errl-browse-updates__scope errl-browse-updates__scope--${escapeHtml(scope.toLowerCase())}">${escapeHtml(scope)}</span>
          </span>
          <span class="errl-changelog__text">${escapeHtml(u.title)}</span>
        </li>
      `;
    }).join('');

    dlg.innerHTML = `
      <div class="errl-changelog__sheet">
        <div class="errl-changelog__head">
          <div>
            <span class="errl-browse-drawer__kicker">Errl Ecosystem</span>
            <h2 class="errl-changelog__title">Changelog (${PORTAL_CHANGELOG.length})</h2>
          </div>
          <div class="errl-changelog__head-actions">
            <button type="button" class="errl-changelog__copy" id="errl-changelog-copy" title="Copy entries as Markdown bullets for a dev update post">Copy Markdown</button>
            <button type="button" class="errl-browse-drawer__close" id="errl-changelog-close" aria-label="Close changelog">✕</button>
          </div>
        </div>
        <div class="errl-changelog__filters" role="group" aria-label="Filter changelog by site">
          <button type="button" class="errl-changelog__filter is-active" data-cl-filter="all">All</button>
          <button type="button" class="errl-changelog__filter" data-cl-filter="portal">Portal</button>
          <button type="button" class="errl-changelog__filter" data-cl-filter="forum">Forum</button>
        </div>
        <ul class="errl-changelog__list">${rowsHtml}</ul>
      </div>
    `;
    document.body.appendChild(dlg);
    changelogDialogEl = dlg;

    dlg.querySelector('#errl-changelog-close')?.addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (ev) => {
      if (ev.target === dlg) dlg.close();
    });
    dlg.querySelectorAll('[data-cl-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.getAttribute('data-cl-filter');
        dlg.querySelectorAll('[data-cl-filter]').forEach((b) => b.classList.toggle('is-active', b === btn));
        dlg.querySelectorAll('.errl-changelog__item').forEach((li) => {
          li.hidden = filter !== 'all' && li.getAttribute('data-scope') !== filter;
        });
      });
    });
    dlg.querySelector('#errl-changelog-copy')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      const visible = PORTAL_CHANGELOG.filter((_, i) => {
        const li = dlg.querySelectorAll('.errl-changelog__item')[i];
        return li && !li.hidden;
      });
      const md = visible.map((u) => `- **${u.date}** [${u.scope || 'Portal'}] ${u.title}`).join('\n');
      try {
        await navigator.clipboard.writeText(md);
        btn.textContent = 'Copied!';
        window.setTimeout(() => { btn.textContent = 'Copy Markdown'; }, 1600);
      } catch (_) {
        btn.textContent = 'Copy failed';
        window.setTimeout(() => { btn.textContent = 'Copy Markdown'; }, 1600);
      }
    });
  }

  if (!changelogDialogEl.open) {
    changelogDialogEl.showModal();
  }
}

/**
 * Paint the separate header Account button:
 * - Signed out: clean "Sign in" pill
 * - Signed in: borderless avatar + @handle + unread badge, framed by the user's chosen color
 */
export function renderAccountTrigger(user) {
  const btn = typeof document !== 'undefined' ? document.getElementById('errl-account-trigger') : null;
  if (!btn) return;

  if (user && user.username) {
    const avatarSrc = sanitizeForumUrl(user.avatarUrl, '');
    const initial = String(user.username).charAt(0).toUpperCase() || 'E';
    const handleColor = getUsernameColorHex(
      user.username,
      user.usernameColorIndex ?? user.preferredUsernameColorIndex ?? null,
    );
    const unread = Number(user.unreadNotifications || 0);
    const badgeHtml =
      unread > 0
        ? `<span class="errl-account-trigger__badge" aria-hidden="true">${unread > 99 ? '99+' : unread}</span>`
        : '';
    const avatarHtml = avatarSrc
      ? `<img class="errl-account-trigger__avatar" src="${escapeHtml(avatarSrc)}" alt="" width="20" height="20" />`
      : `<span class="errl-account-trigger__avatar errl-account-trigger__avatar--fallback" aria-hidden="true">${escapeHtml(initial)}</span>`;

    btn.classList.add('is-signed-in');
    btn.style.setProperty('--account-accent', handleColor);
    btn.innerHTML =
      avatarHtml +
      `<span class="errl-account-trigger__handle">@${escapeHtml(user.username)}</span>` +
      badgeHtml;
    const unreadText = unread > 0 ? `, ${unread} unread` : '';
    btn.setAttribute('aria-label', `Errl account — signed in as ${user.username}${unreadText}`);
    btn.title = `Your Errl account (@${user.username})`;
  } else {
    btn.classList.remove('is-signed-in');
    btn.style.removeProperty('--account-accent');
    btn.innerHTML = '<span class="errl-account-trigger__signin">Sign in</span>';
    btn.setAttribute('aria-label', 'Sign in to your Errl account');
    btn.title = 'Sign in to your Errl account';
  }
}

// Keep backward-compatible export name for portal-live-pulse
export function renderBrowseTrigger(user) {
  renderAccountTrigger(user);
}

function renderAccountPopover(container, sessionSnapshot) {
  if (!container) return;
  const user = sessionSnapshot?.user || null;
  const forumOrigin = getForumOrigin();

  if (user && user.username) {
    const usernameColor = getUsernameColorHex(
      user.username,
      user.usernameColorIndex ?? user.preferredUsernameColorIndex ?? null,
    );
    const roleMeta = getRoleMeta(user.role);
    const moodTheme = getMoodTheme(user.profileMoodText || '');
    const avatarSrc = sanitizeForumUrl(user.avatarUrl, '');
    const initial = String(user.username).charAt(0).toUpperCase() || 'E';
    const unread = Number(user.unreadNotifications || 0);
    const moodLine =
      user.profileMoodText || user.profileMoodEmoji
        ? `<span class="errl-browse-account__mood" style="--account-mood-accent:${escapeHtml(moodTheme.accent)}">${escapeHtml(user.profileMoodEmoji || '✨')} ${escapeHtml(user.profileMoodText || '')}</span>`
        : user.profileHeadline
          ? `<span class="errl-browse-account__mood">${escapeHtml(user.profileHeadline)}</span>`
          : '';

    const profileHref = `${forumOrigin}/profile/${encodeURIComponent(user.username)}`;
    const editAvatarHref = `${forumOrigin}/account?tab=profile&subtab=avatar`;
    const alertsHref = `${forumOrigin}/feed`;

    container.style.setProperty('--account-accent', usernameColor);
    container.innerHTML = `
      <section class="errl-browse-account errl-browse-account--popout" aria-label="Signed-in Errl account"
        style="--account-username-color:${escapeHtml(usernameColor)};--account-role-color:${escapeHtml(roleMeta.color)};--account-mood-gradient:${escapeHtml(moodTheme.gradient)};">
        <div class="errl-browse-account__top">
          ${
            avatarSrc
              ? `<img class="errl-browse-account__avatar errl-browse-account__avatar--bare" src="${escapeHtml(avatarSrc)}" alt="${escapeHtml(user.username)} avatar" width="38" height="38" />`
              : `<span class="errl-browse-account__avatar-fallback" aria-hidden="true">${escapeHtml(initial)}</span>`
          }
          <div class="errl-browse-account__meta">
            <div class="errl-browse-account__name-row">
              <a class="errl-browse-account__handle" href="${escapeHtml(profileHref)}">@${escapeHtml(user.username)}</a>
              <span class="errl-browse-account__role">${escapeHtml(roleMeta.label)}</span>
            </div>
            ${moodLine}
          </div>
        </div>
        <div class="errl-browse-account__actions">
          <a class="errl-account-chip errl-account-chip--primary" href="${escapeHtml(profileHref)}">Profile ↗</a>
          <a class="errl-account-chip" href="${escapeHtml(alertsHref)}">Alerts${unread > 0 ? ` <span class="errl-account-chip__badge">${unread > 99 ? '99+' : unread}</span>` : ''}</a>
          <button type="button" class="errl-account-chip" id="errl-browse-signout">Sign out</button>
        </div>
        <div class="errl-browse-account__actions errl-browse-account__actions--edit" role="group" aria-label="Edit your looks">
          <a class="errl-account-chip" href="/errl-designer/" title="Open Errl Designer to customize your full-body Errl or face avatar">Edit Errl</a>
          <a class="errl-account-chip" href="${escapeHtml(editAvatarHref)}" title="Change the face avatar shown next to your Forum posts">Edit Forum Avatar ↗</a>
        </div>
      </section>
    `;

    const signoutBtn = container.querySelector('#errl-browse-signout');
    if (signoutBtn) {
      signoutBtn.addEventListener('click', async () => {
        signoutBtn.disabled = true;
        signoutBtn.textContent = 'Signing out…';
        await logout();
      });
    }
  } else {
    const loginUrl = getForumLoginUrl('login');
    const signupUrl = getForumLoginUrl('signup');

    container.style.removeProperty('--account-accent');
    container.innerHTML = `
      <section class="errl-browse-account errl-browse-account--popout" aria-label="Errl account sign in">
        <p class="errl-browse-account__kicker">
          <strong>Errl Account</strong> · One login for Portal + Forum — back up phone presets &amp; share your avatar.
        </p>
        <form class="errl-browse-login-form" id="errl-browse-login-form">
          <div class="errl-browse-login-field">
            <label for="errl-browse-login-id">Username or email</label>
            <input
              id="errl-browse-login-id"
              name="username"
              type="text"
              autocomplete="username"
              spellcheck="false"
              autocorrect="off"
              autocapitalize="none"
              enterkeyhint="next"
              placeholder="e.g. DripGoblin"
              required
            />
          </div>
          <div class="errl-browse-login-field">
            <label for="errl-browse-login-pw">Password</label>
            <div class="errl-browse-login-input-row">
              <input
                id="errl-browse-login-pw"
                name="password"
                type="password"
                autocomplete="current-password"
                enterkeyhint="done"
                required
              />
              <button type="button" class="errl-browse-login-toggle-pw" id="errl-browse-pw-show" aria-pressed="false" aria-label="Show password">Show</button>
            </div>
          </div>
          <p class="errl-browse-login-status" id="errl-browse-login-status" role="alert" hidden></p>
          <div class="errl-browse-account__actions">
            <button type="submit" class="errl-account-chip errl-account-chip--primary" id="errl-browse-login-submit">Sign In</button>
            <a class="errl-account-chip" href="${escapeHtml(signupUrl)}">Create Account ↗</a>
            <a class="errl-account-chip" href="${escapeHtml(loginUrl)}">Forum Login ↗</a>
          </div>
        </form>
      </section>
    `;

    const form = container.querySelector('#errl-browse-login-form');
    const idInput = container.querySelector('#errl-browse-login-id');
    const pwInput = container.querySelector('#errl-browse-login-pw');
    const pwToggle = container.querySelector('#errl-browse-pw-show');
    const statusEl = container.querySelector('#errl-browse-login-status');
    const submitBtn = container.querySelector('#errl-browse-login-submit');

    if (pwToggle && pwInput) {
      pwToggle.addEventListener('click', () => {
        const showing = pwInput.type === 'text';
        pwInput.type = showing ? 'password' : 'text';
        pwToggle.textContent = showing ? 'Show' : 'Hide';
        pwToggle.setAttribute('aria-pressed', showing ? 'false' : 'true');
      });
    }

    if (form && idInput && pwInput && submitBtn) {
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (statusEl) {
          statusEl.hidden = true;
          statusEl.textContent = '';
        }
        submitBtn.disabled = true;
        submitBtn.textContent = 'Signing in…';
        const result = await loginWithPassword(idInput.value, pwInput.value);
        if (!result.ok) {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Sign In';
          if (statusEl) {
            statusEl.textContent = result.error || 'Invalid credentials.';
            statusEl.hidden = false;
          }
        }
      });
    }
  }
}

function buildMiniGreetingHtml(user) {
  const forumOrigin = getForumOrigin();
  if (user && user.username) {
    const color = getUsernameColorHex(
      user.username,
      user.usernameColorIndex ?? user.preferredUsernameColorIndex ?? null,
    );
    const avatarSrc = sanitizeForumUrl(user.avatarUrl, '');
    const initial = String(user.username).charAt(0).toUpperCase() || 'E';
    const profileHref = `${forumOrigin}/profile/${encodeURIComponent(user.username)}`;
    const accountHref = `${forumOrigin}/account?tab=account`;
    const avatarHtml = avatarSrc
      ? `<img class="errl-browse-mini__avatar" src="${escapeHtml(avatarSrc)}" alt="" width="38" height="38" />`
      : `<span class="errl-browse-mini__avatar errl-browse-mini__avatar--fallback" aria-hidden="true">${escapeHtml(initial)}</span>`;

    return `
      <div class="errl-browse-mini" style="--mini-accent:${escapeHtml(color)};">
        ${avatarHtml}
        <div class="errl-browse-mini__body">
          <span class="errl-browse-mini__hi">Hi, <button type="button" class="errl-browse-mini__name errl-browse-author-btn" id="errl-browse-mini-user-btn" style="--author-color:${escapeHtml(color)};" title="Preview your forum profile card">@${escapeHtml(user.username)}</button></span>
          <div class="errl-browse-mini__links">
            <a class="errl-browse-mini__chip" href="${escapeHtml(profileHref)}">Profile ↗</a>
            <a class="errl-browse-mini__chip" href="${escapeHtml(accountHref)}">Account ↗</a>
            <a class="errl-browse-mini__chip" href="/errl-designer/">Edit Errl</a>
          </div>
        </div>
      </div>
    `;
  }

  const loginUrl = getForumLoginUrl('login');
  const signupUrl = getForumLoginUrl('signup');
  return `
    <div class="errl-browse-mini errl-browse-mini--guest">
      <span class="errl-browse-mini__guest-text">One login for Portal + Forum</span>
      <div class="errl-browse-mini__links">
        <a class="errl-browse-mini__chip" href="${escapeHtml(loginUrl)}">Sign in ↗</a>
        <a class="errl-browse-mini__chip" href="${escapeHtml(signupUrl)}">Join ↗</a>
      </div>
    </div>
  `;
}

function renderSectionHtml(section, currentPath) {
  const isStudioRoute = STUDIO_SUBITEMS.some((sub) => normalizePath(sub.href) === currentPath);
  const itemsHtml = section.items
    .map((item) => {
      const isCurrent = item.expandableStudio
        ? isStudioRoute
        : !item.external && normalizePath(item.href) === currentPath;
      const searchText = `${item.label} ${item.desc} ${item.tag || ''} ${section.title}`.toLowerCase();
      const badge = item.external ? '<span class="errl-browse-link__ext" aria-hidden="true">↗</span>' : '';
      const rolesAttr = Array.isArray(item.roles) && item.roles.length
        ? ` data-roles="${item.roles.join(',')}" hidden`
        : '';

      if (item.expandableStudio) {
        return `
          <li class="errl-browse-item" data-search="${searchText.replace(/"/g, '&quot;')}">
            <button
              type="button"
              class="errl-browse-link errl-browse-link--expand${isCurrent ? ' is-current' : ''}"
              id="errl-browse-studio-toggle"
              aria-expanded="false"
              aria-controls="errl-browse-studio-tray"
            >
              <span class="errl-browse-link__row">
                <span class="errl-browse-link__title">${item.label}</span>
                <span class="errl-browse-link__caret" aria-hidden="true">▾</span>
              </span>
              <span class="errl-browse-link__desc">${item.desc}</span>
            </button>
          </li>
        `;
      }

      const isCompact = section.layout === 'compact-grid';
      return `
        <li class="errl-browse-item" data-search="${searchText.replace(/"/g, '&quot;')}"${rolesAttr}>
          <a class="errl-browse-link${isCurrent ? ' is-current' : ''}${isCompact ? ' errl-browse-link--compact' : ''}" href="${item.href}"${isCurrent ? ' aria-current="page"' : ''} title="${escapeHtml(item.desc)}">
            <span class="errl-browse-link__row">
              <span class="errl-browse-link__title">${item.label}</span>
              ${badge}
            </span>
            ${isCompact ? '' : `<span class="errl-browse-link__desc">${item.desc}</span>`}
          </a>
        </li>
      `;
    })
    .join('');

  const listClass =
    section.layout === 'grid'
      ? 'errl-browse-list errl-browse-list--grid'
      : section.layout === 'compact-grid'
        ? 'errl-browse-list errl-browse-list--compact-grid'
        : 'errl-browse-list';
  const groupRolesAttr = Array.isArray(section.roles) && section.roles.length
    ? ` data-roles="${section.roles.join(',')}" hidden`
    : '';
  const studioTrayHtml = section.studioSubTray
    ? `
      <div class="errl-browse-subtray" id="errl-browse-studio-tray" aria-hidden="true">
        <div class="errl-browse-subtray__head">
          <span class="errl-browse-subtray__title">Studio · Tools &amp; Toys</span>
          <button type="button" class="errl-browse-subtray__back" id="errl-browse-studio-back" aria-label="Back to Portal links">← Back</button>
        </div>
        <ul class="errl-browse-list errl-browse-list--subtray">
          ${STUDIO_SUBITEMS.map((sub) => {
            const subCurrent = normalizePath(sub.href) === currentPath;
            const subSearch = `${sub.label} ${sub.desc} ${sub.tag || ''} studio tools`.toLowerCase();
            return `
              <li class="errl-browse-item" data-search="${subSearch.replace(/"/g, '&quot;')}" data-studio-subitem="1">
                <a class="errl-browse-link${subCurrent ? ' is-current' : ''}" href="${sub.href}"${subCurrent ? ' aria-current="page"' : ''}>
                  <span class="errl-browse-link__row">
                    <span class="errl-browse-link__title">${sub.label}</span>
                  </span>
                  <span class="errl-browse-link__desc">${sub.desc}</span>
                </a>
              </li>
            `;
          }).join('')}
        </ul>
      </div>
    `
    : '';
  const pulseSlot = section.forumPulseSlot
    ? '<div class="errl-browse-pulse-slot" id="errl-browse-forum-pulse"></div>'
    : '';

  if (section.studioSubTray) {
    return `
      <section class="errl-browse-group ${section.themeClass || ''}" data-browse-group="1"${groupRolesAttr}>
        <h3 class="errl-browse-group__title">${section.title}</h3>
        <div class="errl-browse-portal-stage" id="errl-browse-portal-stage">
          <ul class="${listClass}">${itemsHtml}</ul>
          ${studioTrayHtml}
        </div>
        ${pulseSlot}
      </section>
    `;
  }

  return `
    <section class="errl-browse-group ${section.themeClass || ''}" data-browse-group="1"${groupRolesAttr}>
      <h3 class="errl-browse-group__title">${section.title}</h3>
      <ul class="${listClass}">${itemsHtml}</ul>
      ${pulseSlot}
    </section>
  `;
}

function buildDrawerMarkup(currentPath) {
  const sectionsHtml = BROWSE_SECTIONS.map((s) => renderSectionHtml(s, currentPath)).join('');
  const adminHtml = renderSectionHtml(ADMIN_SECTION, currentPath);

  return `
    <div class="errl-browse-drawer__scroller">
      <nav class="errl-browse-drawer__sheet" aria-label="Errl Portal directory">
        <div class="errl-browse-drawer__head">
          <div class="errl-browse-drawer__brand">
            <span class="errl-browse-drawer__kicker">Errl Ecosystem</span>
            <h2 class="errl-browse-drawer__title">Browse Portal</h2>
          </div>
          <button type="button" class="errl-browse-drawer__close" id="errl-browse-close" aria-label="Close browse menu" autofocus>✕</button>
        </div>
        <div class="errl-browse-drawer__search-wrap">
          <input
            type="search"
            class="errl-browse-drawer__search"
            id="errl-browse-filter"
            placeholder="Search tools, rooms, pages…"
            aria-label="Search Errl tools, rooms, and pages"
            autocomplete="off"
          />
          <div id="errl-browse-mini-account"></div>
        </div>
        <div class="errl-browse-drawer__body" id="errl-browse-groups">
          ${sectionsHtml}
          <p class="errl-browse-drawer__empty" id="errl-browse-empty" hidden>No matching Errl routes found.</p>
        </div>
        <div class="errl-browse-drawer__foot">
          <div id="errl-browse-admin-dock">${adminHtml}</div>
          <div id="errl-browse-style-wrap"></div>
        </div>
      </nav>
    </div>
  `;
}

export function mountBrowseDrawer() {
  if (typeof document === 'undefined') return;
  if (document.getElementById('errl-browse-drawer')) return;

  const nav = document.querySelector('.errl-header .errl-nav');
  if (!nav) return;

  // Clear any legacy inline section links so the header stays minimal (Browse + Account)
  nav.querySelectorAll(':scope > a.errl-bubble-btn').forEach((a) => a.remove());

  // 1. Browse button (carries the moving rainbow border)
  const openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.id = 'errl-browse-open';
  openBtn.className = 'errl-bubble-btn errl-browse-trigger';
  openBtn.setAttribute('aria-label', 'Browse all Errl pages');
  openBtn.setAttribute('aria-expanded', 'false');
  openBtn.setAttribute('aria-controls', 'errl-browse-drawer');
  openBtn.title = 'Browse all Errl pages, tools & forum rooms';
  openBtn.innerHTML = MENU_ICON_SVG + '<span class="errl-browse-trigger__label">Browse</span>';
  nav.appendChild(openBtn);

  // 2. Separate Account trigger button (anchored to its own mini popout)
  const accountBtn = document.createElement('button');
  accountBtn.type = 'button';
  accountBtn.id = 'errl-account-trigger';
  accountBtn.className = 'errl-bubble-btn errl-account-trigger';
  accountBtn.setAttribute('popovertarget', 'errl-account-popover');
  accountBtn.setAttribute('aria-controls', 'errl-account-popover');
  accountBtn.setAttribute('aria-expanded', 'false');
  nav.appendChild(accountBtn);

  // 3. Anchored Account Mini-Popout
  const accountPopover = document.createElement('div');
  accountPopover.id = 'errl-account-popover';
  accountPopover.className = 'errl-account-popover';
  accountPopover.setAttribute('popover', 'auto');
  accountPopover.setAttribute('role', 'dialog');
  accountPopover.setAttribute('aria-label', 'Errl Account');
  document.body.appendChild(accountPopover);

  const hasNativePopover = Object.hasOwn(HTMLElement.prototype, 'popover');
  function openAccountPopover() {
    if (hasNativePopover) {
      try {
        if (!accountPopover.matches(':popover-open')) accountPopover.showPopover();
      } catch (_) {}
    } else {
      accountPopover.classList.add('is-open');
      accountBtn.setAttribute('aria-expanded', 'true');
    }
  }
  function closeAccountPopover() {
    if (hasNativePopover) {
      try {
        if (accountPopover.matches(':popover-open')) accountPopover.hidePopover();
      } catch (_) {}
    } else {
      accountPopover.classList.remove('is-open');
      accountBtn.setAttribute('aria-expanded', 'false');
    }
  }

  if (hasNativePopover) {
    accountPopover.addEventListener('toggle', (ev) => {
      const isOpen = ev.newState === 'open';
      accountBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      if (isOpen) {
        const idInput = accountPopover.querySelector('#errl-browse-login-id');
        if (idInput) requestAnimationFrame(() => idInput.focus());
      }
    });
  } else {
    accountBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (accountPopover.classList.contains('is-open')) closeAccountPopover();
      else openAccountPopover();
    });
    document.addEventListener('click', (ev) => {
      if (accountPopover.classList.contains('is-open') && !accountPopover.contains(ev.target) && !accountBtn.contains(ev.target)) {
        closeAccountPopover();
      }
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && accountPopover.classList.contains('is-open')) {
        closeAccountPopover();
        accountBtn.focus();
      }
    });
  }

  // 4. Browse Mega-Drawer (<dialog>)
  const drawer = document.createElement('dialog');
  drawer.id = 'errl-browse-drawer';
  drawer.className = 'errl-browse-drawer';
  drawer.setAttribute('aria-label', 'Browse Errl Portal');
  drawer.innerHTML = buildDrawerMarkup(normalizePath(window.location.href));
  document.body.appendChild(drawer);

  const scroller = drawer.querySelector('.errl-browse-drawer__scroller');
  const sheet = drawer.querySelector('.errl-browse-drawer__sheet');
  const closeBtn = drawer.querySelector('#errl-browse-close');
  const filterInput = drawer.querySelector('#errl-browse-filter');
  const emptyEl = drawer.querySelector('#errl-browse-empty');
  const styleWrap = drawer.querySelector('#errl-browse-style-wrap');
  const miniAccountWrap = drawer.querySelector('#errl-browse-mini-account');
  if (!scroller || !sheet || !closeBtn) return;

  const bindMiniUserBtn = (user) => {
    const btn = miniAccountWrap?.querySelector('#errl-browse-mini-user-btn');
    if (!btn || !user?.username) return;
    btn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof window.errlShowUserCard === 'function') {
        window.errlShowUserCard(
          {
            username: user.username,
            colorIndex: user.usernameColorIndex ?? user.preferredUsernameColorIndex ?? null,
            role: user.role || 'user',
            avatarUrl: user.avatarUrl || null,
            moodText: user.profileMoodText || null,
            moodEmoji: user.profileMoodEmoji || null,
            showRole: true,
          },
          btn,
        );
      }
    });
  };

  // Render Account trigger + mini popout + drawer greeting + Display style footer initially & on live changes
  const initialSnap = getCachedSessionSnapshot();
  renderAccountTrigger(initialSnap?.user || null);
  renderAccountPopover(accountPopover, initialSnap);
  if (miniAccountWrap) {
    miniAccountWrap.innerHTML = buildMiniGreetingHtml(initialSnap?.user || null);
    bindMiniUserBtn(initialSnap?.user || null);
  }
  renderDisplayStyleFooter(styleWrap);

  window.addEventListener('errl:session-changed', (ev) => {
    const snap = ev.detail || getCachedSessionSnapshot();
    renderAccountTrigger(snap?.user || null);
    renderAccountPopover(accountPopover, snap);
    if (miniAccountWrap) {
      miniAccountWrap.innerHTML = buildMiniGreetingHtml(snap?.user || null);
      bindMiniUserBtn(snap?.user || null);
    }
  });
  window.addEventListener('errl:ui-prefs-changed', () => {
    renderDisplayStyleFooter(styleWrap);
  });

  const supportsScrollTimeline =
    typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('animation-timeline: scroll()');
  const supportsInitialTarget =
    typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('scroll-initial-target', 'nearest');

  if (!supportsScrollTimeline) {
    scroller.addEventListener(
      'scroll',
      () => {
        const w = sheet.offsetWidth || 1;
        const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / w));
        drawer.style.setProperty('--drawer-backdrop', String(ratio));
      },
      { passive: true },
    );
  }

  let isClosing = false;
  let lastClosedAt = 0;

  // Tiny RGB half-circle left-edge tab (hover for ~750ms or click to open Browse)
  const edgeTab = document.createElement('button');
  edgeTab.type = 'button';
  edgeTab.id = 'errl-browse-edge-tab';
  edgeTab.className = 'errl-browse-edge-tab';
  edgeTab.setAttribute('aria-label', 'Open browse menu');
  edgeTab.title = 'Hover or click to open Browse';
  document.body.appendChild(edgeTab);

  let dwellTimer = null;
  function cancelDwell() {
    if (dwellTimer) {
      window.clearTimeout(dwellTimer);
      dwellTimer = null;
    }
    edgeTab.classList.remove('is-dwelling');
  }
  function startDwell() {
    if (drawer.open || isClosing || dwellTimer) return;
    if (Date.now() - lastClosedAt < 900) return;
    edgeTab.classList.add('is-dwelling');
    dwellTimer = window.setTimeout(() => {
      dwellTimer = null;
      edgeTab.classList.remove('is-dwelling');
      if (!drawer.open && !isClosing) {
        openDrawer();
      }
    }, 750);
  }

  edgeTab.addEventListener('click', () => {
    cancelDwell();
    openDrawer();
  });
  edgeTab.addEventListener('pointerenter', startDwell);
  edgeTab.addEventListener('pointerleave', cancelDwell);

  if (window.matchMedia?.('(pointer: fine)').matches) {
    document.addEventListener(
      'pointermove',
      (ev) => {
        if (ev.pointerType !== 'mouse' || drawer.open || isClosing) {
          cancelDwell();
          return;
        }
        if (ev.clientX <= 6) {
          startDwell();
        } else if (ev.clientX > 26 && !edgeTab.matches(':hover')) {
          cancelDwell();
        }
      },
      { passive: true },
    );
    document.addEventListener('pointerleave', cancelDwell);
  }

  function preventOutsideScroll(ev) {
    if (!drawer.open) return;
    if (!sheet.contains(ev.target)) {
      ev.preventDefault();
    }
  }

  async function openDrawer() {
    if (drawer.open) return;
    cancelDwell();
    closeAccountPopover();
    syncRoleGatedDrawerItems(getCachedSessionSnapshot()?.user || null);
    isClosing = false;
    document.documentElement.classList.add('errl-browse-open');
    edgeTab.classList.add('is-hidden');
    drawer.showModal();
    drawer.addEventListener('wheel', preventOutsideScroll, { passive: false });
    drawer.addEventListener('touchmove', preventOutsideScroll, { passive: false });

    if (!supportsInitialTarget) {
      scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'instant' });
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }

    scroller.scrollTo({ left: 0, behavior: 'auto' });
    if (!supportsScrollTimeline) {
      drawer.style.setProperty('--drawer-backdrop', '1');
    }
  }

  function closeDrawer() {
    if (!drawer.open || isClosing) return;
    isClosing = true;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      finishClose();
      return;
    }
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
  }

  function finishClose() {
    if (drawer.open) drawer.close();
    isClosing = false;
    lastClosedAt = Date.now();
    document.documentElement.classList.remove('errl-browse-open');
    edgeTab.classList.remove('is-hidden');
    drawer.removeEventListener('wheel', preventOutsideScroll);
    drawer.removeEventListener('touchmove', preventOutsideScroll);
    openBtn.setAttribute('aria-expanded', 'false');
    if (!supportsScrollTimeline) {
      drawer.style.setProperty('--drawer-backdrop', '0');
    }
  }

  const visibleThreshold = 1 / Math.max(window.innerWidth || 1000, 320);
  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1];
      if (!entry || !drawer.open) return;
      if (entry.intersectionRatio < visibleThreshold) {
        finishClose();
      } else if (entry.intersectionRatio >= 0.99) {
        isClosing = false;
        openBtn.setAttribute('aria-expanded', 'true');
      }
    },
    { root: drawer, threshold: [visibleThreshold, 0.99, 1] },
  );
  observer.observe(sheet);

  openBtn.addEventListener('click', openDrawer);
  closeBtn.addEventListener('click', closeDrawer);

  try {
    window.errlOpenBrowseDrawer = openDrawer;
    window.errlOpenAccountPopover = openAccountPopover;
  } catch (_) {}

  drawer.addEventListener('click', (event) => {
    if (!sheet.contains(event.target)) {
      closeDrawer();
    }
  });

  drawer.addEventListener('cancel', (event) => {
    if (event.cancelable) {
      event.preventDefault();
      closeDrawer();
    } else {
      openBtn.setAttribute('aria-expanded', 'false');
    }
  });

  const studioToggle = drawer.querySelector('#errl-browse-studio-toggle');
  const studioStage = drawer.querySelector('#errl-browse-portal-stage');
  const studioTray = drawer.querySelector('#errl-browse-studio-tray');
  const studioBack = drawer.querySelector('#errl-browse-studio-back');
  let studioManuallyOpen = false;

  function setStudioOpen(nextOpen) {
    if (!studioStage || !studioTray || !studioToggle) return;
    studioStage.classList.toggle('is-studio-open', nextOpen);
    studioTray.setAttribute('aria-hidden', nextOpen ? 'false' : 'true');
    studioTray.inert = !nextOpen;
    studioToggle.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
  }
  if (studioTray) studioTray.inert = true;

  if (studioToggle && studioTray) {
    studioToggle.addEventListener('click', () => {
      studioManuallyOpen = !studioStage.classList.contains('is-studio-open');
      setStudioOpen(studioManuallyOpen);
      if (studioManuallyOpen && studioBack) {
        studioBack.focus({ preventScroll: true });
      }
    });
  }
  if (studioBack && studioToggle) {
    studioBack.addEventListener('click', () => {
      studioManuallyOpen = false;
      setStudioOpen(false);
      studioToggle.focus({ preventScroll: true });
    });
  }

  if (filterInput) {
    filterInput.addEventListener('input', () => {
      const q = filterInput.value.trim().toLowerCase();
      let visibleTotal = 0;
      drawer.querySelectorAll('[data-browse-group="1"]').forEach((group) => {
        let groupVisible = 0;
        group.querySelectorAll('.errl-browse-item').forEach((li) => {
          if (li.dataset.roleBlocked === '1') {
            li.hidden = true;
            return;
          }
          const hay = li.getAttribute('data-search') || '';
          const match = !q || hay.includes(q);
          li.hidden = !match;
          if (match) {
            groupVisible += 1;
            visibleTotal += 1;
          }
        });
        group.hidden = groupVisible === 0;
      });
      if (studioStage && studioTray && studioToggle) {
        if (q) {
          const anySubVisible = Array.from(studioTray.querySelectorAll('[data-studio-subitem="1"]')).some((li) => !li.hidden);
          setStudioOpen(anySubVisible);
        } else {
          setStudioOpen(studioManuallyOpen);
        }
      }
      drawer.querySelectorAll('.errl-browse-pulse').forEach((pulseBlock) => {
        const anyPulseVisible = Array.from(pulseBlock.querySelectorAll('.errl-browse-item')).some((li) => !li.hidden);
        pulseBlock.hidden = !anyPulseVisible;
      });
      const updatesBox = drawer.querySelector('.errl-browse-updates');
      if (updatesBox) updatesBox.hidden = Boolean(q);
      if (emptyEl) emptyEl.hidden = visibleTotal > 0;
    });
  }

  const syncRoleGatedDrawerItems = (user) => {
    const role = String(user?.role || '').toLowerCase();
    drawer.querySelectorAll('.errl-browse-item[data-roles]').forEach((li) => {
      const allowed = String(li.getAttribute('data-roles') || '').split(',').map((r) => r.trim().toLowerCase()).filter(Boolean);
      const ok = Boolean(role && allowed.includes(role));
      li.dataset.roleBlocked = ok ? '0' : '1';
      li.hidden = !ok;
    });
    drawer.querySelectorAll('[data-browse-group="1"]').forEach((group) => {
      const groupRolesAttr = group.getAttribute('data-roles');
      if (groupRolesAttr) {
        const allowed = groupRolesAttr.split(',').map((r) => r.trim().toLowerCase()).filter(Boolean);
        const groupAllowed = Boolean(role && allowed.includes(role));
        group.dataset.roleBlocked = groupAllowed ? '0' : '1';
        if (!groupAllowed) {
          group.hidden = true;
          return;
        }
      }
      const anyVisible = Array.from(group.querySelectorAll('.errl-browse-item')).some((li) => !li.hidden);
      group.hidden = !anyVisible;
    });
  };
  syncRoleGatedDrawerItems(getCachedSessionSnapshot()?.user || null);
  window.addEventListener('errl:session-changed', (ev) => {
    syncRoleGatedDrawerItems(ev?.detail?.user || null);
  });
}
