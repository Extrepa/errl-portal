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
  applyUiPrefsToDocument,
  clearNotifications,
  clearStoredUiPrefs,
  deleteNotification,
  fetchNotifications,
  getCachedSessionSnapshot,
  getForumGoogleAuthUrl,
  getForumLoginUrl,
  getForumOrigin,
  loginWithPassword,
  logout,
  markNotificationRead,
  previewUiPrefsToDocument,
  readStoredUiPrefs,
  sanitizeForumUrl,
  updateUiPrefs,
} from './errl-session.mjs';
import { getMoodTheme, getRoleMeta, getUsernameColorHex } from './errl-mood-themes.mjs';
import { PORTAL_CHANGELOG } from '../content/portal-changelog.mjs';
import {
  BACKDROPS,
  BUBBLE_FINISHES,
  BUBBLE_FORMS,
  DEFAULT_BUBBLE_LAB_CONFIG,
  FILL_STYLES,
  LAB_INTERACTION_MODES,
  PALETTES,
  PALETTE_IDS,
  deserializeCompactBubbleLab,
  normalizeBubbleLabConfig,
  serializeCompactBubbleLab,
} from '../../apps/landing/scripts/landing/bubble-lab-config.js';
import {
  BORDER_FX_MODES,
  BORDER_FX_TARGETS,
  SNAKE_TARGETS,
  VALID_SNAKE_GROWTH_MODES,
  isPortalAudioMicActive,
  readPortalBorderFx,
  togglePortalAudioMic,
  writePortalBorderFx,
} from './portal-border-fx-host.mjs';
import { openSpotABug } from './portal-spot-a-bug.mjs';

const STUDIO_SUBITEMS = [
  { label: 'Studio Hub', desc: 'Browse all interactive tools, customizers & retro toys', href: '/studio/', tag: 'studio hub tools create' },
  { label: 'Errl Designer', desc: 'Full-body & face avatar studio with live preview & Forum sync', href: '/errl-designer/', tag: 'errl designer pin face color svg paint customizer avatar merch' },
  { label: 'Bubble Blitz', desc: 'Neon bubble shooter toy (former hidden Forum Easter egg)', href: '/studio/bubble-blitz/', tag: 'bubble blitz shooter easter egg toy physics neon' },
  { label: 'LimeWire', desc: 'Retro 2000s Windows XP & LimeWire PRO desktop toy', href: '/studio/limewire-simulator/', tag: 'retro music nostalgia limewire simulator xp' },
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
      { label: 'Forum Home', desc: 'All forum categories & topics', href: 'https://forum.errl.wtf/?home=1', external: true, tag: 'forum home directory rooms explore' },
      { label: 'Forum Feed', desc: 'Latest posts & live activity', href: 'https://forum.errl.wtf/feed', external: true, tag: 'community forum feed' },
    ],
    foldTitle: 'Forum Rooms',
    foldItems: [
      { label: 'Announcements', href: 'https://forum.errl.wtf/announcements', external: true, tag: 'announcements updates news' },
      { label: 'Art & Nostalgia', href: 'https://forum.errl.wtf/art-nostalgia', external: true, tag: 'art nostalgia showcase retro' },
      { label: 'Bugs & Rants', href: 'https://forum.errl.wtf/bugs-rant', external: true, tag: 'bugs rants glitches' },
      { label: 'Development', href: 'https://forum.errl.wtf/devlog', external: true, tag: 'development devlog builds' },
      { label: 'Events', href: 'https://forum.errl.wtf/events', external: true, tag: 'events calendar rsvp meetups' },
      { label: 'General', href: 'https://forum.errl.wtf/lobby', external: true, tag: 'general lobby chat' },
      { label: 'Lore & Memories', href: 'https://forum.errl.wtf/lore-memories', external: true, tag: 'lore memories story' },
      { label: 'Music', href: 'https://forum.errl.wtf/music', external: true, tag: 'music boombox soundcloud' },
      { label: 'Nomads', href: 'https://forum.errl.wtf/nomads', external: true, tag: 'nomads vault private secret', roles: ['admin', 'drip_nomad'] },
      { label: 'Projects', href: 'https://forum.errl.wtf/projects', external: true, tag: 'projects builds prototypes' },
      { label: 'Shitposts', href: 'https://forum.errl.wtf/shitposts', external: true, tag: 'shitposts memes' },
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

const QUICK_THEME_PRESETS = [
  { id: 'rainbow', label: 'Errl Rainbow', colorMode: 0, borderColor: '#34e1ff', invertColors: false, bar: 'linear-gradient(90deg,#34e1ff,#ff34f5,#f5ffb7,#00f5a0)' },
  { id: 'mono', label: 'Calm Mono', colorMode: 1, borderColor: '#e5eef7', invertColors: false, bar: 'linear-gradient(90deg,#e5eef7,#9aa5b4,#e5eef7)' },
  { id: 'cyber-cyan', label: 'Cyber Cyan', colorMode: 2, borderColor: '#34e1ff', invertColors: false, bar: 'linear-gradient(90deg,#00d9ff,#34e1ff,#9bf3ff)' },
  { id: 'ultraviolet', label: 'Ultraviolet', colorMode: 2, borderColor: '#b76cff', invertColors: false, bar: 'linear-gradient(90deg,#7c3aed,#b76cff,#e879f9)' },
  { id: 'acid-lime', label: 'Acid Lime', colorMode: 2, borderColor: '#00f5a0', invertColors: false, bar: 'linear-gradient(90deg,#00f5a0,#a3e635,#34e1ff)' },
  { id: 'sunset-ember', label: 'Sunset Ember', colorMode: 2, borderColor: '#ff7a3d', invertColors: false, bar: 'linear-gradient(90deg,#ff4d4d,#ff7a3d,#fbbf24)' },
  { id: 'inverted-light', label: 'Inverted Light', colorMode: 0, borderColor: '#34e1ff', invertColors: true, bar: 'linear-gradient(90deg,#e2e8f0,#34e1ff,#ff34f5)' },
];

let stylePanelOpen = false;
let inlineStyleOpen = false;
let stylePopoutTab = 'basic'; // 'basic' | 'advanced'
let stylePopoutCollapsed = false;
let stylePopoutPos = null;
let drawerPreviewActive = false;
let bubblesFoldOpen = false;
let snakeFoldOpen = false;
let bfxFoldOpen = false;
let portalMicError = '';
let styleControlsUnlocked = false;
let basicDraft = null;
let basicSaving = false;
let basicSavedFlash = null; // null | 'account' | 'guest'
let basicSavedTimer = null;

const PORTAL_STYLE_PRESETS_KEY = 'errl_portal_style_presets_v1';
const MAX_PORTAL_STYLE_PRESETS = 20;
let selectedStylePresetId = '';
let presetSaveFormOpen = false;
let presetNotice = '';
let presetNoticeTimer = null;

function readPortalStylePresets() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PORTAL_STYLE_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item === 'object' && typeof item.id === 'string' && typeof item.name === 'string' && item.snapshot && typeof item.snapshot === 'object')
      .slice(0, MAX_PORTAL_STYLE_PRESETS);
  } catch (_) {
    return [];
  }
}

function writePortalStylePresets(list) {
  const next = Array.isArray(list) ? list.slice(0, MAX_PORTAL_STYLE_PRESETS) : [];
  try {
    window.localStorage.setItem(PORTAL_STYLE_PRESETS_KEY, JSON.stringify(next));
  } catch (_) {}
  return next;
}

function savePortalStylePreset(rawName, snapshot) {
  const name = String(rawName || '').trim().slice(0, 32);
  if (!name || !snapshot || typeof snapshot !== 'object') {
    return { ok: false, error: 'Enter a preset name.', presets: readPortalStylePresets(), preset: null };
  }
  const current = readPortalStylePresets();
  const norm = name.toLowerCase();
  const existingIdx = current.findIndex((p) => p.name.toLowerCase() === norm);
  const now = Date.now();
  const cleanSnap = {
    colorMode: Number(snapshot.colorMode ?? 0),
    borderColor: typeof snapshot.borderColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(snapshot.borderColor) ? snapshot.borderColor : '#34e1ff',
    invertColors: Boolean(snapshot.invertColors),
    borderFx: snapshot.borderFx && typeof snapshot.borderFx === 'object' ? { ...snapshot.borderFx } : null,
    bubblesEnabled: snapshot.bubblesEnabled !== undefined ? Boolean(snapshot.bubblesEnabled) : true,
    bubbleLab: snapshot.bubbleLab && typeof snapshot.bubbleLab === 'object' ? { ...snapshot.bubbleLab } : null,
  };
  let saved;
  let next;
  if (existingIdx >= 0) {
    saved = { ...current[existingIdx], name, snapshot: cleanSnap, updatedAt: now };
    next = [...current];
    next[existingIdx] = saved;
  } else {
    const id = (typeof crypto !== 'undefined' && crypto?.randomUUID)
      ? crypto.randomUUID()
      : `preset-${now}-${Math.random().toString(36).slice(2, 7)}`;
    saved = { id, name, snapshot: cleanSnap, createdAt: now, updatedAt: now };
    next = [saved, ...current].slice(0, MAX_PORTAL_STYLE_PRESETS);
  }
  return { ok: true, preset: saved, presets: writePortalStylePresets(next) };
}

function deletePortalStylePreset(id) {
  if (!id) return readPortalStylePresets();
  return writePortalStylePresets(readPortalStylePresets().filter((p) => p.id !== id));
}

function flashPresetNotice(msg, rerender) {
  presetNotice = msg;
  if (presetNoticeTimer) {
    clearTimeout(presetNoticeTimer);
    presetNoticeTimer = null;
  }
  presetNoticeTimer = setTimeout(() => {
    presetNoticeTimer = null;
    presetNotice = '';
    if (typeof rerender === 'function') rerender();
  }, 2600);
}

function buildBasicPresetsHtml(isSignedIn, selectId = 'errl-style-preset-select') {
  if (!isSignedIn) {
    return `
      <div class="errl-style-presets-upsell">
        <div class="errl-style-presets-upsell__row">
          <span class="errl-style-presets-upsell__title">Want multiple saved presets?</span>
          <a class="errl-style-presets-upsell__link" href="${escapeHtml(getForumLoginUrl())}">Sign in</a>
        </div>
        <p class="errl-style-presets-upsell__note">Save your look locally now, or create an account to save &amp; switch multiple presets.</p>
      </div>`;
  }
  const presets = readPortalStylePresets();
  const validSelected = presets.some((p) => p.id === selectedStylePresetId) ? selectedStylePresetId : '';
  const options = [
    { value: '', label: presets.length > 0 ? 'Saved presets…' : 'No saved presets yet' },
    ...presets.map((p) => ({ value: p.id, label: p.name })),
  ];
  return `
    <div class="errl-style-presets" data-errl-presets-box>
      <div class="errl-browse-style__sublabel">My presets</div>
      <div class="errl-style-presets__bar">
        ${buildCustomSelectHtml(selectId, 'Saved presets', validSelected, options)}
        <button type="button" class="errl-style-presets__btn" data-errl-preset-toggle>+ Preset</button>
        ${validSelected ? '<button type="button" class="errl-style-presets__btn errl-style-presets__btn--danger" data-errl-preset-delete title="Delete selected preset">Delete</button>' : ''}
      </div>
      ${presetSaveFormOpen ? `
        <form class="errl-style-presets__form" data-errl-preset-form>
          <input type="text" class="errl-style-presets__input" maxlength="32" placeholder="Name this preset…" aria-label="Preset name" data-errl-preset-name />
          <button type="submit" class="errl-basic-save-btn" data-errl-preset-submit>Save</button>
          <button type="button" class="errl-basic-discard-btn" data-errl-preset-cancel>Cancel</button>
        </form>
      ` : ''}
      ${presetNotice ? `<div class="errl-style-presets__notice" role="status">${escapeHtml(presetNotice)}</div>` : ''}
    </div>`;
}

function getSavedBasicPrefs() {
  const user = getCachedSessionSnapshot()?.user || null;
  const stored = readStoredUiPrefs();
  if (user?.id) {
    const rawMode = user.uiColorMode ?? stored.colorMode ?? 0;
    const colorMode = Number.isInteger(Number(rawMode)) && Number(rawMode) >= 0 && Number(rawMode) <= 2 ? Number(rawMode) : 0;
    const rawBorder = user.uiBorderColor || stored.borderColor || '#34e1ff';
    const borderColor = typeof rawBorder === 'string' && /^#[0-9A-Fa-f]{6}$/.test(rawBorder) ? rawBorder : '#34e1ff';
    const invertColors = user.uiInvertColors !== undefined ? Boolean(user.uiInvertColors) : Boolean(stored.invertColors);
    return { colorMode, borderColor, invertColors, loreEnabled: Boolean(user.uiLoreEnabled ?? stored.loreEnabled) };
  }
  return {
    colorMode: Number.isInteger(Number(stored.colorMode)) ? Number(stored.colorMode) : 0,
    borderColor: typeof stored.borderColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(stored.borderColor) ? stored.borderColor : '#34e1ff',
    invertColors: Boolean(stored.invertColors),
    loreEnabled: Boolean(stored.loreEnabled),
  };
}

function isBasicDirty(draft, saved) {
  if (!draft || !saved) return false;
  return (
    Number(draft.colorMode ?? 0) !== Number(saved.colorMode ?? 0) ||
    String(draft.borderColor || '#34e1ff').toLowerCase() !== String(saved.borderColor || '#34e1ff').toLowerCase() ||
    Boolean(draft.invertColors) !== Boolean(saved.invertColors)
  );
}

function buildBasicSaveBarHtml(dirty, savedFlashMode, saving) {
  if (savedFlashMode === 'account' && !dirty) {
    return `<div class="errl-basic-save-bar errl-basic-save-bar--saved" role="status"><span class="errl-basic-save-bar__msg">Saved to your account ✓</span></div>`;
  }
  if (savedFlashMode === 'guest' && !dirty) {
    return `
      <div class="errl-basic-save-bar errl-basic-save-bar--saved errl-basic-save-bar--guest-upsell" role="status">
        <div class="errl-basic-save-bar__copy">
          <span class="errl-basic-save-bar__msg">Saved locally ✓</span>
          <span class="errl-basic-save-bar__sub">Sign in or make an account to save multiple presets &amp; sync across devices.</span>
        </div>
        <a class="errl-basic-save-btn" href="${escapeHtml(getForumLoginUrl())}">Sign in</a>
      </div>`;
  }
  if (!dirty) return '';
  return `
    <div class="errl-basic-save-bar" role="status">
      <span class="errl-basic-save-bar__msg">Unsaved preview</span>
      <div class="errl-basic-save-bar__btns">
        <button type="button" class="errl-basic-discard-btn" data-errl-basic-discard${saving ? ' disabled' : ''}>Discard</button>
        <button type="button" class="errl-basic-save-btn" data-errl-basic-save${saving ? ' disabled' : ''}>${saving ? 'Saving…' : 'Save'}</button>
      </div>
    </div>`;
}
const STATIC_STYLE_OPTIONS = [
  { value: 'mono', label: 'Monochrome' },
  { value: 'rainbow', label: 'Rainbow' },
  { value: 'neon', label: 'Neon' },
  { value: 'heat', label: 'Heat' },
  { value: 'cyan', label: 'Cyan' },
  { value: 'magenta', label: 'Magenta' },
  { value: 'color', label: 'Custom' },
];
const AUDIO_WAVE_SHAPES = [
  { value: 'sine', label: 'Sine' },
  { value: 'triangle', label: 'Triangle' },
  { value: 'sawtooth', label: 'Sawtooth' },
  { value: 'square', label: 'Square' },
  { value: 'pulse', label: 'Pulse' },
];
const AUDIO_WAVE_BANDS = [
  { value: 'bass', label: 'Bass (slow)' },
  { value: 'mid', label: 'Mid' },
  { value: 'treble', label: 'Treble (fast)' },
];
const AUDIO_WAVE_STYLES = [
  { value: 'rainbow', label: 'Rainbow' },
  { value: 'neon', label: 'Neon' },
  { value: 'heat', label: 'Heat' },
  { value: 'cyan', label: 'Cyan' },
  { value: 'magenta', label: 'Magenta' },
  { value: 'color', label: 'Custom' },
];
const MOBILE_SLIDER_LOCK_KEY = 'errl_mobile_slider_lock_v1';
const MOBILE_LOCK_QUERY = '(max-width: 640px), (pointer: coarse)';
const SNAKE_GROWTH_MODES = [
  { value: 'manual', label: 'Manual', title: 'Set a fixed tail length percentage' },
  { value: 'perSecond', label: 'Every Sec', title: 'Grows +1 step every second, resets each minute' },
  { value: 'perMinute', label: 'Every Min', title: 'Grows +1 step every minute, resets each hour' },
  { value: 'timeOfDay', label: '24h Clock', title: 'Mirrors progress through the 24-hour day' },
  { value: 'hyper60s', label: '60s Cycle', title: 'Smooth 60-second grow & speed burst' },
];
const SNAKE_HEAD_OPTIONS = [
  { value: 'auto', label: 'Auto (Avatar / Errl)' },
  { value: 'avatar', label: 'My Avatar' },
  { value: 'errl', label: 'Errl Face' },
  { value: 'both', label: 'Errl + Avatar' },
  { value: 'bubbles', label: 'Bubbles only' },
];
const SNAKE_POS_OPTIONS = [
  { value: 'rail', label: 'On Rail' },
  { value: 'inside', label: 'Inside' },
  { value: 'outside', label: 'Outside' },
];
const STYLE_FAB_ICON_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="9.2" cy="10" r="1.1" fill="currentColor" stroke="none"/><circle cx="14.2" cy="8.7" r="1.1" fill="currentColor" stroke="none"/><circle cx="16.2" cy="12.5" r="1.1" fill="currentColor" stroke="none"/><path d="M12 21a3 3 0 0 1-2.6-4.5c.7-1.2 2-1.5 3.1-1.5H15"/></svg>`;

function collapseFoldsForInlineStyle() {
  const root = document.getElementById('errl-browse-groups');
  if (!root) return;
  root.querySelectorAll('details.errl-browse-fold[open]').forEach((d) => {
    d.setAttribute('data-restore-open', '1');
    d.open = false;
  });
}

function restoreFoldsAfterInlineStyle() {
  const root = document.getElementById('errl-browse-groups');
  if (!root) return;
  root.querySelectorAll('details.errl-browse-fold[data-restore-open="1"]').forEach((d) => {
    d.removeAttribute('data-restore-open');
    d.open = true;
  });
}

function syncFloatingStyleFab() {
  const fab = document.getElementById('errl-floating-style-fab');
  if (!fab) return;
  const dlg = document.getElementById('errl-browse-drawer');
  const shouldHide = Boolean(stylePanelOpen || dlg?.open);
  fab.hidden = shouldHide;
}

function isMobileLockViewport() {
  try {
    return Boolean(window.matchMedia?.(MOBILE_LOCK_QUERY).matches);
  } catch (_) {
    return window.innerWidth <= 640;
  }
}

function readMobileLockEnabled() {
  try {
    return localStorage.getItem(MOBILE_SLIDER_LOCK_KEY) !== '0';
  } catch (_) {
    return true;
  }
}

function writeMobileLockEnabled(next) {
  try {
    localStorage.setItem(MOBILE_SLIDER_LOCK_KEY, next ? '1' : '0');
  } catch (_) {}
}

const BUG_ICON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6.5a3 3 0 0 1 6 0"/><path d="M12 10v10"/><path d="M8 10h8a2 2 0 0 1 2 2v3a6 6 0 0 1-12 0v-3a2 2 0 0 1 2-2Z"/><path d="M9 3.5 10.5 5"/><path d="M15 3.5 13.5 5"/><path d="M4 13h2"/><path d="M18 13h2"/><path d="M4.5 9.5 6.5 11"/><path d="M19.5 9.5 17.5 11"/><path d="M4.5 17.5 6.5 16"/><path d="M19.5 17.5 17.5 16"/></svg>`;

