/**
 * Errl Phone Profile Strip, Cloud Sync & Forum Avatar Bridge (landing page `/`).
 * Non-blocking, offline-safe, zero impact on WebGL dormancy.
 */

import {
  fetchPortalState,
  getCachedSessionSnapshot,
  getForumLoginUrl,
  getForumOrigin,
  getSession,
  loginWithPassword,
  logout,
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

const SETTINGS_KEY = 'errl_portal_settings_v1';
const RB_SCORES_KEY = 'errl_rb_score_state_v3';

let trayOpen = false;
let syncMessage = '';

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
  const prefs = readStoredUiPrefs();
  const forumOrigin = getForumOrigin();
  const mode = Number.isInteger(prefs?.colorMode) ? prefs.colorMode : 0;
  const borderColor = prefs?.borderColor || '#34e1ff';
  const invert = Boolean(prefs?.invertColors);

  const vibeRowHtml = `
    <div class="phone-profile__vibe">
      <span class="phone-profile__vibe-label">Vibe</span>
      <div class="phone-profile__vibe-pills">
        <button type="button" class="phone-profile__chip${mode === 0 ? ' is-active' : ''}" data-phone-color-mode="0">Rainbow</button>
        <button type="button" class="phone-profile__chip${mode === 1 ? ' is-active' : ''}" data-phone-color-mode="1">Mono</button>
        <button type="button" class="phone-profile__chip${mode === 2 ? ' is-active' : ''}" data-phone-color-mode="2">Neon</button>
        <input type="color" class="phone-profile__color-input" id="phoneProfileNeonColor" value="${escapeHtml(borderColor)}" aria-label="Custom neon color"${mode !== 2 ? ' hidden' : ''} />
        <button type="button" class="phone-profile__chip${invert ? ' is-active' : ''}" data-phone-invert="1">Invert</button>
      </div>
    </div>
  `;

  if (user && user.username) {
    const handleColor = getUsernameColorHex(
      user.username,
      user.usernameColorIndex ?? user.preferredUsernameColorIndex ?? null,
    );
    const roleMeta = getRoleMeta(user.role);
    const moodTheme = getMoodTheme(user.profileMoodText || '');
    const avatarSrc = sanitizeForumUrl(user.avatarUrl, '');
    const initial = String(user.username).charAt(0).toUpperCase() || 'E';
    const unread = Number(user.unreadNotifications || 0);
    const profileHref = `${forumOrigin}/profile/${encodeURIComponent(user.username)}`;
    const moodChip = user.profileMoodEmoji || user.profileMoodText
      ? `<span class="phone-profile__mood" style="color:${escapeHtml(moodTheme.accent)}">${escapeHtml(user.profileMoodEmoji || '✨')}</span>`
      : '';

    container.innerHTML = `
      <button type="button" class="phone-profile__bar" id="phoneProfileToggle" aria-expanded="${trayOpen ? 'true' : 'false'}" aria-controls="phoneProfileTray">
        <span class="phone-profile__avatar-ring" style="background:${escapeHtml(moodTheme.gradient)}">
          ${
            avatarSrc
              ? `<img class="phone-profile__avatar" src="${escapeHtml(avatarSrc)}" alt="" width="18" height="18" />`
              : `<span class="phone-profile__avatar-fallback">${escapeHtml(initial)}</span>`
          }
        </span>
        <span class="phone-profile__handle" style="color:${escapeHtml(handleColor)}">@${escapeHtml(user.username)}</span>
        ${moodChip}
        ${unread > 0 ? `<span class="phone-profile__badge">${unread > 99 ? '99+' : unread}</span>` : ''}
        <span class="phone-profile__chev" aria-hidden="true">${trayOpen ? '▴' : '▾'}</span>
      </button>
      <div class="phone-profile__tray" id="phoneProfileTray"${trayOpen ? '' : ' hidden'}>
        <div class="phone-profile__meta-row">
          <span class="phone-profile__role" style="color:${escapeHtml(roleMeta.color)};border-color:${escapeHtml(roleMeta.color)}55">${escapeHtml(roleMeta.label)}</span>
          <a class="phone-profile__link" href="${escapeHtml(profileHref)}">Profile ↗</a>
          <a class="phone-profile__link" href="${escapeHtml(forumOrigin)}/feed">Forum ↗</a>
          <button type="button" class="phone-profile__link" id="phoneProfileSignout">Sign out</button>
        </div>
        <div class="phone-profile__actions">
          <button type="button" class="phone-profile__chip phone-profile__chip--primary" id="phoneSyncPush" title="Save Phone presets &amp; Rising Bubbles scores to your Errl account">Sync Up</button>
          <button type="button" class="phone-profile__chip" id="phoneSyncPull" title="Restore saved Phone presets &amp; scores from your Errl account">Pull Cloud</button>
          <button type="button" class="phone-profile__chip" id="phoneWearAvatar" title="Apply your Forum avatar face onto your full Home Errl">Wear Forum Face</button>
          <button type="button" class="phone-profile__chip" id="phoneSaveAvatar" title="Extract your Home Errl's face and set it as your Forum avatar">Set Forum Avatar</button>
        </div>
        ${vibeRowHtml}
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

    container.querySelector('#phoneProfileSignout')?.addEventListener('click', async () => {
      setStatus('Signing out…');
      await logout();
    });

    container.querySelector('#phoneSyncPush')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      setStatus('Syncing presets & scores…');
      const settings = safeReadJsonStorage(SETTINGS_KEY);
      const rbScores = safeReadJsonStorage(RB_SCORES_KEY);
      const res = await savePortalState({ settings, rbScores });
      btn.disabled = false;
      setStatus(res.ok ? 'Synced to Errl Cloud ✓' : (res.error || 'Sync failed.'));
    });

    container.querySelector('#phoneSyncPull')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      setStatus('Pulling cloud state…');
      const res = await fetchPortalState();
      btn.disabled = false;
      if (!res.ok) {
        setStatus(res.error || 'Unable to load cloud state.');
        return;
      }
      if (!res.settings && !res.rbScores) {
        setStatus('No cloud backup saved yet. Tap Sync Up first.');
        return;
      }
      try {
        if (res.settings) window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(res.settings));
        if (res.rbScores) window.localStorage.setItem(RB_SCORES_KEY, JSON.stringify(res.rbScores));
        setStatus('Cloud state restored ✓ Reloading…');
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
          setStatus('Wearing your Forum avatar face on Home Errl ✓');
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
    const loginUrl = getForumLoginUrl('login');

    container.innerHTML = `
      <button type="button" class="phone-profile__bar" id="phoneProfileToggle" aria-expanded="${trayOpen ? 'true' : 'false'}" aria-controls="phoneProfileTray">
        <span class="phone-profile__guest-dot" aria-hidden="true"></span>
        <span class="phone-profile__guest-label">Errl Account · Sign in</span>
        <span class="phone-profile__chev" aria-hidden="true">${trayOpen ? '▴' : '▾'}</span>
      </button>
      <div class="phone-profile__tray" id="phoneProfileTray"${trayOpen ? '' : ' hidden'}>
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
            <a class="phone-profile__chip" href="${escapeHtml(signupUrl)}">Join ↗</a>
            <a class="phone-profile__chip" href="${escapeHtml(loginUrl)}">Forum ↗</a>
          </div>
          <p class="phone-profile__status" id="phoneLoginStatus" role="alert" hidden></p>
        </form>
        ${vibeRowHtml}
      </div>
    `;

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

  // Wire synced Vibe controls
  container.querySelectorAll('[data-phone-color-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = Number(btn.getAttribute('data-phone-color-mode'));
      const cur = readStoredUiPrefs();
      updateUiPrefs({ colorMode: nextMode, borderColor: cur.borderColor });
    });
  });

  const colorInput = container.querySelector('#phoneProfileNeonColor');
  if (colorInput) {
    colorInput.addEventListener('input', () => {
      updateUiPrefs({ colorMode: 2, borderColor: colorInput.value });
    });
  }

  container.querySelector('[data-phone-invert="1"]')?.addEventListener('click', () => {
    const cur = readStoredUiPrefs();
    updateUiPrefs({ invertColors: !cur.invertColors });
  });
}

function initPhoneAccountBridge() {
  const container = document.getElementById('phone-profile-strip');
  if (!container) return;

  renderPhoneProfileStrip(container, getCachedSessionSnapshot());

  window.addEventListener('errl:session-changed', (ev) => {
    renderPhoneProfileStrip(container, ev.detail || getCachedSessionSnapshot());
  });

  window.addEventListener('errl:ui-prefs-changed', () => {
    renderPhoneProfileStrip(container, getCachedSessionSnapshot());
  });

  getSession();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPhoneAccountBridge, { once: true });
} else {
  initPhoneAccountBridge();
}
