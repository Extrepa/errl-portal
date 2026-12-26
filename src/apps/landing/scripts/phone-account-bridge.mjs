/**
 * Errl Phone Profile Strip, Cloud Sync & Forum Avatar Bridge (landing page `/`).
 * Non-blocking, offline-safe, zero impact on WebGL dormancy.
 */

import {
  fetchPortalState,
  getCachedSessionSnapshot,
  getForumGoogleAuthUrl,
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
let infoOpen = false;
let syncMessage = '';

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
        ${
          avatarSrc
            ? `<img class="phone-profile__avatar phone-profile__avatar--bare" src="${escapeHtml(avatarSrc)}" alt="" width="20" height="20" />`
            : `<span class="phone-profile__avatar-ring" style="background:${escapeHtml(moodTheme.gradient)}"><span class="phone-profile__avatar-fallback">${escapeHtml(initial)}</span></span>`
        }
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
          <span class="phone-profile__cloud-tools" role="group" aria-label="Cloud backup">
            <button type="button" class="phone-profile__icon-btn phone-profile__icon-btn--primary" id="phoneSyncPush" aria-label="Back up settings to cloud" title="Back up: This browser → your Errl account (saves phone settings &amp; Rising Bubbles scores)">${CLOUD_UP_SVG}</button>
            <button type="button" class="phone-profile__icon-btn" id="phoneSyncPull" aria-label="Restore settings from cloud" title="Restore: Your Errl account → this browser (replaces current phone settings &amp; reloads)">${CLOUD_DOWN_SVG}</button>
            <button type="button" class="phone-profile__icon-btn phone-profile__icon-btn--info${infoOpen ? ' is-active' : ''}" id="phoneProfileInfoToggle" aria-expanded="${infoOpen ? 'true' : 'false'}" aria-controls="phoneProfileInfo" aria-label="About cloud backup and avatar sync" title="What do these icons do?">?</button>
          </span>
        </div>
        <div class="phone-profile__actions" role="group" aria-label="Edit &amp; sync your looks">
          <a class="phone-profile__chip" href="/errl-designer/" title="Open Errl Designer for your full-body Errl and face avatar">Edit Errl</a>
          <a class="phone-profile__chip" href="${escapeHtml(forumOrigin)}/account?tab=profile&amp;subtab=avatar" title="Open the Forum avatar editor (the face shown next to your posts)">Forum Avatar ↗</a>
          <button type="button" class="phone-profile__chip" id="phoneWearAvatar" title="Copy your Forum avatar face onto the big Errl on this page (body colors stay the same)">Face → Errl</button>
          <button type="button" class="phone-profile__chip" id="phoneSaveAvatar" title="Copy this Errl's face up to the Forum as your avatar">Errl → Forum</button>
        </div>
        <div class="phone-profile__info-box" id="phoneProfileInfo"${infoOpen ? '' : ' hidden'}>
          <span><strong>☁↑ Back up</strong> saves this browser's Phone presets &amp; scores to your account. <strong>☁↓ Restore</strong> loads them onto a new device. <strong>Face → Errl</strong> / <strong>Errl → Forum</strong> copies just the face between your Home Errl and Forum avatar.</span>
        </div>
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

    container.querySelector('#phoneProfileInfoToggle')?.addEventListener('click', () => {
      infoOpen = !infoOpen;
      const box = container.querySelector('#phoneProfileInfo');
      const btn = container.querySelector('#phoneProfileInfoToggle');
      if (box) box.hidden = !infoOpen;
      if (btn) {
        btn.classList.toggle('is-active', infoOpen);
        btn.setAttribute('aria-expanded', infoOpen ? 'true' : 'false');
      }
    });

    container.querySelector('#phoneSyncPush')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      setStatus('Backing up presets & scores…');
      const settings = safeReadJsonStorage(SETTINGS_KEY);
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
      <button type="button" class="phone-profile__bar" id="phoneProfileToggle" aria-expanded="${trayOpen ? 'true' : 'false'}" aria-controls="phoneProfileTray">
        ${ERRL_GUEST_ICON_SVG}
        <span class="phone-profile__guest-label">Errl Account · Sign in</span>
        <span class="phone-profile__chev" aria-hidden="true">${trayOpen ? '▴' : '▾'}</span>
      </button>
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

  getSession();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPhoneAccountBridge, { once: true });
} else {
  initPhoneAccountBridge();
}