function buildCustomSelectHtml(id, ariaLabel, value, options) {
  const cur = String(value ?? '');
  const selected = options.find((o) => String(o.value) === cur) || options[0];
  return `
    <div class="errl-pselect" data-pselect="${escapeHtml(id)}">
      <button type="button" class="errl-pselect__trigger" id="${escapeHtml(id)}" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-label="${escapeHtml(ariaLabel)}">
        <span class="errl-pselect__label">${escapeHtml(selected?.label ?? '')}</span>
        <svg class="errl-pselect__chevron" width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2.5 4.25L6 7.75L9.5 4.25" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <ul class="errl-pselect__menu" role="listbox" aria-label="${escapeHtml(ariaLabel)}" hidden>
        ${options.map((o) => {
          const isSel = String(o.value) === cur;
          return `<li role="option" data-value="${escapeHtml(o.value)}" aria-selected="${isSel ? 'true' : 'false'}" class="errl-pselect__option${isSel ? ' is-selected' : ''}">${escapeHtml(o.label)}</li>`;
        }).join('')}
      </ul>
    </div>
  `;
}

function wireCustomSelects(rootEl, onSelectValue) {
  const closeAll = (except = null) => {
    rootEl.querySelectorAll('.errl-pselect.is-open').forEach((wrap) => {
      if (wrap === except) return;
      wrap.classList.remove('is-open', 'is-up');
      wrap.querySelector('.errl-pselect__trigger')?.setAttribute('aria-expanded', 'false');
      const m = wrap.querySelector('.errl-pselect__menu');
      if (m) m.hidden = true;
    });
  };
  rootEl.querySelectorAll('.errl-pselect').forEach((wrap) => {
    const id = wrap.getAttribute('data-pselect');
    const trigger = wrap.querySelector('.errl-pselect__trigger');
    const menu = wrap.querySelector('.errl-pselect__menu');
    if (!trigger || !menu) return;
    trigger.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const willOpen = !wrap.classList.contains('is-open');
      closeAll(wrap);
      if (willOpen) {
        const rect = trigger.getBoundingClientRect();
        wrap.classList.toggle('is-up', window.innerHeight - rect.bottom < 200 && rect.top > 160);
        wrap.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
        menu.hidden = false;
      } else {
        wrap.classList.remove('is-open', 'is-up');
        trigger.setAttribute('aria-expanded', 'false');
        menu.hidden = true;
      }
    });
    menu.querySelectorAll('.errl-pselect__option').forEach((opt) => {
      opt.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const val = opt.getAttribute('data-value') ?? '';
        closeAll();
        onSelectValue(id, val);
      });
    });
  });
  rootEl.addEventListener('click', () => closeAll());
}

function readCookieRaw(name) {
  if (typeof document === 'undefined') return null;
  const parts = document.cookie ? document.cookie.split('; ') : [];
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx > 0 && part.slice(0, idx) === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1));
      } catch (_) {
        return null;
      }
    }
  }
  return null;
}

function readPortalBubblesEnabled() {
  try {
    const raw = localStorage.getItem('errl_portal_settings_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.flags && typeof parsed.flags.risingBubbles === 'boolean') {
        return parsed.flags.risingBubbles;
      }
    }
  } catch (_) {}
  try {
    const cookieRaw = readCookieRaw('errl_fx_v1');
    if (cookieRaw) {
      const obj = JSON.parse(cookieRaw);
      if (obj && typeof obj === 'object' && obj.rb !== undefined) {
        return obj.rb !== 0;
      }
    }
  } catch (_) {}
  return true;
}

function writePortalBubblesEnabled(nextEnabled) {
  const on = Boolean(nextEnabled);
  try {
    const raw = localStorage.getItem('errl_portal_settings_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        parsed.flags = parsed.flags && typeof parsed.flags === 'object' ? parsed.flags : {};
        parsed.flags.risingBubbles = on;
        localStorage.setItem('errl_portal_settings_v1', JSON.stringify(parsed));
      }
    }
  } catch (_) {}
  try {
    const existingRaw = readCookieRaw('errl_fx_v1');
    const obj = existingRaw ? JSON.parse(existingRaw) : {};
    if (obj && typeof obj === 'object') {
      obj.rb = on ? 1 : 0;
      const host = window.location.hostname.toLowerCase();
      const domainAttr = host === 'errl.wtf' || host.endsWith('.errl.wtf') ? '; Domain=.errl.wtf' : '';
      document.cookie = `errl_fx_v1=${encodeURIComponent(JSON.stringify(obj))}; Path=/; Max-Age=31536000; SameSite=Lax${domainAttr}`;
    }
  } catch (_) {}
  window.dispatchEvent(new Event('errl:fx-changed'));
}

function readPortalBubbleLab() {
  try {
    const raw = localStorage.getItem('errl_portal_settings_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.bubbleLab && typeof parsed.bubbleLab === 'object') {
        return normalizeBubbleLabConfig(parsed.bubbleLab);
      }
    }
  } catch (_) {}
  try {
    const cookieRaw = readCookieRaw('errl_fx_v1');
    if (cookieRaw) {
      const obj = JSON.parse(cookieRaw);
      if (obj && typeof obj === 'object') {
        return deserializeCompactBubbleLab(obj.bl, obj);
      }
    }
  } catch (_) {}
  return { ...DEFAULT_BUBBLE_LAB_CONFIG };
}

function writePortalBubbleLab(patch) {
  const current = readPortalBubbleLab();
  const next = normalizeBubbleLabConfig({ ...current, ...(patch || {}) });
  try {
    const raw = localStorage.getItem('errl_portal_settings_v1');
    const parsed = raw ? (JSON.parse(raw) || {}) : {};
    if (parsed && typeof parsed === 'object') {
      parsed.bubbleLab = next;
      localStorage.setItem('errl_portal_settings_v1', JSON.stringify(parsed));
    }
  } catch (_) {}
  try {
    const existingRaw = readCookieRaw('errl_fx_v1');
    const obj = existingRaw ? (JSON.parse(existingRaw) || {}) : {};
    if (obj && typeof obj === 'object') {
      obj.bl = serializeCompactBubbleLab(next);
      obj.rbat = next.attract ? 1 : 0;
      obj.rbrip = next.ripples ? 1 : 0;
      obj.rbm = next.interaction === 'fling' ? 'classic' : 'ambient';
      const host = window.location.hostname.toLowerCase();
      const domainAttr = host === 'errl.wtf' || host.endsWith('.errl.wtf') ? '; Domain=.errl.wtf' : '';
      const secureAttr = window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `errl_fx_v1=${encodeURIComponent(JSON.stringify(obj))}; Path=/; Max-Age=31536000; SameSite=Lax${domainAttr}${secureAttr}`;
    }
  } catch (_) {}
  try {
    if (typeof window.__errlApplyBubbleLabBundle === 'function') {
      window.__errlApplyBubbleLabBundle(next);
    }
  } catch (_) {}
  window.dispatchEvent(new Event('errl:fx-changed'));
  return next;
}

function buildAudioWavePreviewSvg() {
  return `<svg class="errl-border-chip__wave-svg" viewBox="0 0 40 16" fill="none" aria-hidden="true"><path d="M1 8 Q6 2, 11 8 T21 8 T31 8 T39 8" stroke="url(#errl-p-aw-chip)" stroke-width="1.8" stroke-linecap="round"/><defs><linearGradient id="errl-p-aw-chip" x1="0" y1="0" x2="40" y2="0" gradientUnits="userSpaceOnUse"><stop stop-color="#34e1ff"/><stop offset="0.5" stop-color="#ff34f5"/><stop offset="1" stop-color="#00f5a0"/></linearGradient></defs></svg>`;
}

function buildDisplayStylePanelHtml(prefs, user) {
  const isSignedIn = Boolean(user?.id || user?.username);
  const mode = Number.isInteger(prefs?.colorMode) ? prefs.colorMode : 0;
  const borderColor = prefs?.borderColor || '#34e1ff';
  const invert = Boolean(prefs?.invertColors);
  const bubblesOn = readPortalBubblesEnabled();
  const bl = readPortalBubbleLab();
  const bfx = readPortalBorderFx();
  const forumOrigin = getForumOrigin();
  const formMeta = BUBBLE_FORMS.find((f) => f.id === bl.form)?.name || bl.form;
  const motionMeta = LAB_INTERACTION_MODES.find((m) => m.id === bl.interaction)?.name || bl.interaction;
  const snakeGrowthMode = VALID_SNAKE_GROWTH_MODES.has(bfx.snakeGrowthMode) ? bfx.snakeGrowthMode : 'manual';
  const snakeGrowthLabel = SNAKE_GROWTH_MODES.find((g) => g.value === snakeGrowthMode)?.label || 'Manual';
  const snakeBadge = bfx.snakeEnabled ? snakeGrowthLabel : 'Off';
  const touchViewport = isMobileLockViewport();
  const lockEnabled = readMobileLockEnabled();
  const guardActive = touchViewport && lockEnabled;
  const isLocked = guardActive && !styleControlsUnlocked;

  const basicHtml = `
    <div class="errl-style-popout__section">
      <div class="errl-browse-style__sublabel">Color mode</div>
      <div class="errl-browse-mode-grid" role="group" aria-label="Site color mode">
        <button type="button" class="errl-browse-mode-card errl-browse-mode-card--rainbow${mode === 0 ? ' is-active' : ''}" data-errl-color-mode="0" aria-pressed="${mode === 0 ? 'true' : 'false'}" title="The standard Errl rainbow look (default)">
          <span class="errl-browse-mode-card__swatch errl-browse-mode-card__swatch--rainbow" aria-hidden="true"></span>
          <span>Rainbow</span>
        </button>
        <button type="button" class="errl-browse-mode-card errl-browse-mode-card--mono${mode === 1 ? ' is-active' : ''}" data-errl-color-mode="1" aria-pressed="${mode === 1 ? 'true' : 'false'}" title="Black &amp; white accents — calmer monochrome view">
          <span class="errl-browse-mode-card__swatch errl-browse-mode-card__swatch--mono" aria-hidden="true"></span>
          <span>Mono</span>
        </button>
        <button type="button" class="errl-browse-mode-card errl-browse-mode-card--neon${mode === 2 ? ' is-active' : ''}" data-errl-color-mode="2" aria-pressed="${mode === 2 ? 'true' : 'false'}" title="One steady neon accent color of your choice">
          <span class="errl-browse-mode-card__swatch errl-browse-mode-card__swatch--neon" style="--neon-swatch:${escapeHtml(borderColor)}" aria-hidden="true"></span>
          <span>Neon</span>
        </button>
      </div>
      ${mode === 2 ? `
        <div class="errl-browse-neon-row">
          <span class="errl-browse-neon-row__label">Neon accent</span>
          <input type="color" class="errl-vibe-color" id="errl-browse-neon-color" value="${escapeHtml(borderColor)}" aria-label="Custom neon accent color" title="Pick your neon accent color" />
          <span class="errl-browse-neon-row__hex">${escapeHtml(borderColor.toUpperCase())}</span>
        </div>
      ` : ''}
      <div class="errl-browse-style__sublabel">Quick themes</div>
      <div class="errl-theme-preset-grid" role="group" aria-label="Quick themes">
        ${QUICK_THEME_PRESETS.map((p) => {
          const active = mode === p.colorMode && invert === p.invertColors && (p.colorMode !== 2 || borderColor.toLowerCase() === p.borderColor.toLowerCase());
          return `<button type="button" class="errl-theme-preset-chip${active ? ' is-active' : ''}" data-errl-quick-theme="${p.id}" aria-pressed="${active ? 'true' : 'false'}" style="--preset-bar:${p.bar};--preset-accent:${p.borderColor}"><span class="errl-theme-preset-chip__bar" aria-hidden="true"></span><span class="errl-theme-preset-chip__label">${escapeHtml(p.label)}</span></button>`;
        }).join('')}
      </div>
      <div class="errl-browse-toggles">
        <label class="errl-browse-toggle-row">
          <span>Invert colors (Light)</span>
          <input type="checkbox" class="errl-browse-switch" data-errl-invert-toggle${invert ? ' checked' : ''} />
        </label>
      </div>
      ${buildBasicSaveBarHtml(isBasicDirty(basicDraft, getSavedBasicPrefs()), basicSavedFlash, basicSaving)}
      ${(!isSignedIn && basicSavedFlash === 'guest' && !isBasicDirty(basicDraft, getSavedBasicPrefs())) ? '' : buildBasicPresetsHtml(isSignedIn, 'errl-style-preset-select')}
      <div class="errl-style-popout__actions errl-style-popout__actions--basic">
        <a class="errl-browse-style__lab-link" href="/?dev=1">Open Errl Phone ↗</a>
        <button type="button" class="errl-browse-style__lab-link errl-browse-style__lab-link--subtle errl-style-reset-btn" id="errl-style-reset-btn" data-errl-style-reset aria-label="Reset style to defaults">Reset</button>
      </div>
    </div>`;

  const advancedLockedHtml = `
    <div class="errl-style-lock-card">
      <div class="errl-style-lock-card__icon" aria-hidden="true">🔒</div>
      <h3>Sign in for Advanced FX</h3>
      <p>Sign in with your Errl account to unlock <strong>Border FX</strong>, <strong>Bubble Snake</strong>, custom <strong>Backdrop Bubbles</strong>, and synced presets across Portal &amp; Forum.</p>
      <div class="errl-style-lock-card__actions">
        <a class="errl-browse-style__lab-link" href="${escapeHtml(getForumLoginUrl())}">Sign in / Join</a>
        <a class="errl-browse-style__lab-link errl-browse-style__lab-link--subtle" href="/?dev=1">Explore Errl Phone</a>
      </div>
    </div>`;

  const advancedInnerHtml = `
      <div class="errl-browse-style__sublabel">Border FX</div>
      <div class="errl-border-chip-row" role="group" aria-label="Border FX mode">
        ${BORDER_FX_MODES.map((m) => `<button type="button" class="errl-border-chip${bfx.mode === m.id ? ' is-active' : ''}" data-border="${escapeHtml(m.id)}" data-errl-bfx-mode="${escapeHtml(m.id)}" aria-pressed="${bfx.mode === m.id ? 'true' : 'false'}"><span class="errl-border-chip__preview" aria-hidden="true">${m.id === 'audio' ? buildAudioWavePreviewSvg() : ''}</span><span class="errl-border-chip__label">${escapeHtml(m.label)}</span></button>`).join('')}
      </div>
      ${bfx.mode !== 'off' ? `
        <div class="errl-browse-style__sublabel">Apply Border FX to</div>
        <div class="errl-browse-bfx-targets" role="group" aria-label="Border FX targets">
          ${BORDER_FX_TARGETS.map((t) => {
            const checked = Boolean(bfx.targets?.[t.key]);
            return `<label class="errl-browse-bfx-target${checked ? ' is-checked' : ''}"><input type="checkbox" data-errl-bfx-target="${escapeHtml(t.key)}"${checked ? ' checked' : ''} /><span>${escapeHtml(t.label)}</span></label>`;
          }).join('')}
        </div>
        ${(() => {
          const modeName = BORDER_FX_MODES.find((m) => m.id === bfx.mode)?.label || bfx.mode;
          const isPaused = bfx.mode === 'audio' ? Boolean(bfx.audioPaused) : bfx.mode === 'static' ? !bfx.staticAnimated : Boolean(bfx.fxPaused);
          const micOn = isPortalAudioMicActive();
          let inner = '';
          if (bfx.mode === 'audio') {
            inner = `
              <div class="errl-browse-style__select-row">
                <button type="button" class="errl-vibe-pill${isPaused ? '' : ' is-active'}" id="errl-bfx-pause-btn">${isPaused ? '▶ Play' : '⏸ Pause'}</button>
              </div>
              <div class="errl-browse-select-grid">
                <div class="errl-browse-style__select-row">
                  <span class="errl-browse-style__sublabel">Wave shape</span>
                  ${buildCustomSelectHtml('errl-bfx-audio-shape', 'Wave shape', bfx.audioShape || 'sine', AUDIO_WAVE_SHAPES)}
                </div>
                <div class="errl-browse-style__select-row">
                  <span class="errl-browse-style__sublabel">Band</span>
                  ${buildCustomSelectHtml('errl-bfx-audio-band', 'Wave band', bfx.audioBand || 'mid', AUDIO_WAVE_BANDS)}
                </div>
              </div>
              <div class="errl-browse-style__select-row">
                <span class="errl-browse-style__sublabel">Color / style</span>
                ${buildCustomSelectHtml('errl-bfx-audio-style', 'Wave style', bfx.audioStyle || 'rainbow', AUDIO_WAVE_STYLES)}
              </div>
              ${bfx.audioStyle === 'color' ? `
                <div class="errl-browse-neon-row">
                  <span class="errl-browse-neon-row__label">Wave color</span>
                  <input type="color" class="errl-vibe-color" id="errl-bfx-audio-color" value="${escapeHtml(bfx.audioColor || '#ec4899')}" aria-label="Custom wave color" />
                  <span class="errl-browse-neon-row__hex">${escapeHtml((bfx.audioColor || '#ec4899').toUpperCase())}</span>
                </div>
              ` : ''}
              <div class="errl-browse-select-grid">
                <label class="errl-browse-slider-row">
                  <span>Gain <b>${Number(bfx.audioGain ?? 1).toFixed(1)}×</b></span>
                  <input type="range" id="errl-bfx-audio-gain" min="0.3" max="2.2" step="0.1" value="${Number(bfx.audioGain ?? 1)}" />
                </label>
                <label class="errl-browse-slider-row">
                  <span>Freq <b>${Number(bfx.audioFreq ?? 1).toFixed(1)}×</b></span>
                  <input type="range" id="errl-bfx-audio-freq" min="0.4" max="2.4" step="0.1" value="${Number(bfx.audioFreq ?? 1)}" />
                </label>
              </div>
              <label class="errl-browse-slider-row">
                <span>Width <b>${Number(bfx.audioWidth ?? 2).toFixed(1)}px</b></span>
                <input type="range" id="errl-bfx-audio-width" min="1" max="5" step="0.5" value="${Number(bfx.audioWidth ?? 2)}" />
              </label>
              <div class="errl-browse-toggles">
                <label class="errl-browse-toggle-row">
                  <span>Pulse corners</span>
                  <input type="checkbox" class="errl-browse-switch" data-errl-bfx-audio-corners${bfx.audioPulseCorners !== false ? ' checked' : ''} />
                </label>
              </div>
              <div class="errl-bfx-mic-row">
                <button type="button" class="errl-vibe-pill${micOn ? ' is-active' : ''}" id="errl-bfx-mic-btn">${micOn ? 'Stop Mic' : 'Use Mic'}</button>
                <span class="errl-bfx-mic-note">${escapeHtml(portalMicError || (micOn ? 'Reacting live to mic input.' : 'Ambient wave by default — optionally react to mic.'))}</span>
              </div>
            `;
          } else if (bfx.mode === 'static') {
            const stStyle = bfx.staticStyle || (bfx.staticMono === false ? 'color' : 'mono');
            inner = `
              <div class="errl-browse-toggles">
                <label class="errl-browse-toggle-row">
                  <span>CRT backdrop overlay <span class="errl-gpu-hint">GPU heavy</span></span>
                  <input type="checkbox" class="errl-browse-switch" data-errl-bfx-static-crt${bfx.staticCrt ? ' checked' : ''} />
                </label>
                <label class="errl-browse-toggle-row">
                  <span>Animate static <span class="errl-gpu-hint">GPU heavy</span></span>
                  <input type="checkbox" class="errl-browse-switch" data-errl-bfx-static-anim${bfx.staticAnimated ? ' checked' : ''} />
                </label>
              </div>
              <div class="errl-browse-style__select-row">
                <span class="errl-browse-style__sublabel">Color / style</span>
                ${buildCustomSelectHtml('errl-bfx-static-style', 'Static color style', stStyle, STATIC_STYLE_OPTIONS)}
              </div>
              ${stStyle === 'color' ? `
                <div class="errl-browse-neon-row">
                  <span class="errl-browse-neon-row__label">Tint color</span>
                  <input type="color" class="errl-vibe-color" id="errl-bfx-static-color" value="${escapeHtml(bfx.staticColor || '#34e1ff')}" aria-label="Static grain tint color" />
                  <span class="errl-browse-neon-row__hex">${escapeHtml((bfx.staticColor || '#34e1ff').toUpperCase())}</span>
                </div>
              ` : ''}
              <div class="errl-browse-select-grid">
                ${bfx.staticAnimated ? `
                  <label class="errl-browse-slider-row">
                    <span>Anim speed <b>${Math.round(Number(bfx.staticAnimSpeed ?? 30))}</b></span>
                    <input type="range" id="errl-bfx-static-speed" min="0" max="100" step="5" value="${Math.round(Number(bfx.staticAnimSpeed ?? 30))}" />
                  </label>
                ` : ''}
                <label class="errl-browse-slider-row">
                  <span>Width <b>${Number(bfx.staticWidth ?? 2).toFixed(0)}px</b></span>
                  <input type="range" id="errl-bfx-static-width" min="1" max="6" step="1" value="${Number(bfx.staticWidth ?? 2)}" />
                </label>
              </div>
            `;
          } else {
            inner = `
              <div class="errl-browse-style__select-row">
                <button type="button" class="errl-vibe-pill${isPaused ? '' : ' is-active'}" id="errl-bfx-pause-btn">${isPaused ? '▶ Play' : '⏸ Pause'}</button>
              </div>
              <div class="errl-browse-select-grid">
                <label class="errl-browse-slider-row">
                  <span>Width <b>${Number(bfx.fxWidth ?? 2).toFixed(1)}px</b></span>
                  <input type="range" id="errl-bfx-fx-width" min="1" max="8" step="0.5" value="${Number(bfx.fxWidth ?? 2)}" />
                </label>
                <label class="errl-browse-slider-row">
                  <span>Speed <b>${Number(bfx.fxSpeed ?? 1).toFixed(1)}×</b></span>
                  <input type="range" id="errl-bfx-fx-speed" min="0.4" max="8" step="0.2" value="${Number(bfx.fxSpeed ?? 1)}" />
                </label>
              </div>
              <div class="errl-browse-toggles">
                <label class="errl-browse-toggle-row">
                  <span>Reverse direction</span>
                  <input type="checkbox" class="errl-browse-switch" data-errl-bfx-fx-reverse${bfx.fxReverse ? ' checked' : ''} />
                </label>
              </div>
            `;
          }
          return `
            <details class="errl-browse-subfold" id="errl-browse-bfx-fold"${bfxFoldOpen ? ' open' : ''}>
              <summary class="errl-browse-subfold__summary">
                <span>Customize ${escapeHtml(modeName)}${bfx.mode === 'audio' ? ' <span class="errl-gpu-hint">GPU heavy</span>' : ''}</span>
                <span class="errl-browse-subfold__badge">${isPaused ? 'Paused' : 'Live'}</span>
              </summary>
              <div class="errl-browse-subfold__body">${inner}</div>
            </details>
          `;
        })()}
      ` : ''}
      <div class="errl-browse-toggles">
        <label class="errl-browse-toggle-row">
          <span>Backdrop &amp; rising bubbles <span class="errl-gpu-hint">GPU heavy</span></span>
          <input type="checkbox" class="errl-browse-switch" data-errl-bubbles-toggle${bubblesOn ? ' checked' : ''} />
        </label>
        <label class="errl-browse-toggle-row">
          <span>Bubble Snake <span class="errl-gpu-hint">GPU heavy</span></span>
          <input type="checkbox" class="errl-browse-switch" data-errl-snake-toggle${bfx.snakeEnabled ? ' checked' : ''} />
        </label>
      </div>
      ${bfx.snakeEnabled ? `
        <details class="errl-browse-subfold" id="errl-browse-snake-fold"${snakeFoldOpen ? ' open' : ''}>
          <summary class="errl-browse-subfold__summary">
            <span>Bubble Snake</span>
            <span class="errl-browse-subfold__badge">${escapeHtml(snakeBadge)}</span>
          </summary>
          <div class="errl-browse-subfold__body">
            <div class="errl-browse-style__sublabel">Show on</div>
            <div class="errl-browse-bfx-targets" role="group" aria-label="Bubble Snake targets">
              ${SNAKE_TARGETS.map((t) => {
                const checked = Boolean(bfx.snakeTargets?.[t.key]);
                return `<label class="errl-browse-bfx-target${checked ? ' is-checked' : ''}"><input type="checkbox" data-errl-snake-target="${escapeHtml(t.key)}"${checked ? ' checked' : ''} /><span>${escapeHtml(t.label)}</span></label>`;
              }).join('')}
            </div>
            <div class="errl-browse-style__select-row">
              <span class="errl-browse-style__sublabel">Snake head</span>
              ${buildCustomSelectHtml('errl-browse-snake-head', 'Snake head', bfx.snakeHead || 'auto', SNAKE_HEAD_OPTIONS)}
            </div>
            <div class="errl-browse-style__sublabel">Growth / fill</div>
            <div class="errl-browse-style__pills" role="group" aria-label="Bubble Snake growth mode">
              ${SNAKE_GROWTH_MODES.map((g) => `<button type="button" class="errl-vibe-pill${snakeGrowthMode === g.value ? ' is-active' : ''}" data-errl-snake-growth="${g.value}" aria-pressed="${snakeGrowthMode === g.value ? 'true' : 'false'}" title="${escapeHtml(g.title)}">${escapeHtml(g.label)}</button>`).join('')}
            </div>
            ${snakeGrowthMode === 'manual' ? `
              <label class="errl-browse-slider-row">
                <span>Manual fill <b>${Math.round(Number(bfx.snakeCount ?? 25)) === 0 ? 'Solo' : `${Math.round(Number(bfx.snakeCount ?? 25))}%`}</b></span>
                <input type="range" id="errl-browse-snake-count" min="0" max="100" step="1" value="${Math.round(Number(bfx.snakeCount ?? 25))}" />
              </label>
            ` : ''}
            <div class="errl-browse-select-grid">
              <label class="errl-browse-slider-row">
                <span>Speed <b>${Number(bfx.snakeSpeed || 0.22).toFixed(2)}×</b></span>
                <input type="range" id="errl-browse-snake-speed" min="0.05" max="2.5" step="0.05" value="${Number(bfx.snakeSpeed || 0.22)}" />
              </label>
              <label class="errl-browse-slider-row">
                <span>Rail <b>${Number(bfx.snakeRailWidth ?? 1) === 0 ? 'Off' : `${Math.round(Number(bfx.snakeRailWidth ?? 1))}px`}</b></span>
                <input type="range" id="errl-browse-snake-rail" min="0" max="6" step="1" value="${Math.round(Number(bfx.snakeRailWidth ?? 1))}" />
              </label>
            </div>
            ${bfx.mode === 'audio' ? `
              <div class="errl-browse-toggles">
                <label class="errl-browse-toggle-row">
                  <span>Ride Audio Wave</span>
                  <input type="checkbox" class="errl-browse-switch" data-errl-snake-ride-wave${bfx.snakeRideWave !== false ? ' checked' : ''} />
                </label>
              </div>
              ${bfx.snakeRideWave !== false ? `
                <div class="errl-browse-style__sublabel">Track position</div>
                <div class="errl-browse-style__pills" role="group" aria-label="Bubble Snake track position">
                  ${SNAKE_POS_OPTIONS.map((p) => {
                    const curPos = bfx.snakePosition || 'rail';
                    return `<button type="button" class="errl-vibe-pill${curPos === p.value ? ' is-active' : ''}" data-errl-snake-pos="${p.value}" aria-pressed="${curPos === p.value ? 'true' : 'false'}">${escapeHtml(p.label)}</button>`;
                  }).join('')}
                </div>
              ` : ''}
            ` : ''}
          </div>
        </details>
      ` : ''}
      ${bubblesOn ? `
        <details class="errl-browse-subfold" id="errl-browse-bubbles-fold"${bubblesFoldOpen ? ' open' : ''}>
          <summary class="errl-browse-subfold__summary">
            <span>Background &amp; Bubbles</span>
            <span class="errl-browse-subfold__badge">${escapeHtml(formMeta)} · ${escapeHtml(motionMeta)}</span>
          </summary>
          <div class="errl-browse-subfold__body">
            <div class="errl-bubble-interaction">
              <div class="errl-browse-style__sublabel">Bubble Interaction</div>
              <div class="errl-bubble-mode-grid" role="radiogroup" aria-label="Bubble interaction mode">
                ${LAB_INTERACTION_MODES.map((m) => {
                  const active = bl.interaction === m.id;
                  const label = m.id === 'ambient' ? 'Ambient' : m.name;
                  return `<button type="button" role="radio" aria-checked="${active ? 'true' : 'false'}" class="errl-bubble-mode-pill${active ? ' is-active' : ''}" data-errl-bubble-interaction="${escapeHtml(m.id)}" title="${escapeHtml(m.description)}">${escapeHtml(label)}</button>`;
                }).join('')}
              </div>
              <p class="errl-bubble-mode-desc">${escapeHtml(LAB_INTERACTION_MODES.find((m) => m.id === bl.interaction)?.description || '')}</p>
              <div class="errl-browse-toggles">
                <label class="errl-browse-toggle-row">
                  <span>Pointer attract</span>
                  <input type="checkbox" class="errl-browse-switch" data-errl-bubble-attract${bl.attract !== false ? ' checked' : ''} />
                </label>
                <label class="errl-browse-toggle-row">
                  <span>Tap ripples</span>
                  <input type="checkbox" class="errl-browse-switch" data-errl-bubble-ripples${bl.ripples !== false ? ' checked' : ''} />
                </label>
              </div>
            </div>
            <div class="errl-browse-select-grid">
              <div class="errl-browse-style__select-row">
                <span class="errl-browse-style__sublabel">Form</span>
                ${buildCustomSelectHtml('errl-browse-bubble-form', 'Bubble form', bl.form, BUBBLE_FORMS.map((f) => ({ value: f.id, label: f.name })))}
              </div>
              <div class="errl-browse-style__select-row">
                <span class="errl-browse-style__sublabel">Fill</span>
                ${buildCustomSelectHtml('errl-browse-bubble-fill', 'Bubble fill', bl.fillStyle, FILL_STYLES.map((f) => ({ value: f.id, label: f.name })))}
              </div>
            </div>
            <div class="errl-browse-select-grid">
              <div class="errl-browse-style__select-row">
                <span class="errl-browse-style__sublabel">Finish</span>
                ${buildCustomSelectHtml('errl-browse-bubble-finish', 'Bubble finish', bl.finish, BUBBLE_FINISHES.map((f) => ({ value: f.id, label: f.name })))}
              </div>
              <div class="errl-browse-style__select-row">
                <span class="errl-browse-style__sublabel">Palette</span>
                ${buildCustomSelectHtml('errl-browse-bubble-palette', 'Bubble palette', bl.palette, PALETTE_IDS.map((pid) => ({ value: pid, label: PALETTES[pid].name })))}
              </div>
            </div>
            <div class="errl-browse-style__select-row">
              <span class="errl-browse-style__sublabel">Backdrop</span>
              ${buildCustomSelectHtml('errl-browse-bubble-backdrop', 'Backdrop style', bl.backdrop, BACKDROPS.map((b) => ({ value: b.id, label: b.name })))}
            </div>
            <div class="errl-browse-select-grid">
              <label class="errl-browse-slider-row">
                <span>Count <b>${Math.round(bl.count)}</b></span>
                <input type="range" id="errl-browse-bubble-count" min="8" max="42" step="1" value="${Math.round(bl.count)}" />
              </label>
              <label class="errl-browse-slider-row">
                <span>Speed <b>${Number(bl.riseSpeed).toFixed(2)}×</b></span>
                <input type="range" id="errl-browse-bubble-speed" min="0.1" max="2.4" step="0.05" value="${Number(bl.riseSpeed)}" />
              </label>
            </div>
          </div>
        </details>
      ` : ''}
      ${touchViewport ? `
        <div class="errl-browse-meta-toggles">
          <label class="errl-browse-toggle-row">
            <span class="errl-browse-toggle-row__text">
              <span>Lock controls while scrolling</span>
              <small>Prevents accidental taps while scrolling</small>
            </span>
            <input type="checkbox" class="errl-browse-switch" data-errl-scroll-lock${lockEnabled ? ' checked' : ''} />
          </label>
        </div>
      ` : ''}
      ${buildBasicPresetsHtml(true, 'errl-adv-style-preset-select')}
      <div class="errl-style-popout__actions">
        <a class="errl-browse-style__lab-link errl-browse-style__lab-link--subtle" href="/?dev=1">Open Errl Phone ↗</a>
        <a class="errl-browse-style__lab-link" href="${escapeHtml(forumOrigin)}/account?tab=ui">Full Themes &amp; UI ↗</a>
      </div>`;

  const advancedHtml = !isSignedIn
    ? advancedLockedHtml
    : `
      <div class="errl-style-popout__section${guardActive ? ' errl-pslider-guard' : ''}${isLocked ? ' is-locked' : ''}${guardActive && !isLocked ? ' is-unlocked' : ''}">
        ${guardActive ? `
          <div class="errl-pslider-guard__bar">
            <span class="errl-pslider-guard__label">${isLocked ? '🔒 Controls locked' : '🔓 Controls unlocked'}</span>
            <button type="button" class="errl-pslider-guard__btn" id="errl-browse-lock-btn">${isLocked ? 'Edit' : 'Lock'}</button>
          </div>
        ` : ''}
        <div class="errl-pslider-guard__body"${isLocked ? ' inert' : ''}>
          ${advancedInnerHtml}
        </div>
      </div>`;

  return `
    <div class="errl-style-popout__head" id="errl-style-popout-drag">
      <div class="errl-style-popout__title-wrap">
        <span class="errl-style-popout__dot" aria-hidden="true"></span>
        <span class="errl-style-popout__title">Style</span>
      </div>
      <span class="errl-style-popout__vibe-bar" aria-hidden="true"></span>
      <div class="errl-style-popout__head-actions">
        <button type="button" class="errl-style-popout__icon-btn" id="errl-style-popout-collapse" aria-label="${stylePopoutCollapsed ? 'Expand Style' : 'Collapse Style'}" title="${stylePopoutCollapsed ? 'Expand' : 'Minimize'}">${stylePopoutCollapsed ? '▴' : '▾'}</button>
        <button type="button" class="errl-style-popout__icon-btn" id="errl-style-popout-close" aria-label="Close Style panel" title="Close">✕</button>
      </div>
    </div>
    ${stylePopoutCollapsed ? '' : `
      <div class="errl-style-popout__tabs">
        <div class="errl-popout-tabs-pill" role="tablist" aria-label="Style mode">
          <div class="errl-popout-tabs-indicator" aria-hidden="true"></div>
          <button type="button" role="tab" class="errl-popout-tabs-btn${stylePopoutTab === 'basic' ? ' is-active' : ''}" data-errl-style-tab="basic" aria-selected="${stylePopoutTab === 'basic' ? 'true' : 'false'}">Basic</button>
          <button type="button" role="tab" class="errl-popout-tabs-btn${stylePopoutTab === 'advanced' ? ' is-active' : ''}" data-errl-style-tab="advanced" aria-selected="${stylePopoutTab === 'advanced' ? 'true' : 'false'}">Advanced${isSignedIn ? '' : ' 🔒'}</button>
        </div>
      </div>
      <div class="errl-style-popout__body">
        ${stylePopoutTab === 'basic' ? basicHtml : advancedHtml}
      </div>
    `}
  `;
}

function buildPopoutTabsPillHtml(activeTab, isSignedIn, ariaLabel = 'Style mode') {
  return `
    <div class="errl-popout-tabs-pill" role="tablist" aria-label="${escapeHtml(ariaLabel)}">
      <div class="errl-popout-tabs-indicator" aria-hidden="true"></div>
      <button type="button" role="tab" class="errl-popout-tabs-btn${activeTab === 'basic' ? ' is-active' : ''}" data-errl-style-tab="basic" aria-selected="${activeTab === 'basic' ? 'true' : 'false'}">Basic</button>
      <button type="button" role="tab" class="errl-popout-tabs-btn${activeTab === 'advanced' ? ' is-active' : ''}" data-errl-style-tab="advanced" aria-selected="${activeTab === 'advanced' ? 'true' : 'false'}">Advanced${isSignedIn ? '' : ' 🔒'}</button>
    </div>
  `;
}

function wirePopoutTabSwitcher(containerEl, activeTab, onSelectTab) {
  const tabsPill = containerEl.querySelector('.errl-popout-tabs-pill');
  const tabsInd = containerEl.querySelector('.errl-popout-tabs-indicator');
  const place = (targetBtn) => {
    if (!tabsPill || !tabsInd || !targetBtn) return;
    const pr = tabsPill.getBoundingClientRect();
    const br = targetBtn.getBoundingClientRect();
    const color = targetBtn.getAttribute('data-errl-style-tab') === 'advanced' ? '#FF34F5' : '#34E1FF';
    tabsInd.style.width = `${br.width}px`;
    tabsInd.style.height = `${br.height}px`;
    tabsInd.style.transform = `translate3d(${(br.left - pr.left).toFixed(1)}px, ${(br.top - pr.top).toFixed(1)}px, 0)`;
    tabsInd.style.borderColor = color;
    tabsInd.style.boxShadow = `0 0 12px ${color}`;
    tabsInd.style.opacity = br.width ? '1' : '0';
  };
  const btns = containerEl.querySelectorAll('.errl-popout-tabs-btn');
  btns.forEach((btn) => {
    const isAct = btn.getAttribute('data-errl-style-tab') === activeTab;
    btn.classList.toggle('is-active', isAct);
    btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
    if (onSelectTab) btn.onclick = () => onSelectTab(btn.getAttribute('data-errl-style-tab'));
    btn.onmouseenter = () => place(btn);
    btn.onmouseleave = () => place(containerEl.querySelector(`.errl-popout-tabs-btn[data-errl-style-tab="${activeTab}"]`));
  });
  const activeBtn = containerEl.querySelector(`.errl-popout-tabs-btn[data-errl-style-tab="${activeTab}"]`);
  if (tabsPill && tabsInd && activeBtn) {
    requestAnimationFrame(() => place(activeBtn));
  }
}

function wirePresetControls(rootEl, rerender, applyPresetById) {
  rootEl.querySelectorAll('[data-errl-preset-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      presetSaveFormOpen = !presetSaveFormOpen;
      rerender();
      if (presetSaveFormOpen) {
        const inp = rootEl.querySelector('[data-errl-preset-name]') || document.querySelector('[data-errl-preset-name]');
        inp?.focus?.();
      }
    });
  });

  rootEl.querySelectorAll('[data-errl-preset-cancel]').forEach((btn) => {
    btn.addEventListener('click', () => {
      presetSaveFormOpen = false;
      rerender();
    });
  });

  rootEl.querySelectorAll('[data-errl-preset-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!selectedStylePresetId) return;
      const found = readPortalStylePresets().find((p) => p.id === selectedStylePresetId);
      deletePortalStylePreset(selectedStylePresetId);
      selectedStylePresetId = '';
      flashPresetNotice(found ? `Deleted "${found.name}".` : 'Preset deleted.', rerender);
      rerender();
    });
  });

  rootEl.querySelectorAll('[data-errl-preset-form]').forEach((form) => {
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const inp = form.querySelector('[data-errl-preset-name]');
      const name = inp ? inp.value : '';
      const activeBasic = basicDraft ? { ...getSavedBasicPrefs(), ...basicDraft } : getSavedBasicPrefs();
      const res = savePortalStylePreset(name, {
        colorMode: activeBasic.colorMode,
        borderColor: activeBasic.borderColor,
        invertColors: activeBasic.invertColors,
        borderFx: readPortalBorderFx(),
        bubblesEnabled: readPortalBubblesEnabled(),
        bubbleLab: readPortalBubbleLab(),
      });
      if (!res.ok) {
        flashPresetNotice(res.error || 'Enter a preset name.', rerender);
        rerender();
        return;
      }
      selectedStylePresetId = res.preset.id;
      presetSaveFormOpen = false;
      flashPresetNotice(`Saved preset "${res.preset.name}".`, rerender);
      rerender();
    });
  });

  return applyPresetById;
}

function applyPortalStylePreset(presetId, applyPreviewPatch, rerender) {
  if (!presetId) {
    selectedStylePresetId = '';
    rerender();
    return;
  }
  const found = readPortalStylePresets().find((p) => p.id === presetId);
  if (!found?.snapshot) return;
  selectedStylePresetId = found.id;
  const snap = found.snapshot;
  const signedIn = Boolean(getCachedSessionSnapshot()?.user?.id);
  if (signedIn) {
    if (snap.borderFx && typeof snap.borderFx === 'object') {
      writePortalBorderFx(snap.borderFx);
    }
    if (snap.bubblesEnabled !== undefined) {
      writePortalBubblesEnabled(Boolean(snap.bubblesEnabled));
    }
    if (snap.bubbleLab && typeof snap.bubbleLab === 'object') {
      writePortalBubbleLab(snap.bubbleLab);
    }
  }
  applyPreviewPatch({
    colorMode: Number(snap.colorMode ?? 0),
    borderColor: typeof snap.borderColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(snap.borderColor) ? snap.borderColor : '#34e1ff',
    invertColors: Boolean(snap.invertColors),
  });
  flashPresetNotice(`Applied "${found.name}".`, rerender);
  rerender();
}

function wireBasicStyleControls(rootEl, rerender, { wireSelects = false } = {}) {
  const applyPreviewPatch = (patch) => {
    const base = basicDraft ? { ...basicDraft } : { ...getSavedBasicPrefs() };
    const next = { ...base, ...patch };
    const saved = getSavedBasicPrefs();
    basicDraft = isBasicDirty(next, saved) ? next : null;
    if (basicSavedTimer) {
      clearTimeout(basicSavedTimer);
      basicSavedTimer = null;
    }
    basicSavedFlash = null;
    previewUiPrefsToDocument(next);
  };

  rootEl.querySelectorAll('[data-errl-quick-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-errl-quick-theme');
      const p = QUICK_THEME_PRESETS.find((x) => x.id === id);
      if (!p) return;
      applyPreviewPatch({ colorMode: p.colorMode, borderColor: p.borderColor, invertColors: p.invertColors });
    });
  });

  rootEl.querySelectorAll('[data-errl-basic-save]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (basicSaving || !basicDraft) return;
      const toSave = { ...basicDraft };
      const signedIn = Boolean(getCachedSessionSnapshot()?.user?.id);
      if (!signedIn) {
        applyUiPrefsToDocument(toSave);
        basicDraft = null;
        basicSavedFlash = 'guest';
        if (basicSavedTimer) clearTimeout(basicSavedTimer);
        basicSavedTimer = setTimeout(() => {
          basicSavedTimer = null;
          basicSavedFlash = null;
          rerender();
        }, 8000);
        rerender();
        return;
      }
      basicSaving = true;
      rerender();
      try {
        await updateUiPrefs(toSave);
        basicDraft = null;
        basicSavedFlash = 'account';
        if (basicSavedTimer) clearTimeout(basicSavedTimer);
        basicSavedTimer = setTimeout(() => {
          basicSavedTimer = null;
          basicSavedFlash = null;
          rerender();
        }, 2500);
      } finally {
        basicSaving = false;
        rerender();
      }
    });
  });

  rootEl.querySelectorAll('[data-errl-basic-discard]').forEach((btn) => {
    btn.addEventListener('click', () => {
      basicDraft = null;
      previewUiPrefsToDocument(getSavedBasicPrefs());
    });
  });

  wirePresetControls(rootEl, rerender, (id) => applyPortalStylePreset(id, applyPreviewPatch, rerender));
  if (wireSelects) {
    wireCustomSelects(rootEl, (id, val) => {
      if (id === 'errl-style-preset-select' || id === 'errl-inline-style-preset-select' || id === 'errl-adv-style-preset-select') {
        applyPortalStylePreset(val, applyPreviewPatch, rerender);
      }
    });
  }

  rootEl.querySelectorAll('[data-errl-style-reset], #errl-style-reset-btn').forEach((btn) => {
    let resetTimer = null;
    const defaultLabel = btn.textContent || 'Reset';
    const disarm = () => {
      if (resetTimer) {
        clearTimeout(resetTimer);
        resetTimer = null;
      }
      if (btn.dataset.resetArmed) delete btn.dataset.resetArmed;
      btn.classList.remove('is-confirming');
      btn.textContent = defaultLabel;
      btn.setAttribute('aria-label', 'Reset style to defaults');
      document.removeEventListener('click', onDocClick, true);
    };
    const onDocClick = (ev) => {
      if (!btn.isConnected) {
        document.removeEventListener('click', onDocClick, true);
        return;
      }
      if (ev.target !== btn && !btn.contains(ev.target)) disarm();
    };
    btn.addEventListener('blur', () => {
      setTimeout(() => {
        if (document.activeElement !== btn) disarm();
      }, 0);
    });
    btn.addEventListener('click', async () => {
      if (btn.dataset.resetArmed === '1') {
        disarm();
        const defaults = { colorMode: 0, borderColor: '#34e1ff', invertColors: false };
        basicDraft = null;
        selectedStylePresetId = '';
        writePortalBorderFx({ mode: 'off', snakeEnabled: false });
        writePortalBubblesEnabled(true);
        if (getCachedSessionSnapshot()?.user?.id) {
          await updateUiPrefs(defaults);
          basicSavedFlash = 'account';
          if (basicSavedTimer) clearTimeout(basicSavedTimer);
          basicSavedTimer = setTimeout(() => {
            basicSavedTimer = null;
            basicSavedFlash = null;
            rerender();
          }, 2500);
        } else {
          clearStoredUiPrefs();
          previewUiPrefsToDocument(defaults);
        }
        rerender();
        return;
      }
      btn.dataset.resetArmed = '1';
      btn.classList.add('is-confirming');
      btn.textContent = 'Confirm?';
      btn.setAttribute('aria-label', 'Click again to confirm reset to defaults');
      document.addEventListener('click', onDocClick, true);
      resetTimer = setTimeout(disarm, 4000);
    });
  });

  rootEl.querySelectorAll('[data-errl-color-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = Number(btn.getAttribute('data-errl-color-mode'));
      applyPreviewPatch({ colorMode: nextMode });
    });
  });

  rootEl.querySelectorAll('[data-errl-neon-color], #errl-browse-neon-color').forEach((colorInput) => {
    colorInput.addEventListener('input', () => {
      applyPreviewPatch({ colorMode: 2, borderColor: colorInput.value });
    });
  });

  rootEl.querySelectorAll('[data-errl-invert-toggle]').forEach((invertInput) => {
    invertInput.addEventListener('change', () => {
      applyPreviewPatch({ invertColors: Boolean(invertInput.checked) });
    });
  });

  return applyPreviewPatch;
}

function buildDisplayStylePanelParts(prefs, user) {
  const html = buildDisplayStylePanelHtml(prefs, user);
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  return {
    basicHtml: tmp.querySelector('.errl-style-popout__section')?.innerHTML || '',
  };
}

function renderDisplayStyleFooter(footerWrap, panelEl) {
  const savedPrefs = getSavedBasicPrefs();
  const prefs = basicDraft ? { ...savedPrefs, ...basicDraft } : savedPrefs;
  const dirty = isBasicDirty(basicDraft, savedPrefs);
  const mode = Number.isInteger(prefs?.colorMode) ? prefs.colorMode : 0;
  const modeLabel = mode === 1 ? 'Mono' : mode === 2 ? 'Neon' : 'Rainbow';
  const borderColor = typeof prefs?.borderColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(prefs.borderColor)
    ? prefs.borderColor
    : '#34e1ff';
  const invert = Boolean(prefs?.invertColors);
  const bfx = readPortalBorderFx();
  const user = getCachedSessionSnapshot()?.user || null;
  const isSignedIn = Boolean(user?.id);
  const hasCustom = mode !== 0 || invert || !readPortalBubblesEnabled() || bfx.mode !== 'off' || Boolean(bfx.snakeEnabled);

  const openPopout = (nextTab) => {
    stylePopoutTab = nextTab === 'advanced' ? 'advanced' : 'basic';
    stylePanelOpen = true;
    stylePopoutCollapsed = false;
    inlineStyleOpen = false;
    restoreFoldsAfterInlineStyle();
    const dlg = document.getElementById('errl-browse-drawer');
    if (dlg && dlg.open && !drawerPreviewActive) {
      try { dlg.close(); } catch (_) {}
      document.documentElement.classList.remove('errl-browse-open');
      document.getElementById('errl-browse-edge-tab')?.classList.remove('is-hidden');
      document.getElementById('errl-browse-open')?.setAttribute('aria-expanded', 'false');
    }
    renderDisplayStyleFooter(footerWrap, panelEl);
    syncFloatingStyleFab();
  };

  if (footerWrap) {
    footerWrap.classList.toggle('is-inline-style-open', inlineStyleOpen);
    const inlineBasicHtml = `
      <div class="errl-browse-inline-style" id="errl-browse-inline-style"${inlineStyleOpen ? '' : ' hidden'}>
        <div class="errl-inline-style__head">
          <div class="errl-style-popout__title-wrap">
            <span class="errl-style-popout__dot" aria-hidden="true"></span>
            <span class="errl-style-popout__title">Style</span>
          </div>
          <div class="errl-style-popout__head-actions">
            <button type="button" class="errl-style-popout__icon-btn errl-style-popout__icon-btn--popout" data-errl-style-popout-btn aria-label="Pop out Style panel" title="Pop out">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>
            </button>
            <button type="button" class="errl-style-popout__icon-btn" data-errl-inline-style-close aria-label="Minimize Style" title="Minimize">▾</button>
          </div>
        </div>
        ${buildPopoutTabsPillHtml('basic', isSignedIn, 'Inline style mode')}
        <div class="errl-browse-mode-grid" role="group" aria-label="Site color mode">
          <button type="button" class="errl-browse-mode-card errl-browse-mode-card--rainbow${mode === 0 ? ' is-active' : ''}" data-errl-color-mode="0" aria-pressed="${mode === 0 ? 'true' : 'false'}">
            <span class="errl-browse-mode-card__swatch errl-browse-mode-card__swatch--rainbow" aria-hidden="true"></span><span>Rainbow</span>
          </button>
          <button type="button" class="errl-browse-mode-card errl-browse-mode-card--mono${mode === 1 ? ' is-active' : ''}" data-errl-color-mode="1" aria-pressed="${mode === 1 ? 'true' : 'false'}">
            <span class="errl-browse-mode-card__swatch errl-browse-mode-card__swatch--mono" aria-hidden="true"></span><span>Mono</span>
          </button>
          <button type="button" class="errl-browse-mode-card errl-browse-mode-card--neon${mode === 2 ? ' is-active' : ''}" data-errl-color-mode="2" aria-pressed="${mode === 2 ? 'true' : 'false'}">
            <span class="errl-browse-mode-card__swatch errl-browse-mode-card__swatch--neon" style="--neon-swatch:${escapeHtml(borderColor)}" aria-hidden="true"></span><span>Neon</span>
          </button>
        </div>
        ${mode === 2 ? `
          <div class="errl-browse-neon-row">
            <span class="errl-browse-neon-row__label">Neon accent</span>
            <input type="color" class="errl-vibe-color" data-errl-neon-color value="${escapeHtml(borderColor)}" aria-label="Custom neon accent color" />
            <span class="errl-browse-neon-row__hex">${escapeHtml(borderColor.toUpperCase())}</span>
          </div>
        ` : ''}
        <div class="errl-theme-preset-grid" role="group" aria-label="Quick themes">
          ${QUICK_THEME_PRESETS.map((p) => {
            const active = mode === p.colorMode && invert === p.invertColors && (p.colorMode !== 2 || borderColor.toLowerCase() === p.borderColor.toLowerCase());
            return `<button type="button" class="errl-theme-preset-chip${active ? ' is-active' : ''}" data-errl-quick-theme="${p.id}" aria-pressed="${active ? 'true' : 'false'}" style="--preset-bar:${p.bar};--preset-accent:${p.borderColor}"><span class="errl-theme-preset-chip__bar" aria-hidden="true"></span><span class="errl-theme-preset-chip__label">${escapeHtml(p.label)}</span></button>`;
          }).join('')}
        </div>
        <div class="errl-browse-toggles">
          <label class="errl-browse-toggle-row">
            <span>Invert colors (Light)</span>
            <input type="checkbox" class="errl-browse-switch" data-errl-invert-toggle${invert ? ' checked' : ''} />
          </label>
        </div>
        ${buildBasicSaveBarHtml(dirty, basicSavedFlash, basicSaving)}
        ${(!isSignedIn && basicSavedFlash === 'guest' && !dirty) ? '' : buildBasicPresetsHtml(isSignedIn, 'errl-inline-style-preset-select')}
        <div class="errl-style-popout__actions errl-style-popout__actions--basic">
          <a class="errl-browse-style__lab-link" href="/?dev=1">Errl Phone ↗</a>
          <button type="button" class="errl-browse-style__lab-link errl-browse-style__lab-link--subtle errl-style-reset-btn" data-errl-style-reset aria-label="Reset style to defaults">Reset</button>
        </div>
      </div>
    `;
    footerWrap.innerHTML = `
      ${inlineBasicHtml}
      <div class="errl-browse-foot-bar">
        <button
          type="button"
          class="errl-browse-style__summary${inlineStyleOpen || stylePanelOpen ? ' is-open' : ''}"
          id="errl-browse-style-toggle"
          aria-expanded="${inlineStyleOpen ? 'true' : 'false'}"
          aria-controls="errl-browse-inline-style"
          title="Style · ${escapeHtml(modeLabel)}"
        >
          <span>Style</span>${hasCustom ? '<span class="errl-browse-style__dot" aria-hidden="true"></span>' : ''}
        </button>
        <div class="errl-browse-foot-bar__actions">
          <button type="button" class="errl-browse-bug-btn" id="errl-browse-bug-btn" aria-label="Spot a Bug" title="Spot a Bug (Alt+Shift+B)">${BUG_ICON_SVG}</button>
          <button type="button" class="errl-browse-changelog-btn" id="errl-browse-changelog-btn" title="View ecosystem changelog &amp; copy as a dev update">Changelog</button>
        </div>
      </div>
    `;

    footerWrap.querySelector('#errl-browse-style-toggle')?.addEventListener('click', () => {
      inlineStyleOpen = !inlineStyleOpen;
      if (inlineStyleOpen) collapseFoldsForInlineStyle();
      else restoreFoldsAfterInlineStyle();
      renderDisplayStyleFooter(footerWrap, panelEl);
    });

    footerWrap.querySelector('[data-errl-inline-style-close]')?.addEventListener('click', () => {
      inlineStyleOpen = false;
      restoreFoldsAfterInlineStyle();
      renderDisplayStyleFooter(footerWrap, panelEl);
    });

    footerWrap.querySelector('[data-errl-style-popout-btn]')?.addEventListener('click', () => {
      openPopout('basic');
    });

    const inlineWrap = footerWrap.querySelector('#errl-browse-inline-style');
    if (inlineWrap && inlineStyleOpen) {
      wirePopoutTabSwitcher(inlineWrap, 'basic', (nextTab) => {
        if (nextTab === 'advanced') openPopout('advanced');
      });
      wireBasicStyleControls(inlineWrap, () => renderDisplayStyleFooter(footerWrap, panelEl), { wireSelects: true });
    }

    footerWrap.querySelector('#errl-browse-bug-btn')?.addEventListener('click', () => {
      const dlg = document.getElementById('errl-browse-drawer');
      if (dlg && dlg.open) {
        try { dlg.close(); } catch (_) {}
      }
      openSpotABug();
    });

    footerWrap.querySelector('#errl-browse-changelog-btn')?.addEventListener('click', () => {
      openChangelogDialog();
    });
  }

  if (panelEl) {
    panelEl.hidden = !stylePanelOpen;
    panelEl.classList.toggle('is-collapsed', stylePopoutCollapsed);
    if (!stylePanelOpen) {
      const surface = panelEl.querySelector('.errl-style-popout__surface');
      if (surface) surface.remove();
      return;
    }
    if (stylePopoutPos && window.innerWidth > 640) {
      panelEl.style.left = `${stylePopoutPos.x}px`;
      panelEl.style.top = `${stylePopoutPos.y}px`;
      panelEl.style.right = 'auto';
      panelEl.style.bottom = 'auto';
    } else {
      panelEl.style.left = '';
      panelEl.style.top = '';
      panelEl.style.right = '';
      panelEl.style.bottom = '';
    }

    // Build persistent outer surface ONCE so Audio Wave SVG attached to panelEl is never wiped on state updates
    let surfaceEl = panelEl.querySelector('.errl-style-popout__surface');
    if (!surfaceEl) {
      surfaceEl = document.createElement('div');
      surfaceEl.className = 'errl-style-popout__surface';
      surfaceEl.innerHTML = `
        <div class="errl-style-popout__head" id="errl-style-popout-drag">
          <div class="errl-style-popout__title-wrap">
            <span class="errl-style-popout__dot" aria-hidden="true"></span>
            <span class="errl-style-popout__title">Style</span>
          </div>
          <span class="errl-style-popout__vibe-bar" aria-hidden="true"></span>
          <div class="errl-style-popout__head-actions">
            <button type="button" class="errl-style-popout__icon-btn" id="errl-style-popout-collapse" aria-label="Minimize Style" title="Minimize">▾</button>
            <button type="button" class="errl-style-popout__icon-btn" id="errl-style-popout-close" aria-label="Close Style panel" title="Close">✕</button>
          </div>
        </div>
        <div class="errl-style-popout__tabs">
          ${buildPopoutTabsPillHtml(stylePopoutTab, isSignedIn, 'Style mode')}
        </div>
        <div class="errl-style-popout__body"></div>
      `;
      panelEl.insertBefore(surfaceEl, panelEl.firstChild);

      const dragBar = surfaceEl.querySelector('#errl-style-popout-drag');
      if (dragBar && window.innerWidth > 640) {
        dragBar.addEventListener('pointerdown', (ev) => {
          if (ev.target.closest?.('button')) return;
          const rect = panelEl.getBoundingClientRect();
          const ox = ev.clientX - rect.left;
          const oy = ev.clientY - rect.top;
          dragBar.setPointerCapture?.(ev.pointerId);
          const onMove = (m) => {
            const x = Math.max(8, Math.min(window.innerWidth - rect.width - 8, m.clientX - ox));
            const y = Math.max(8, Math.min(window.innerHeight - 60, m.clientY - oy));
            stylePopoutPos = { x, y };
            panelEl.style.left = `${x}px`;
            panelEl.style.top = `${y}px`;
            panelEl.style.right = 'auto';
            panelEl.style.bottom = 'auto';
          };
          const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
          };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
        });
      }

      surfaceEl.querySelector('#errl-style-popout-collapse')?.addEventListener('click', () => {
        stylePopoutCollapsed = !stylePopoutCollapsed;
        renderDisplayStyleFooter(footerWrap, panelEl);
      });

      surfaceEl.querySelector('#errl-style-popout-close')?.addEventListener('click', () => {
        stylePanelOpen = false;
        styleControlsUnlocked = false;
        window.dispatchEvent(new Event('errl:close-browse-drawer-preview'));
        renderDisplayStyleFooter(footerWrap, panelEl);
        syncFloatingStyleFab();
      });
    }

    const collapseBtn = surfaceEl.querySelector('#errl-style-popout-collapse');
    if (collapseBtn) {
      collapseBtn.textContent = stylePopoutCollapsed ? '▴' : '▾';
      collapseBtn.setAttribute('aria-label', stylePopoutCollapsed ? 'Expand Style' : 'Minimize Style');
      collapseBtn.title = stylePopoutCollapsed ? 'Expand' : 'Minimize';
    }
    const tabsWrap = surfaceEl.querySelector('.errl-style-popout__tabs');
    const bodyEl = surfaceEl.querySelector('.errl-style-popout__body');
    if (tabsWrap) tabsWrap.hidden = stylePopoutCollapsed;
    if (bodyEl) bodyEl.hidden = stylePopoutCollapsed;
    if (stylePopoutCollapsed) return;

    const advTabBtn = surfaceEl.querySelector('.errl-popout-tabs-btn[data-errl-style-tab="advanced"]');
    if (advTabBtn) advTabBtn.textContent = isSignedIn ? 'Advanced' : 'Advanced 🔒';
    wirePopoutTabSwitcher(surfaceEl, stylePopoutTab, (nextTab) => {
      if (nextTab === 'basic' || nextTab === 'advanced') {
        stylePopoutTab = nextTab;
        renderDisplayStyleFooter(footerWrap, panelEl);
      }
    });

    const freshHtml = buildDisplayStylePanelHtml(prefs, user);
    const tmp = document.createElement('div');
    tmp.innerHTML = freshHtml;
    const nextBodyInner = tmp.querySelector('.errl-style-popout__body')?.innerHTML || '';
    if (bodyEl) bodyEl.innerHTML = nextBodyInner;

    const applyBasicPreviewPatch = wireBasicStyleControls(panelEl, () => renderDisplayStyleFooter(footerWrap, panelEl));

    panelEl.querySelector('#errl-browse-lock-btn')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      styleControlsUnlocked = !styleControlsUnlocked;
      renderDisplayStyleFooter(footerWrap, panelEl);
    });

    const guardWrap = panelEl.querySelector('.errl-pslider-guard.is-locked');
    if (guardWrap) {
      let downX = 0;
      let downY = 0;
      let downAt = 0;
      guardWrap.addEventListener('pointerdown', (ev) => {
        if (ev.target.closest?.('#errl-browse-lock-btn')) return;
        downX = ev.clientX;
        downY = ev.clientY;
        downAt = performance.now();
      });
      guardWrap.addEventListener('pointerup', (ev) => {
        if (ev.target.closest?.('#errl-browse-lock-btn')) return;
        if (Math.hypot(ev.clientX - downX, ev.clientY - downY) <= 8 && performance.now() - downAt <= 350) {
          styleControlsUnlocked = true;
          renderDisplayStyleFooter(footerWrap, panelEl);
        }
      });
    }

    panelEl.querySelectorAll('[data-errl-snake-growth]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextGm = btn.getAttribute('data-errl-snake-growth');
        if (nextGm) {
          writePortalBorderFx({ snakeGrowthMode: nextGm });
          renderDisplayStyleFooter(footerWrap, panelEl);
        }
      });
    });

    const snakeRail = panelEl.querySelector('#errl-browse-snake-rail');
    if (snakeRail) {
      snakeRail.addEventListener('input', () => {
        const v = Math.round(Number(snakeRail.value));
        const labelB = snakeRail.closest('.errl-browse-slider-row')?.querySelector('b');
        if (labelB) labelB.textContent = v === 0 ? 'Off' : `${v}px`;
        writePortalBorderFx({ snakeRailWidth: v });
      });
    }

    const snakeCount = panelEl.querySelector('#errl-browse-snake-count');
    if (snakeCount) {
      snakeCount.addEventListener('input', () => {
        const v = Math.round(Number(snakeCount.value));
        const labelB = snakeCount.closest('.errl-browse-slider-row')?.querySelector('b');
        if (labelB) labelB.textContent = v === 0 ? 'Solo' : `${v}%`;
        writePortalBorderFx({ snakeCount: v });
      });
    }

    panelEl.querySelectorAll('[data-errl-snake-pos]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextPos = btn.getAttribute('data-errl-snake-pos');
        if (nextPos) {
          writePortalBorderFx({ snakePosition: nextPos });
          renderDisplayStyleFooter(footerWrap, panelEl);
        }
      });
    });

    const snakeRideWave = panelEl.querySelector('[data-errl-snake-ride-wave]');
    if (snakeRideWave) {
      snakeRideWave.addEventListener('change', () => {
        writePortalBorderFx({ snakeRideWave: Boolean(snakeRideWave.checked) });
        renderDisplayStyleFooter(footerWrap, panelEl);
      });
    }

    const scrollLockToggle = panelEl.querySelector('[data-errl-scroll-lock]');
    if (scrollLockToggle) {
      scrollLockToggle.addEventListener('change', () => {
        const on = Boolean(scrollLockToggle.checked);
        writeMobileLockEnabled(on);
        styleControlsUnlocked = !on;
        renderDisplayStyleFooter(footerWrap, panelEl);
      });
    }

    const bubblesInput = panelEl.querySelector('[data-errl-bubbles-toggle]');
    if (bubblesInput) {
      bubblesInput.addEventListener('change', () => {
        writePortalBubblesEnabled(Boolean(bubblesInput.checked));
        renderDisplayStyleFooter(footerWrap, panelEl);
      });
    }

    const snakeInput = panelEl.querySelector('[data-errl-snake-toggle]');
    if (snakeInput) {
      snakeInput.addEventListener('change', () => {
        writePortalBorderFx({ snakeEnabled: Boolean(snakeInput.checked) });
        renderDisplayStyleFooter(footerWrap, panelEl);
      });
    }

    const bubblesFold = panelEl.querySelector('#errl-browse-bubbles-fold');
    if (bubblesFold) {
      bubblesFold.addEventListener('toggle', () => {
        bubblesFoldOpen = Boolean(bubblesFold.open);
      });
    }

    const snakeFold = panelEl.querySelector('#errl-browse-snake-fold');
    if (snakeFold) {
      snakeFold.addEventListener('toggle', () => {
        snakeFoldOpen = Boolean(snakeFold.open);
      });
    }

    const bfxFold = panelEl.querySelector('#errl-browse-bfx-fold');
    if (bfxFold) {
      bfxFold.addEventListener('toggle', () => {
        bfxFoldOpen = Boolean(bfxFold.open);
      });
    }

    panelEl.querySelector('#errl-bfx-pause-btn')?.addEventListener('click', () => {
      const cur = readPortalBorderFx();
      if (cur.mode === 'audio') writePortalBorderFx({ audioPaused: !cur.audioPaused });
      else writePortalBorderFx({ fxPaused: !cur.fxPaused });
      renderDisplayStyleFooter(footerWrap, panelEl);
    });

    panelEl.querySelector('#errl-bfx-mic-btn')?.addEventListener('click', async () => {
      const res = await togglePortalAudioMic();
      portalMicError = res?.error || '';
      renderDisplayStyleFooter(footerWrap, panelEl);
    });

    panelEl.querySelector('#errl-bfx-audio-color')?.addEventListener('input', (ev) => {
      const val = ev.target.value;
      writePortalBorderFx({ audioColor: val, audioStyle: 'color' });
      const hexSpan = ev.target.closest('.errl-browse-neon-row')?.querySelector('.errl-browse-neon-row__hex');
      if (hexSpan) hexSpan.textContent = val.toUpperCase();
    });

    panelEl.querySelector('#errl-bfx-static-color')?.addEventListener('input', (ev) => {
      const val = ev.target.value;
      writePortalBorderFx({ staticColor: val, staticStyle: 'color', staticMono: false });
      const hexSpan = ev.target.closest('.errl-browse-neon-row')?.querySelector('.errl-browse-neon-row__hex');
      if (hexSpan) hexSpan.textContent = val.toUpperCase();
    });

    panelEl.querySelector('[data-errl-bfx-audio-corners]')?.addEventListener('change', (ev) => {
      writePortalBorderFx({ audioPulseCorners: Boolean(ev.target.checked) });
    });
    panelEl.querySelector('[data-errl-bfx-static-crt]')?.addEventListener('change', (ev) => {
      writePortalBorderFx({ staticCrt: Boolean(ev.target.checked) });
    });
    panelEl.querySelector('[data-errl-bfx-static-anim]')?.addEventListener('change', (ev) => {
      writePortalBorderFx({ staticAnimated: Boolean(ev.target.checked) });
      renderDisplayStyleFooter(footerWrap, panelEl);
    });
    panelEl.querySelector('[data-errl-bfx-fx-reverse]')?.addEventListener('change', (ev) => {
      writePortalBorderFx({ fxReverse: Boolean(ev.target.checked) });
    });

    const wireRange = (sel, key, fmt) => {
      const el = panelEl.querySelector(sel);
      if (!el) return;
      el.addEventListener('input', () => {
        const v = Number(el.value);
        const labelB = el.closest('.errl-browse-slider-row')?.querySelector('b');
        if (labelB) labelB.textContent = fmt(v);
        writePortalBorderFx({ [key]: v });
      });
    };
    wireRange('#errl-bfx-audio-gain', 'audioGain', (v) => `${v.toFixed(1)}×`);
    wireRange('#errl-bfx-audio-freq', 'audioFreq', (v) => `${v.toFixed(1)}×`);
    wireRange('#errl-bfx-audio-width', 'audioWidth', (v) => `${v.toFixed(1)}px`);
    wireRange('#errl-bfx-static-speed', 'staticAnimSpeed', (v) => `${Math.round(v)}`);
    wireRange('#errl-bfx-static-width', 'staticWidth', (v) => `${Math.round(v)}px`);
    wireRange('#errl-bfx-fx-width', 'fxWidth', (v) => `${v.toFixed(1)}px`);
    wireRange('#errl-bfx-fx-speed', 'fxSpeed', (v) => `${v.toFixed(1)}×`);

    wireCustomSelects(panelEl, (id, val) => {
      if (id === 'errl-style-preset-select' || id === 'errl-inline-style-preset-select' || id === 'errl-adv-style-preset-select') {
        applyPortalStylePreset(val, applyBasicPreviewPatch, () => renderDisplayStyleFooter(footerWrap, panelEl));
        return;
      } else if (id === 'errl-browse-snake-head') {
        writePortalBorderFx({ snakeHead: val });
      } else if (id === 'errl-bfx-audio-shape') {
        writePortalBorderFx({ audioShape: val });
      } else if (id === 'errl-bfx-audio-band') {
        writePortalBorderFx({ audioBand: val });
      } else if (id === 'errl-bfx-audio-style') {
        writePortalBorderFx({ audioStyle: val });
      } else if (id === 'errl-bfx-static-style') {
        writePortalBorderFx({ staticStyle: val, staticMono: val === 'mono' });
      } else if (id === 'errl-browse-bubble-form') {
        writePortalBubbleLab({ form: val, activeForms: [val], mixForms: false });
      } else if (id === 'errl-browse-bubble-fill') {
        writePortalBubbleLab({ fillStyle: val, activeFills: [val], blendFills: false });
      } else if (id === 'errl-browse-bubble-finish') {
        writePortalBubbleLab({ finish: val, activeFinishes: [val], mixFinishes: false });
      } else if (id === 'errl-browse-bubble-palette') {
        writePortalBubbleLab({ palette: val, activePalettes: [val], mixPalettes: false });
      } else if (id === 'errl-browse-bubble-backdrop') {
        writePortalBubbleLab({ backdrop: val });
      }
      renderDisplayStyleFooter(footerWrap, panelEl);
    });

    panelEl.querySelectorAll('[data-errl-bubble-interaction]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-errl-bubble-interaction');
        if (nextMode) {
          writePortalBubbleLab({ interaction: nextMode });
          renderDisplayStyleFooter(footerWrap, panelEl);
        }
      });
    });

    const bubbleAttractInput = panelEl.querySelector('[data-errl-bubble-attract]');
    if (bubbleAttractInput) {
      bubbleAttractInput.addEventListener('change', () => {
        writePortalBubbleLab({ attract: Boolean(bubbleAttractInput.checked) });
        renderDisplayStyleFooter(footerWrap, panelEl);
      });
    }

    const bubbleRipplesInput = panelEl.querySelector('[data-errl-bubble-ripples]');
    if (bubbleRipplesInput) {
      bubbleRipplesInput.addEventListener('change', () => {
        writePortalBubbleLab({ ripples: Boolean(bubbleRipplesInput.checked) });
        renderDisplayStyleFooter(footerWrap, panelEl);
      });
    }

    const snakeSpeed = panelEl.querySelector('#errl-browse-snake-speed');
    if (snakeSpeed) {
      snakeSpeed.addEventListener('input', () => {
        const v = Number(snakeSpeed.value);
        const labelB = snakeSpeed.closest('.errl-browse-slider-row')?.querySelector('b');
        if (labelB) labelB.textContent = `${v.toFixed(2)}×`;
        writePortalBorderFx({ snakeSpeed: v });
      });
    }

    const bubbleCount = panelEl.querySelector('#errl-browse-bubble-count');
    if (bubbleCount) {
      bubbleCount.addEventListener('input', () => {
        const v = Math.round(Number(bubbleCount.value));
        const labelB = bubbleCount.closest('.errl-browse-slider-row')?.querySelector('b');
        if (labelB) labelB.textContent = `${v}`;
        writePortalBubbleLab({ count: v });
      });
    }

    const bubbleSpeed = panelEl.querySelector('#errl-browse-bubble-speed');
    if (bubbleSpeed) {
      bubbleSpeed.addEventListener('input', () => {
        const v = Number(bubbleSpeed.value);
        const labelB = bubbleSpeed.closest('.errl-browse-slider-row')?.querySelector('b');
        if (labelB) labelB.textContent = `${v.toFixed(2)}×`;
        writePortalBubbleLab({ riseSpeed: v });
      });
    }

    panelEl.querySelectorAll('[data-errl-snake-target]').forEach((input) => {
      input.addEventListener('change', () => {
        const key = input.getAttribute('data-errl-snake-target');
        if (key) {
          const on = Boolean(input.checked);
          writePortalBorderFx({ snakeTargets: { [key]: on } });
          if (on && key === 'drawer') {
            window.dispatchEvent(new Event('errl:open-browse-drawer-preview'));
          }
          renderDisplayStyleFooter(footerWrap, panelEl);
        }
      });
    });

    panelEl.querySelectorAll('[data-errl-bfx-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-errl-bfx-mode');
        if (nextMode) {
          writePortalBorderFx({ mode: nextMode });
          renderDisplayStyleFooter(footerWrap, panelEl);
        }
      });
    });

    panelEl.querySelectorAll('[data-errl-bfx-target]').forEach((input) => {
      input.addEventListener('change', () => {
        const key = input.getAttribute('data-errl-bfx-target');
        if (key) {
          const on = Boolean(input.checked);
          writePortalBorderFx({ targets: { [key]: on } });
          if (on && (key === 'drawer' || key === 'divider')) {
            window.dispatchEvent(new Event('errl:open-browse-drawer-preview'));
          }
          renderDisplayStyleFooter(footerWrap, panelEl);
        }
      });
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

    const forumOrigin = getForumOrigin();
    const rowsHtml = PORTAL_CHANGELOG.map((u) => {
      const scope = String(u.scope || 'Portal');
      const heading = u.headline || u.title;
      const updateBadge = Number.isFinite(Number(u.updateNumber))
        ? `<span class="errl-changelog__update-badge">Update #${escapeHtml(String(u.updateNumber))}</span>`
        : '';
      const highlightsHtml = Array.isArray(u.highlights) && u.highlights.length
        ? `<ul class="errl-changelog__highlights">${u.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>`
        : '';
      const devlogLink = u.devlogUrl
        ? `<a class="errl-changelog__devlog-link" href="${escapeHtml(forumOrigin + u.devlogUrl)}">Full Devlog ↗</a>`
        : '';
      return `
        <li class="errl-changelog__item${updateBadge ? ' is-major' : ''}" data-scope="${escapeHtml(scope.toLowerCase())}">
          <span class="errl-changelog__meta">
            ${updateBadge}
            <span class="errl-changelog__date">${escapeHtml(u.date)}</span>
            <span class="errl-browse-updates__scope errl-browse-updates__scope--${escapeHtml(scope.toLowerCase())}">${escapeHtml(scope)}</span>
            ${devlogLink}
          </span>
          <span class="errl-changelog__text">${escapeHtml(heading)}</span>
          ${highlightsHtml}
        </li>
      `;
    }).join('');

    dlg.innerHTML = `
      <div class="errl-changelog__sheet">
        <div class="errl-changelog__head">
          <div>
            <span class="errl-browse-drawer__kicker">Errl Ecosystem · Guest Friendly</span>
            <h2 class="errl-changelog__title">What's New &amp; Changelog (${PORTAL_CHANGELOG.length})</h2>
          </div>
          <div class="errl-changelog__head-actions">
            <button type="button" class="errl-changelog__copy" id="errl-changelog-copy" title="Copy entries as Markdown bullets for a dev update post">Copy Markdown</button>
            <button type="button" class="errl-browse-drawer__close" id="errl-changelog-close" aria-label="Close changelog">✕</button>
          </div>
        </div>
        <div class="errl-changelog__filters" role="group" aria-label="Filter changelog by site">
          <button type="button" class="errl-changelog__filter is-active" data-cl-filter="all">All</button>
          <button type="button" class="errl-changelog__filter" data-cl-filter="both">Both</button>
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
      const md = visible.map((u) => {
        const num = Number.isFinite(Number(u.updateNumber)) ? ` (Update #${u.updateNumber})` : '';
        const head = `- **${u.date}** [${u.scope || 'Portal'}]${num} ${u.headline || u.title}`;
        if (Array.isArray(u.highlights) && u.highlights.length) {
          return `${head}\n${u.highlights.map((h) => `  - ${h}`).join('\n')}`;
        }
        return head;
      }).join('\n');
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

if (typeof window !== 'undefined') {
  window.errlOpenChangelog = openChangelogDialog;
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
      `<span class="errl-account-trigger__handle">${escapeHtml(user.username)}</span>` +
      badgeHtml;
    const unreadText = unread > 0 ? `, ${unread} unread` : '';
    btn.setAttribute('aria-label', `Errl account — signed in as ${user.username}${unreadText}`);
    btn.title = `Your Errl account (${user.username})`;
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

function formatNotifTimeAgo(timestamp) {
  const diff = Math.max(0, Date.now() - Number(timestamp || 0));
  const mins = Math.floor(diff / 60000);
  const hrs = Math.floor(mins / 60);
  const days = Math.floor(hrs / 24);
  if (days > 0) return `${days}d ago`;
  if (hrs > 0) return `${hrs}h ago`;
  if (mins > 0) return `${mins}m ago`;
  return 'just now';
}

function formatPortalNotification(n, forumOrigin) {
  const actor = n.actor_username || 'Someone';
  const cat = n.target_post_category || 'post';
  const postPath = (c) => {
    if (c === 'art' || c === 'nostalgia') return '/art-nostalgia';
    if (c === 'bugs' || c === 'rant') return '/bugs-rant';
    if (c === 'lore' || c === 'memories') return '/lore-memories';
    return `/${c}`;
  };
  let path = '';
  let label = 'Forum notification';

  if (n.type === 'welcome' && n.target_type === 'account') {
    path = '/account';
    label = 'Account setup';
  } else if (n.type === 'navigation_tip' && n.target_type === 'system') {
    label = 'Notifications are in the Messages icon on Forum & Alerts here on Portal.';
  } else if (n.type === 'broadcast' && n.target_type === 'system') {
    label = String(n.target_id || 'Forum update');
  } else if (n.type === 'admin_signup' && n.target_type === 'user') {
    path = `/profile/${n.target_id}`;
    label = `New user signed up: ${actor}`;
  } else if (n.type === 'new_visitor') {
    path = '/admin?tab=system%20log';
    label = n.actor_username ? `${actor} started exploring` : 'New visitor exploring';
  } else if (n.type === 'admin_post') {
    path = n.target_type === 'post' ? `${postPath(cat)}/${n.target_id}` : '/feed';
    label = `New ${cat} post by ${actor}`;
  } else if (n.type === 'new_forum_thread') {
    path = `/lobby/${n.target_id}`;
    label = `${actor} started a new thread`;
  } else if (n.type === 'new_content' && n.target_type === 'post') {
    path = `${postPath(cat)}/${n.target_id}`;
    label = `${actor} posted in ${cat}`;
  } else if (n.type === 'reply') {
    path = n.target_type === 'project' ? `/projects/${n.target_id}` : `/lobby/${n.target_id}`;
    label = `${actor} replied`;
  } else if (n.type === 'comment') {
    if (n.target_type === 'event') path = `/events/${n.target_id}`;
    else if (n.target_type === 'project') path = `/projects/${n.target_id}`;
    else if (n.target_type === 'music_post') path = `/music/${n.target_id}`;
    else if (n.target_type === 'dev_log') path = `/devlog/${n.target_id}`;
    else if (n.target_type === 'timeline_update') path = `/announcements/${n.target_id}`;
    else path = `/${n.target_type}/${n.target_id}`;
    label = `${actor} commented on a post`;
  } else if (n.type === 'rsvp') {
    path = `/events/${n.target_id}`;
    label = `${actor} is attending your event`;
  } else if (n.type === 'event_invite') {
    path = `/events/${n.target_id}`;
    label = `${actor} invited you to an event`;
  } else if (n.type === 'like') {
    path = n.target_type === 'post' ? `${postPath(cat)}/${n.target_id}` : '/feed';
    label = `${actor} liked your post`;
  } else if (n.type === 'mention') {
    path = n.target_type === 'post' ? `${postPath(cat)}/${n.target_id}` : '/feed';
    label = `${actor} mentioned you`;
  } else if (n.type === 'private_message' && n.target_type === 'dm_conversation') {
    path = `/messages?conversation=${encodeURIComponent(n.target_id)}`;
    label = `${actor} sent you a message`;
  } else if (n.type === 'conversation_participant_left') {
    path = `/messages?conversation=${encodeURIComponent(n.target_id)}`;
    label = `${actor} left a conversation`;
  } else if (n.type === 'conversation_deleted') {
    path = '/messages';
    label = `Conversation deleted by ${actor}`;
  }

  return {
    label,
    href: path ? `${forumOrigin}${path}` : '',
    timeAgo: formatNotifTimeAgo(n.created_at),
  };
}

function renderAlertLabelHtml(label, actorUsername) {
  const safeLabel = escapeHtml(label);
  if (!actorUsername) return safeLabel;
  const safeActor = escapeHtml(actorUsername);
  if (!safeLabel.includes(safeActor)) return safeLabel;
  const color = getUsernameColorHex(actorUsername, null);
  return safeLabel.split(safeActor).join(`<span style="color:${escapeHtml(color)};font-weight:700;">${safeActor}</span>`);
}

let portalAlertsOpen = false;
let portalNotifState = { loading: false, loaded: false, items: [], unreadCount: 0 };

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
    const unread = portalNotifState.loaded
      ? portalNotifState.unreadCount
      : Number(user.unreadNotifications || 0);
    const moodLine =
      user.profileMoodText || user.profileMoodEmoji
        ? `<span class="errl-browse-account__mood" style="--account-mood-accent:${escapeHtml(moodTheme.accent)}">${escapeHtml(user.profileMoodEmoji || '✨')} ${escapeHtml(user.profileMoodText || '')}</span>`
        : user.profileHeadline
          ? `<span class="errl-browse-account__mood">${escapeHtml(user.profileHeadline)}</span>`
          : '';

    const profileHref = `${forumOrigin}/profile/${encodeURIComponent(user.username)}`;
    const editAvatarHref = `${forumOrigin}/account?tab=profile&subtab=avatar`;
    const messagesHref = `${forumOrigin}/messages`;

    const buildAlertsPanelHtml = () => {
      if (!portalAlertsOpen) return '';
      let bodyHtml = '';
      if (portalNotifState.loading && !portalNotifState.loaded) {
        bodyHtml = '<div class="errl-alerts-empty">Loading alerts…</div>';
      } else if (!portalNotifState.items.length) {
        bodyHtml = '<div class="errl-alerts-empty">No notifications yet.</div>';
      } else {
        bodyHtml = `<ul class="errl-alerts-list">${portalNotifState.items
          .map((n) => {
            const { label, href, timeAgo } = formatPortalNotification(n, forumOrigin);
            const labelHtml = renderAlertLabelHtml(label, n.actor_username);
            const unreadClass = !n.read_at ? ' is-unread' : '';
            return `
              <li class="errl-alerts-item${unreadClass}">
                ${
                  href
                    ? `<a class="errl-alerts-item__link" href="${escapeHtml(href)}" data-notif-id="${escapeHtml(n.id)}"><span class="errl-alerts-item__text">${labelHtml}</span><span class="errl-alerts-item__time">${escapeHtml(timeAgo)}</span></a>`
                    : `<div class="errl-alerts-item__link"><span class="errl-alerts-item__text">${labelHtml}</span><span class="errl-alerts-item__time">${escapeHtml(timeAgo)}</span></div>`
                }
                <button type="button" class="errl-alerts-item__del" data-notif-del="${escapeHtml(n.id)}" title="Delete notification" aria-label="Delete notification">✕</button>
              </li>
            `;
          })
          .join('')}</ul>`;
      }
      return `
        <div class="errl-alerts-panel" id="errl-portal-alerts-panel" role="region" aria-label="Forum notifications">
          <div class="errl-alerts-panel__head">
            <span class="errl-alerts-panel__title">Alerts${unread > 0 ? ` (${unread})` : ''}</span>
            <div class="errl-alerts-panel__head-btns">
              <button type="button" class="errl-alerts-mini-btn" id="errl-alerts-refresh" title="Refresh alerts">↻</button>
              <button type="button" class="errl-alerts-mini-btn" id="errl-alerts-mark-all"${unread > 0 ? '' : ' disabled'}>Mark read</button>
              <button type="button" class="errl-alerts-mini-btn" id="errl-alerts-clear"${portalNotifState.items.length ? '' : ' disabled'}>Clear</button>
            </div>
          </div>
          ${bodyHtml}
        </div>
      `;
    };

    container.style.setProperty('--account-accent', usernameColor);
    container.innerHTML = `
      <section class="errl-browse-account errl-browse-account--popout" data-ui-part="browse-account-hub" aria-label="Signed-in Errl account"
        style="--account-username-color:${escapeHtml(usernameColor)};--account-role-color:${escapeHtml(roleMeta.color)};--account-mood-gradient:${escapeHtml(moodTheme.gradient)};">
        <div class="errl-browse-account__top">
          ${
            avatarSrc
              ? `<img class="errl-browse-account__avatar errl-browse-account__avatar--bare" src="${escapeHtml(avatarSrc)}" alt="${escapeHtml(user.username)} avatar" width="38" height="38" />`
              : `<span class="errl-browse-account__avatar-fallback" aria-hidden="true">${escapeHtml(initial)}</span>`
          }
          <div class="errl-browse-account__meta">
            <div class="errl-browse-account__name-row">
              <a class="errl-browse-account__handle" href="${escapeHtml(profileHref)}">${escapeHtml(user.username)}</a>
              <span class="errl-browse-account__role">${escapeHtml(roleMeta.label)}</span>
            </div>
            ${moodLine}
          </div>
        </div>
        <div class="errl-browse-account__actions">
          <a class="errl-account-chip errl-account-chip--primary" href="${escapeHtml(profileHref)}">Profile ↗</a>
          <button type="button" class="errl-account-chip${portalAlertsOpen ? ' is-active' : ''}" id="errl-browse-alerts-btn" aria-expanded="${portalAlertsOpen ? 'true' : 'false'}" aria-controls="errl-portal-alerts-panel">
            Alerts${unread > 0 ? ` <span class="errl-account-chip__badge">${unread > 99 ? '99+' : unread}</span>` : ''}
          </button>
          <a class="errl-account-chip" href="${escapeHtml(messagesHref)}" title="Open Forum Direct Messages">Messages ↗</a>
          <button type="button" class="errl-account-chip" id="errl-browse-signout">Sign out</button>
        </div>
        <div class="errl-browse-account__actions errl-browse-account__actions--edit" role="group" aria-label="Edit your looks">
          <a class="errl-account-chip" href="/errl-designer/" title="Open Errl Designer to customize your full-body Errl or face avatar">Edit Errl</a>
          <a class="errl-account-chip" href="${escapeHtml(editAvatarHref)}" title="Change the face avatar shown next to your Forum posts">Edit Forum Avatar ↗</a>
        </div>
        ${buildAlertsPanelHtml()}
      </section>
    `;

    const refreshAlerts = async () => {
      portalNotifState.loading = true;
      renderAccountPopover(container, getCachedSessionSnapshot());
      const res = await fetchNotifications();
      portalNotifState = {
        loading: false,
        loaded: true,
        items: res.items || [],
        unreadCount: res.unreadCount || 0,
      };
      renderAccountPopover(container, getCachedSessionSnapshot());
    };

    const alertsBtn = container.querySelector('#errl-browse-alerts-btn');
    if (alertsBtn) {
      alertsBtn.addEventListener('click', () => {
        portalAlertsOpen = !portalAlertsOpen;
        if (portalAlertsOpen) {
          refreshAlerts();
        } else {
          renderAccountPopover(container, getCachedSessionSnapshot());
        }
      });
    }

    container.querySelector('#errl-alerts-refresh')?.addEventListener('click', refreshAlerts);
    container.querySelector('#errl-alerts-mark-all')?.addEventListener('click', async () => {
      const res = await markNotificationRead({ all: true });
      if (res.ok) {
        portalNotifState.unreadCount = 0;
        portalNotifState.items = portalNotifState.items.map((n) => ({ ...n, read_at: Date.now() }));
        renderAccountPopover(container, getCachedSessionSnapshot());
      }
    });
    container.querySelector('#errl-alerts-clear')?.addEventListener('click', async () => {
      if (!window.confirm('Clear all notifications?')) return;
      const res = await clearNotifications();
      if (res.ok) {
        portalNotifState.unreadCount = 0;
        portalNotifState.items = [];
        renderAccountPopover(container, getCachedSessionSnapshot());
      }
    });
    container.querySelectorAll('[data-notif-id]').forEach((link) => {
      link.addEventListener('click', () => {
        const id = link.getAttribute('data-notif-id');
        if (id) markNotificationRead({ id });
      });
    });
    container.querySelectorAll('[data-notif-del]').forEach((btn) => {
      btn.addEventListener('click', async (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const id = btn.getAttribute('data-notif-del');
        if (!id) return;
        btn.disabled = true;
        const res = await deleteNotification(id);
        if (res.ok) {
          portalNotifState.items = portalNotifState.items.filter((n) => String(n.id) !== String(id));
          portalNotifState.unreadCount = res.unreadCount;
          renderAccountPopover(container, getCachedSessionSnapshot());
        }
      });
    });

    const signoutBtn = container.querySelector('#errl-browse-signout');
    if (signoutBtn) {
      signoutBtn.addEventListener('click', async () => {
        signoutBtn.disabled = true;
        signoutBtn.textContent = 'Signing out…';
        portalAlertsOpen = false;
        portalNotifState = { loading: false, loaded: false, items: [], unreadCount: 0 };
        await logout();
      });
    }
  } else {
    const signupUrl = getForumLoginUrl('signup');
    const forgotUrl = getForumLoginUrl('forgot');
    const googleUrl = getForumGoogleAuthUrl();

    container.style.removeProperty('--account-accent');
    container.innerHTML = `
      <section class="errl-browse-account errl-browse-account--popout" data-ui-part="browse-account-hub" aria-label="Errl account sign in">
        <p class="errl-browse-account__kicker">
          <strong>Errl Account</strong> · One login for Portal + Forum — back up phone presets &amp; share your avatar.
        </p>
        <a class="errl-account-chip errl-account-chip--primary" href="${escapeHtml(googleUrl)}" style="width:100%;justify-content:center;gap:8px;margin-bottom:8px;box-sizing:border-box;" title="Sign in or join using your Google account">
          <svg viewBox="0 0 18 18" width="14" height="14" aria-hidden="true" focusable="false"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.83.86-3.04.86-2.34 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.96 10.71a5.41 5.41 0 0 1 0-3.42V4.96H.96a9 9 0 0 0 0 8.08l3-2.33z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0A9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58z"/></svg>
          <span>Continue with Google</span>
        </a>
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
            <a class="errl-account-chip" href="${escapeHtml(signupUrl)}" title="Create a new Errl account on the Forum">Create Account ↗</a>
            <a class="errl-account-chip" href="${escapeHtml(forgotUrl)}" title="Reset your password">Forgot?</a>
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
    const profileEditHref = `${forumOrigin}/account?tab=profile`;
    const accountHref = `${forumOrigin}/account?tab=account`;
    const avatarHtml = avatarSrc
      ? `<img class="errl-browse-mini__avatar" src="${escapeHtml(avatarSrc)}" alt="" width="38" height="38" />`
      : `<span class="errl-browse-mini__avatar errl-browse-mini__avatar--fallback" aria-hidden="true">${escapeHtml(initial)}</span>`;

    return `
      <div class="errl-browse-mini" style="--mini-accent:${escapeHtml(color)};">
        ${avatarHtml}
        <div class="errl-browse-mini__body">
          <div class="errl-browse-mini__top">
            <span class="errl-browse-mini__hi">Hi, <button type="button" class="errl-browse-mini__name errl-browse-author-btn" id="errl-browse-mini-user-btn" style="--author-color:${escapeHtml(color)};" title="Preview your forum profile card">${escapeHtml(user.username)}</button></span>
            <button type="button" class="errl-browse-mini__signout" id="errl-browse-mini-signout">Sign out</button>
          </div>
          <div class="errl-browse-mini__links">
            <a class="errl-browse-mini__chip" href="${escapeHtml(profileEditHref)}">Profile ↗</a>
            <a class="errl-browse-mini__chip" href="${escapeHtml(profileHref)}">View Profile ↗</a>
            <a class="errl-browse-mini__chip" href="${escapeHtml(accountHref)}">Settings ↗</a>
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
              class="errl-browse-link errl-browse-link--studio errl-browse-link--expand${isCurrent ? ' is-current' : ''}"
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
      const labelSlug = String(item.label || '').toLowerCase();
      const accentClass = labelSlug === 'home'
        ? ' errl-browse-link--home'
        : labelSlug === 'gallery'
          ? ' errl-browse-link--gallery'
          : labelSlug === 'about'
            ? ' errl-browse-link--about'
            : labelSlug === 'forum home'
              ? ' errl-browse-link--forum-home'
              : labelSlug === 'forum feed'
                ? ' errl-browse-link--forum-feed'
                : labelSlug === 'element vault'
                  ? ' errl-browse-link--vault'
                  : '';
      return `
        <li class="errl-browse-item" data-search="${searchText.replace(/"/g, '&quot;')}"${rolesAttr}>
          <a class="errl-browse-link${accentClass}${isCurrent ? ' is-current' : ''}${isCompact ? ' errl-browse-link--compact' : ''}" href="${item.href}"${isCurrent ? ' aria-current="page"' : ''} title="${escapeHtml(item.desc)}">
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
      <div class="errl-browse-studio-inline" id="errl-browse-studio-tray" hidden>
        <ul class="errl-browse-list errl-browse-list--studio-inline">
          ${STUDIO_SUBITEMS.map((sub) => {
            const subCurrent = normalizePath(sub.href) === currentPath;
            const subSearch = `${sub.label} ${sub.desc} ${sub.tag || ''} studio tools`.toLowerCase();
            return `
              <li class="errl-browse-item" data-search="${subSearch.replace(/"/g, '&quot;')}" data-studio-subitem="1">
                <a class="errl-browse-link errl-browse-link--studio errl-browse-link--compact${subCurrent ? ' is-current' : ''}" href="${sub.href}"${subCurrent ? ' aria-current="page"' : ''} title="${escapeHtml(sub.desc)}">
                  <span class="errl-browse-link__row">
                    <span class="errl-browse-link__title">${sub.label}</span>
                  </span>
                </a>
              </li>
            `;
          }).join('')}
        </ul>
      </div>
    `
    : '';
  const foldHtml = Array.isArray(section.foldItems) && section.foldItems.length
    ? `
      <details class="errl-browse-fold errl-browse-fold--rooms" data-browse-fold="1" open>
        <summary class="errl-browse-fold__summary">
          <span class="errl-browse-fold__label">${escapeHtml(section.foldTitle || 'Rooms')}</span>
          <span class="errl-browse-fold__count">${section.foldItems.length}</span>
        </summary>
        <ul class="errl-browse-list errl-browse-list--compact-grid errl-browse-fold__list">
          ${section.foldItems
            .map((sub, idx) => {
              const subSearch = `${sub.label} ${sub.tag || ''} forum room`.toLowerCase();
              const subRoles = Array.isArray(sub.roles) && sub.roles.length
                ? ` data-roles="${sub.roles.join(',')}" hidden`
                : '';
              return `
                <li class="errl-browse-item" data-search="${subSearch.replace(/"/g, '&quot;')}"${subRoles}>
                  <a class="errl-browse-link errl-browse-link--compact errl-browse-room-pill" data-accent-idx="${idx % 5}" href="${sub.href}">
                    <span class="errl-browse-link__row">
                      <span class="errl-browse-link__title">${sub.label}</span>
                      <span class="errl-browse-link__ext" aria-hidden="true">↗</span>
                    </span>
                  </a>
                </li>
              `;
            })
            .join('')}
        </ul>
      </details>
    `
    : '';
  const pulseSlot = section.forumPulseSlot
    ? '<div class="errl-browse-pulse-slot" id="errl-browse-forum-pulse"></div>'
    : '';

  if (section.studioSubTray) {
    return `
      <section class="errl-browse-group ${section.themeClass || ''}" data-browse-group="1"${groupRolesAttr}>
        <details class="errl-browse-fold errl-browse-fold--portal" data-browse-fold="1" open>
          <summary class="errl-browse-fold__summary">
            <span class="errl-browse-fold__label">${section.title}</span>
            <span class="errl-browse-fold__count">${section.items.length}</span>
          </summary>
          <div class="errl-browse-portal-stage errl-browse-fold__list" id="errl-browse-portal-stage">
            <ul class="${listClass}">${itemsHtml}</ul>
            ${studioTrayHtml}
          </div>
        </details>
        ${pulseSlot}
      </section>
    `;
  }

  return `
    <section class="errl-browse-group ${section.themeClass || ''}" data-browse-group="1"${groupRolesAttr}>
      <h3 class="errl-browse-group__title">${section.title}</h3>
      <ul class="${listClass}">${itemsHtml}</ul>
      ${foldHtml}
      ${pulseSlot}
    </section>
  `;
}

function buildDrawerMarkup(currentPath) {
  const sectionsHtml = BROWSE_SECTIONS.map((s) => renderSectionHtml(s, currentPath)).join('');
  const adminHtml = renderSectionHtml(ADMIN_SECTION, currentPath);

  return `
    <div class="errl-browse-drawer__scroller">
      <nav class="errl-browse-drawer__sheet" data-ui-part="browse-drawer" aria-label="Errl Portal directory">
        <div class="errl-browse-drawer__head">
          <div class="errl-browse-drawer__brand">
            <span class="errl-browse-drawer__kicker">Errl Ecosystem</span>
            <h2 class="errl-browse-drawer__title">Browse Portal &amp; Forum</h2>
          </div>
          <div class="errl-browse-drawer__head-actions">
            <button type="button" class="errl-browse-drawer__search-toggle" id="errl-browse-search-toggle" aria-label="Search tools, rooms, pages" aria-expanded="false" title="Search">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8"></circle>
                <path d="m21 21-4.35-4.35"></path>
              </svg>
            </button>
            <button type="button" class="errl-browse-drawer__close" id="errl-browse-close" aria-label="Close browse menu" autofocus>✕</button>
          </div>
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
          <div id="errl-browse-admin-dock">${adminHtml}</div>
          <p class="errl-browse-drawer__empty" id="errl-browse-empty" hidden>No matching Errl routes found.</p>
        </div>
        <div class="errl-browse-drawer__foot">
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
  openBtn.title = 'Hover to quick-jump Portal pages · click to open full Browse menu';
  openBtn.innerHTML = MENU_ICON_SVG + '<span class="errl-browse-trigger__label">Browse</span>';
  nav.appendChild(openBtn);

  // 1b. Hover Quick-Jump Menu for Browse (mounted on body so header overflow-x never clips it)
  const currentNormPath = normalizePath(window.location.href);
  const quickPortalLinks = [
    { label: 'Home', href: '/' },
    { label: 'Gallery', href: '/gallery/' },
    { label: 'Studio', href: '/studio/' },
    { label: 'About', href: '/about/' },
    { label: 'Errl Designer', href: '/errl-designer/' },
    { label: 'Element Vault', href: '/assets/', roles: ['admin', 'drip_nomad'] },
  ];
  const quickStudioToys = [
    { label: 'Bubble Blitz', href: '/studio/bubble-blitz/' },
    { label: 'LimeWire', href: '/studio/limewire-simulator/' },
  ];
  const quickForumLinks = [
    { label: 'Forum Home ↗', href: 'https://forum.errl.wtf/?home=1' },
    { label: 'Forum Feed ↗', href: 'https://forum.errl.wtf/feed' },
  ];
  const renderQuickLink = (item, extraClass = '') => {
    const isExt = /^https?:\/\//i.test(item.href);
    const isCurrent = !isExt && normalizePath(item.href) === currentNormPath;
    const roleAttr = item.roles?.length ? ` data-roles="${escapeHtml(item.roles.join(','))}" hidden` : '';
    const extAttrs = isExt ? ' rel="noopener noreferrer"' : '';
    const currentAttr = isCurrent ? ' aria-current="page"' : '';
    const cls = `errl-browse-quick__link${extraClass ? ` ${extraClass}` : ''}${isCurrent ? ' is-current' : ''}`;
    return `<a href="${escapeHtml(item.href)}" class="${cls}"${roleAttr}${extAttrs}${currentAttr}>${escapeHtml(item.label)}</a>`;
  };
  const quickMenu = document.createElement('div');
  quickMenu.id = 'errl-browse-quick-menu';
  quickMenu.className = 'errl-browse-quick';
  quickMenu.setAttribute('popover', 'manual');
  quickMenu.setAttribute('role', 'region');
  quickMenu.setAttribute('aria-label', 'Quick portal navigation');
  quickMenu.innerHTML = `
    <div class="errl-browse-quick__head">
      <span class="errl-browse-quick__kicker">Portal Quick Jump</span>
      <button type="button" class="errl-browse-quick__full-btn" id="errl-browse-quick-full">Full Menu ↗</button>
    </div>
    <div class="errl-browse-quick__section">
      <span class="errl-browse-quick__section-label">Portal</span>
      <div class="errl-browse-quick__grid">
        ${quickPortalLinks.map((item) => renderQuickLink(item)).join('')}
      </div>
    </div>
    <div class="errl-browse-quick__section">
      <span class="errl-browse-quick__section-label">Studio Toys</span>
      <div class="errl-browse-quick__row">
        ${quickStudioToys.map((item) => renderQuickLink(item, 'errl-browse-quick__link--compact')).join('')}
      </div>
    </div>
    <div class="errl-browse-quick__section errl-browse-quick__section--forum">
      <span class="errl-browse-quick__section-label errl-browse-quick__section-label--forum">Forum</span>
      <div class="errl-browse-quick__row">
        ${quickForumLinks.map((item) => renderQuickLink(item, 'errl-browse-quick__link--forum')).join('')}
      </div>
    </div>
  `;
  document.body.appendChild(quickMenu);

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
  const supportsQuickAnchor =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('position-anchor: --errl-browse-btn') &&
    CSS.supports('top: anchor(bottom)');
  const canHoverQuick = () =>
    typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)').matches;
  let quickOpenTimer = null;
  let quickCloseTimer = null;
  const clearQuickTimers = () => {
    if (quickOpenTimer) {
      clearTimeout(quickOpenTimer);
      quickOpenTimer = null;
    }
    if (quickCloseTimer) {
      clearTimeout(quickCloseTimer);
      quickCloseTimer = null;
    }
  };
  const isQuickMenuOpen = () => {
    if (hasNativePopover) {
      try {
        return quickMenu.matches(':popover-open');
      } catch (_) {}
    }
    return quickMenu.classList.contains('is-open');
  };
  const positionQuickMenuFallback = () => {
    if (supportsQuickAnchor) return;
    const rect = openBtn.getBoundingClientRect();
    const menuWidth = Math.min(296, window.innerWidth - 24);
    const left = Math.max(12, Math.min(window.innerWidth - menuWidth - 12, rect.right - menuWidth));
    const top = Math.max(8, Math.round(rect.bottom + 6));
    quickMenu.style.position = 'fixed';
    quickMenu.style.top = `${top}px`;
    quickMenu.style.left = `${left}px`;
    quickMenu.style.right = 'auto';
    quickMenu.style.bottom = 'auto';
    quickMenu.style.margin = '0';
  };
  function openQuickMenu() {
    if (drawer.open || isQuickMenuOpen()) return;
    closeAccountPopover();
    positionQuickMenuFallback();
    if (hasNativePopover) {
      try {
        quickMenu.showPopover();
      } catch (_) {
        quickMenu.classList.add('is-open');
      }
    } else {
      quickMenu.classList.add('is-open');
    }
  }
  function closeQuickMenu() {
    clearQuickTimers();
    if (!isQuickMenuOpen()) return;
    if (hasNativePopover) {
      try {
        quickMenu.hidePopover();
      } catch (_) {
        quickMenu.classList.remove('is-open');
      }
    } else {
      quickMenu.classList.remove('is-open');
    }
  }
  const scheduleQuickClose = () => {
    if (quickOpenTimer) {
      clearTimeout(quickOpenTimer);
      quickOpenTimer = null;
    }
    if (quickCloseTimer) clearTimeout(quickCloseTimer);
    quickCloseTimer = setTimeout(() => {
      quickCloseTimer = null;
      closeQuickMenu();
    }, 200);
  };

  openBtn.addEventListener('pointerenter', (ev) => {
    if (!canHoverQuick() || ev.pointerType === 'touch' || drawer.open) return;
    if (quickCloseTimer) {
      clearTimeout(quickCloseTimer);
      quickCloseTimer = null;
    }
    if (isQuickMenuOpen()) return;
    quickOpenTimer = setTimeout(() => {
      quickOpenTimer = null;
      openQuickMenu();
    }, 80);
  });
  openBtn.addEventListener('pointerleave', (ev) => {
    if (ev.pointerType === 'touch') return;
    scheduleQuickClose();
  });
  quickMenu.addEventListener('pointerenter', () => {
    if (quickCloseTimer) {
      clearTimeout(quickCloseTimer);
      quickCloseTimer = null;
    }
  });
  quickMenu.addEventListener('pointerleave', (ev) => {
    if (ev.pointerType === 'touch') return;
    scheduleQuickClose();
  });
  openBtn.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown' && !drawer.open) {
      ev.preventDefault();
      clearQuickTimers();
      openQuickMenu();
      const firstLink = quickMenu.querySelector('a:not([hidden])');
      if (firstLink) firstLink.focus();
    } else if (ev.key === 'Escape' && isQuickMenuOpen()) {
      ev.preventDefault();
      closeQuickMenu();
    }
  });
  quickMenu.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && isQuickMenuOpen()) {
      ev.preventDefault();
      const hadFocusInside = quickMenu.contains(document.activeElement);
      closeQuickMenu();
      if (hadFocusInside) openBtn.focus();
    }
  });
  const handleQuickFocusOut = (ev) => {
    if (!isQuickMenuOpen()) return;
    const next = ev.relatedTarget;
    if (next && (quickMenu.contains(next) || openBtn.contains(next))) return;
    closeQuickMenu();
  };
  openBtn.addEventListener('focusout', handleQuickFocusOut);
  quickMenu.addEventListener('focusout', handleQuickFocusOut);
  document.addEventListener('pointerdown', (ev) => {
    if (!isQuickMenuOpen()) return;
    const target = ev.target;
    if (target instanceof Node && (quickMenu.contains(target) || openBtn.contains(target))) return;
    closeQuickMenu();
  });
  window.addEventListener('scroll', () => closeQuickMenu(), { passive: true });
  window.addEventListener('resize', () => closeQuickMenu(), { passive: true });

  function openAccountPopover() {
    closeQuickMenu();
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
  const searchToggleBtn = drawer.querySelector('#errl-browse-search-toggle');
  const filterInput = drawer.querySelector('#errl-browse-filter');
  const emptyEl = drawer.querySelector('#errl-browse-empty');
  const styleWrap = drawer.querySelector('#errl-browse-style-wrap');
  const stylePanel = document.createElement('aside');
  stylePanel.id = 'errl-browse-style-panel';
  stylePanel.className = 'errl-style-popout';
  stylePanel.setAttribute('aria-label', 'Site style controls');
  stylePanel.hidden = true;
  document.body.appendChild(stylePanel);

  // Subtle faded bottom-left Style FAB on Portal subpages (skipped on / where #errl-comfort-trigger sits)
  if (!document.getElementById('errl-comfort-trigger') && !document.getElementById('errl-floating-style-fab')) {
    const fab = document.createElement('button');
    fab.type = 'button';
    fab.id = 'errl-floating-style-fab';
    fab.className = 'errl-floating-style-fab';
    fab.setAttribute('aria-label', 'Open Style controls');
    fab.title = 'Style';
    fab.innerHTML = STYLE_FAB_ICON_SVG;
    fab.addEventListener('click', () => {
      window.errlOpenBrowseStyle?.('basic');
    });
    document.body.appendChild(fab);
  }
  const miniAccountWrap = drawer.querySelector('#errl-browse-mini-account');
  if (!scroller || !sheet || !closeBtn) return;

  const bindMiniUserBtn = (user) => {
    const signoutChip = miniAccountWrap?.querySelector('#errl-browse-mini-signout');
    if (signoutChip) {
      signoutChip.addEventListener('click', async () => {
        signoutChip.disabled = true;
        signoutChip.textContent = '…';
        portalAlertsOpen = false;
        portalNotifState = { loading: false, loaded: false, items: [], unreadCount: 0 };
        await logout();
      });
    }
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
  renderDisplayStyleFooter(styleWrap, stylePanel);

  window.addEventListener('errl:session-changed', (ev) => {
    const snap = ev.detail || getCachedSessionSnapshot();
    renderAccountTrigger(snap?.user || null);
    renderAccountPopover(accountPopover, snap);
    if (miniAccountWrap) {
      miniAccountWrap.innerHTML = buildMiniGreetingHtml(snap?.user || null);
      bindMiniUserBtn(snap?.user || null);
    }
    if (stylePanelOpen) renderDisplayStyleFooter(styleWrap, stylePanel);
  });
  window.addEventListener('errl:ui-prefs-changed', () => {
    renderDisplayStyleFooter(styleWrap, stylePanel);
  });
  window.addEventListener('errl:fx-changed', () => {
    renderDisplayStyleFooter(styleWrap, stylePanel);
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
  let closeFallbackTimer = null;
  function clearCloseFallback() {
    if (closeFallbackTimer) {
      window.clearTimeout(closeFallbackTimer);
      closeFallbackTimer = null;
    }
  }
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
    closeQuickMenu();
    cancelDwell();
    clearCloseFallback();
    closeAccountPopover();
    syncRoleGatedDrawerItems(getCachedSessionSnapshot()?.user || null);
    isClosing = false;
    document.documentElement.classList.add('errl-browse-open');
    edgeTab.classList.add('is-hidden');
    drawer.showModal();
    syncFloatingStyleFab();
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
    clearCloseFallback();
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      finishClose();
      return;
    }
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: 'auto' });
    closeFallbackTimer = window.setTimeout(() => {
      closeFallbackTimer = null;
      if (drawer.open) finishClose();
    }, 260);
  }

  function openDrawerPreview() {
    if (drawer.open) return;
    closeQuickMenu();
    cancelDwell();
    clearCloseFallback();
    closeAccountPopover();
    syncRoleGatedDrawerItems(getCachedSessionSnapshot()?.user || null);
    isClosing = false;
    drawerPreviewActive = true;
    drawer.classList.add('is-preview-open');
    edgeTab.classList.add('is-hidden');
    try {
      drawer.show();
    } catch (_) {
      drawer.setAttribute('open', '');
    }
    syncFloatingStyleFab();
    scroller.scrollTo({ left: 0, behavior: 'instant' });
    openBtn.setAttribute('aria-expanded', 'true');
  }

  function closeDrawerPreview() {
    if (!drawerPreviewActive) return;
    drawerPreviewActive = false;
    drawer.classList.remove('is-preview-open');
    if (drawer.open) {
      try { drawer.close(); } catch (_) { drawer.removeAttribute('open'); }
    }
    edgeTab.classList.remove('is-hidden');
    openBtn.setAttribute('aria-expanded', 'false');
    syncFloatingStyleFab();
  }

  window.addEventListener('errl:open-browse-drawer-preview', openDrawerPreview);
  window.addEventListener('errl:close-browse-drawer-preview', closeDrawerPreview);

  function finishClose() {
    clearCloseFallback();
    drawerPreviewActive = false;
    drawer.classList.remove('is-preview-open');
    if (drawer.open) drawer.close();
    isClosing = false;
    styleControlsUnlocked = false;
    inlineStyleOpen = false;
    styleWrap?.classList.remove('is-inline-style-open');
    restoreFoldsAfterInlineStyle();
    lastClosedAt = Date.now();
    document.documentElement.classList.remove('errl-browse-open');
    edgeTab.classList.remove('is-hidden');
    drawer.removeEventListener('wheel', preventOutsideScroll);
    drawer.removeEventListener('touchmove', preventOutsideScroll);
    openBtn.setAttribute('aria-expanded', 'false');
    syncFloatingStyleFab();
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

  openBtn.addEventListener('click', () => {
    closeQuickMenu();
    openDrawer();
  });
  closeBtn.addEventListener('click', closeDrawer);
  const quickFullBtn = quickMenu.querySelector('#errl-browse-quick-full');
  if (quickFullBtn) {
    quickFullBtn.addEventListener('click', () => {
      closeQuickMenu();
      openDrawer();
    });
  }

  try {
    window.errlOpenBrowseDrawer = openDrawer;
    window.errlOpenBrowseDrawerPreview = openDrawerPreview;
    window.errlOpenBrowseStyle = (nextTab = 'basic') => {
      stylePopoutTab = nextTab === 'advanced' ? 'advanced' : 'basic';
      stylePanelOpen = true;
      stylePopoutCollapsed = false;
      inlineStyleOpen = false;
      if (drawer.open && !drawerPreviewActive) closeDrawer();
      renderDisplayStyleFooter(styleWrap, stylePanel);
      syncFloatingStyleFab();
    };
    window.errlOpenAccountPopover = openAccountPopover;
  } catch (_) {}

  drawer.addEventListener('click', (event) => {
    if (drawerPreviewActive) return;
    const target = event.target;
    if (target instanceof Node && !target.isConnected) return;
    if (!sheet.contains(target)) {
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

  if (searchToggleBtn && filterInput) {
    searchToggleBtn.addEventListener('click', () => {
      const nextOpen = !sheet.classList.contains('is-search-open');
      sheet.classList.toggle('is-search-open', nextOpen);
      searchToggleBtn.classList.toggle('is-active', nextOpen);
      searchToggleBtn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
      if (nextOpen) {
        requestAnimationFrame(() => filterInput.focus());
      } else if (filterInput.value) {
        filterInput.value = '';
        filterInput.dispatchEvent(new Event('input'));
      }
    });
  }

  // Auto-scroll any expanded collapsible section (<details>) into view inside the drawer body
  drawer.addEventListener(
    'toggle',
    (ev) => {
      const target = ev.target;
      if (target instanceof HTMLDetailsElement && target.open && target.classList.contains('errl-browse-fold')) {
        requestAnimationFrame(() => {
          try {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } catch (_) {}
        });
      }
    },
    true,
  );

  const studioToggle = drawer.querySelector('#errl-browse-studio-toggle');
  const studioStage = drawer.querySelector('#errl-browse-portal-stage');
  const studioTray = drawer.querySelector('#errl-browse-studio-tray');
  let studioManuallyOpen = false;

  function setStudioOpen(nextOpen) {
    if (!studioStage || !studioTray || !studioToggle) return;
    studioStage.classList.toggle('is-studio-open', nextOpen);
    studioTray.hidden = !nextOpen;
    studioToggle.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
    if (nextOpen) {
      requestAnimationFrame(() => {
        try {
          studioTray.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } catch (_) {}
      });
    }
  }

  if (studioToggle && studioTray) {
    studioToggle.addEventListener('click', () => {
      studioManuallyOpen = studioTray.hidden;
      setStudioOpen(studioManuallyOpen);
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
      drawer.querySelectorAll('[data-browse-fold="1"]').forEach((fold) => {
        const anyFoldVisible = Array.from(fold.querySelectorAll('.errl-browse-item')).some((li) => !li.hidden);
        fold.hidden = !anyFoldVisible;
        if (q && anyFoldVisible) fold.open = true;
      });
      drawer.querySelectorAll('.errl-browse-pulse').forEach((pulseBlock) => {
        const anyPulseVisible = Array.from(pulseBlock.querySelectorAll('.errl-browse-item')).some((li) => !li.hidden);
        pulseBlock.hidden = !anyPulseVisible;
        if (q && anyPulseVisible && pulseBlock.tagName === 'DETAILS') pulseBlock.open = true;
      });
      const updatesBox = drawer.querySelector('.errl-browse-updates');
      if (updatesBox) updatesBox.hidden = Boolean(q);
      if (emptyEl) emptyEl.hidden = visibleTotal > 0;
    });
  }

  // Clear retired FX intensity attribute on boot
  delete document.documentElement.dataset.fxIntensity;

  const syncRoleGatedDrawerItems = (user) => {
    const role = String(user?.role || '').toLowerCase();
    quickMenu.querySelectorAll('[data-roles]').forEach((el) => {
      const allowed = String(el.getAttribute('data-roles') || '').split(',').map((r) => r.trim().toLowerCase()).filter(Boolean);
      const ok = Boolean(role && allowed.includes(role));
      el.hidden = !ok;
    });
    drawer.querySelectorAll('.errl-browse-item[data-roles]').forEach((li) => {
      const allowed = String(li.getAttribute('data-roles') || '').split(',').map((r) => r.trim().toLowerCase()).filter(Boolean);
      const ok = Boolean(role && allowed.includes(role));
      li.dataset.roleBlocked = ok ? '0' : '1';
      li.hidden = !ok;
    });
    drawer.querySelectorAll('[data-browse-fold="1"]').forEach((fold) => {
      const badge = fold.querySelector('.errl-browse-fold__count');
      if (!badge) return;
      const items = Array.from(fold.querySelectorAll('.errl-browse-item:not([data-studio-subitem="1"])'));
      if (items.length > 0) {
        badge.textContent = String(items.filter((li) => !li.hidden).length);
      }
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
