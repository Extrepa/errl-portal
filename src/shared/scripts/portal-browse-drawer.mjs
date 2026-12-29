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
  clearNotifications,
  deleteNotification,
  fetchNotifications,
  getCachedSessionSnapshot,
  getForumGoogleAuthUrl,
  getForumLoginUrl,
  getForumOrigin,
  loginWithPassword,
  logout,
  markNotificationRead,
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
  isSiteStyleIsolated,
  readPortalBorderFx,
  setSiteStyleIsolated,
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

const FX_INTENSITY_KEY = 'errl_fx_intensity_v1';
const FX_INTENSITY_MODES = [
  { id: 'still', label: 'Still', title: 'Fastest — minimal motion & border FX' },
  { id: 'ambient', label: 'Ambient', title: 'Balanced — standard cosmic glow & rainbow bar' },
  { id: 'pulse', label: 'Pulse', title: 'Lively — faster chromatic header & active glow' },
  { id: 'overdrive', label: 'Overdrive', title: 'Max FX — high-energy rainbow flow' },
];

function readPortalIntensity() {
  try {
    const val = localStorage.getItem(FX_INTENSITY_KEY);
    if (FX_INTENSITY_MODES.some((m) => m.id === val)) return val;
  } catch (_) {}
  return 'ambient';
}

function applyPortalIntensity(id) {
  const next = FX_INTENSITY_MODES.some((m) => m.id === id) ? id : 'ambient';
  try {
    localStorage.setItem(FX_INTENSITY_KEY, next);
  } catch (_) {}
  document.documentElement.dataset.fxIntensity = next;
  window.dispatchEvent(new CustomEvent('errl:fx-intensity-changed', { detail: { intensity: next } }));
}

let stylePanelOpen = false;
let bubblesFoldOpen = false;
let snakeFoldOpen = false;
let styleControlsUnlocked = false;
const MOBILE_SLIDER_LOCK_KEY = 'errl_mobile_slider_lock_v1';
const MOBILE_LOCK_QUERY = '(max-width: 640px), (pointer: coarse)';
const SNAKE_GROWTH_MODES = [
  { value: 'manual', label: 'Manual', title: 'Set a fixed tail length percentage' },
  { value: 'timeOfDay', label: '24h Clock', title: 'Mirrors progress through the day' },
  { value: 'hyper60s', label: '60s Cycle', title: 'Smooth 60-second growth cycle' },
];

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
  if (!isSiteStyleIsolated()) {
    try {
      const cookieRaw = readCookieRaw('errl_fx_v1');
      if (cookieRaw) {
        const obj = JSON.parse(cookieRaw);
        if (obj && typeof obj === 'object' && obj.rb !== undefined) {
          return obj.rb !== 0;
        }
      }
    } catch (_) {}
  }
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
  if (!isSiteStyleIsolated()) {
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
  }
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
  if (!isSiteStyleIsolated()) {
    try {
      const cookieRaw = readCookieRaw('errl_fx_v1');
      if (cookieRaw) {
        const obj = JSON.parse(cookieRaw);
        if (obj && typeof obj === 'object') {
          return deserializeCompactBubbleLab(obj.bl, obj);
        }
      }
    } catch (_) {}
  }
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
  if (!isSiteStyleIsolated()) {
    try {
      const existingRaw = readCookieRaw('errl_fx_v1');
      const obj = existingRaw ? (JSON.parse(existingRaw) || {}) : {};
      if (obj && typeof obj === 'object') {
        obj.bl = serializeCompactBubbleLab(next);
        const host = window.location.hostname.toLowerCase();
        const domainAttr = host === 'errl.wtf' || host.endsWith('.errl.wtf') ? '; Domain=.errl.wtf' : '';
        const secureAttr = window.location.protocol === 'https:' ? '; Secure' : '';
        document.cookie = `errl_fx_v1=${encodeURIComponent(JSON.stringify(obj))}; Path=/; Max-Age=31536000; SameSite=Lax${domainAttr}${secureAttr}`;
      }
    } catch (_) {}
  }
  try {
    if (typeof window.__errlApplyBubbleLabBundle === 'function') {
      window.__errlApplyBubbleLabBundle(next);
    }
  } catch (_) {}
  window.dispatchEvent(new Event('errl:fx-changed'));
  return next;
}

function buildDisplayStylePanelHtml(prefs) {
  const mode = Number.isInteger(prefs?.colorMode) ? prefs.colorMode : 0;
  const borderColor = prefs?.borderColor || '#34e1ff';
  const invert = Boolean(prefs?.invertColors);
  const intensity = readPortalIntensity();
  const bubblesOn = readPortalBubblesEnabled();
  const bl = readPortalBubbleLab();
  const bfx = readPortalBorderFx();
  const forumOrigin = getForumOrigin();
  const formMeta = BUBBLE_FORMS.find((f) => f.id === bl.form)?.name || bl.form;
  const motionMeta = LAB_INTERACTION_MODES.find((m) => m.id === bl.interaction)?.name || bl.interaction;
  const snakeGrowthMode = VALID_SNAKE_GROWTH_MODES.has(bfx.snakeGrowthMode) ? bfx.snakeGrowthMode : 'manual';
  const snakeGrowthLabel = SNAKE_GROWTH_MODES.find((g) => g.value === snakeGrowthMode)?.label || 'Manual';
  const snakeBadge = bfx.snakeEnabled ? snakeGrowthLabel : 'Off';
  const isolated = isSiteStyleIsolated();
  const touchViewport = isMobileLockViewport();
  const lockEnabled = readMobileLockEnabled();
  const guardActive = touchViewport && lockEnabled;
  const isLocked = guardActive && !styleControlsUnlocked;

  const controlsHtml = `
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
      <div class="errl-browse-style__sublabel">FX Intensity</div>
      <div class="errl-browse-style__pills" role="group" aria-label="FX intensity level">
        ${FX_INTENSITY_MODES.map((m) => `<button type="button" class="errl-vibe-pill${intensity === m.id ? ' is-active' : ''}" data-errl-intensity="${m.id}" aria-pressed="${intensity === m.id ? 'true' : 'false'}" title="${escapeHtml(m.title)}">${m.label}</button>`).join('')}
      </div>
      <div class="errl-browse-style__sublabel">Border FX</div>
      <div class="errl-border-chip-row" role="group" aria-label="Border FX mode">
        ${BORDER_FX_MODES.map((m) => `<button type="button" class="errl-border-chip${bfx.mode === m.id ? ' is-active' : ''}" data-border="${escapeHtml(m.id)}" data-errl-bfx-mode="${escapeHtml(m.id)}" aria-pressed="${bfx.mode === m.id ? 'true' : 'false'}"><span class="errl-border-chip__preview" aria-hidden="true"></span><span class="errl-border-chip__label">${escapeHtml(m.label)}</span></button>`).join('')}
      </div>
      ${bfx.mode !== 'off' ? `
        <div class="errl-browse-style__sublabel">Apply Border FX to</div>
        <div class="errl-browse-bfx-targets" role="group" aria-label="Border FX targets">
          ${BORDER_FX_TARGETS.map((t) => {
            const checked = Boolean(bfx.targets?.[t.key]);
            return `<label class="errl-browse-bfx-target${checked ? ' is-checked' : ''}"><input type="checkbox" data-errl-bfx-target="${escapeHtml(t.key)}"${checked ? ' checked' : ''} /><span>${escapeHtml(t.label)}</span></label>`;
          }).join('')}
        </div>
      ` : ''}
      <div class="errl-browse-toggles">
        <label class="errl-browse-toggle-row">
          <span>Invert colors (Light)</span>
          <input type="checkbox" class="errl-browse-switch" data-errl-invert-toggle${invert ? ' checked' : ''} />
        </label>
        <label class="errl-browse-toggle-row">
          <span>Backdrop &amp; rising bubbles</span>
          <input type="checkbox" class="errl-browse-switch" data-errl-bubbles-toggle${bubblesOn ? ' checked' : ''} />
        </label>
        <label class="errl-browse-toggle-row">
          <span>Bubble Snake Orbit</span>
          <input type="checkbox" class="errl-browse-switch" data-errl-snake-toggle${bfx.snakeEnabled ? ' checked' : ''} />
        </label>
      </div>
      ${bfx.snakeEnabled ? `
        <details class="errl-browse-subfold" id="errl-browse-snake-fold"${snakeFoldOpen ? ' open' : ''}>
          <summary class="errl-browse-subfold__summary">
            <span>Bubble Snake Orbit</span>
            <span class="errl-browse-subfold__badge">${escapeHtml(snakeBadge)}</span>
          </summary>
          <div class="errl-browse-subfold__body">
            <div class="errl-browse-style__sublabel">Orbit on</div>
            <div class="errl-browse-bfx-targets" role="group" aria-label="Bubble Snake targets">
              ${SNAKE_TARGETS.map((t) => {
                const checked = Boolean(bfx.snakeTargets?.[t.key]);
                return `<label class="errl-browse-bfx-target${checked ? ' is-checked' : ''}"><input type="checkbox" data-errl-snake-target="${escapeHtml(t.key)}"${checked ? ' checked' : ''} /><span>${escapeHtml(t.label)}</span></label>`;
              }).join('')}
            </div>
            <div class="errl-browse-style__select-row">
              <span class="errl-browse-style__sublabel">Orbit head</span>
              ${buildCustomSelectHtml('errl-browse-snake-head', 'Orbit head', bfx.snakeHead || 'errl', [
                { value: 'errl', label: 'Errl SVG' },
                { value: 'bubbles', label: 'Bubbles only' },
              ])}
            </div>
            <div class="errl-browse-style__sublabel">Growth / fill</div>
            <div class="errl-browse-style__pills" role="group" aria-label="Bubble Snake growth mode">
              ${SNAKE_GROWTH_MODES.map((g) => `<button type="button" class="errl-vibe-pill${snakeGrowthMode === g.value ? ' is-active' : ''}" data-errl-snake-growth="${g.value}" aria-pressed="${snakeGrowthMode === g.value ? 'true' : 'false'}" title="${escapeHtml(g.title)}">${escapeHtml(g.label)}</button>`).join('')}
            </div>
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
            ${snakeGrowthMode === 'manual' ? `
              <label class="errl-browse-slider-row">
                <span>Manual fill <b>${Math.round(Number(bfx.snakeCount ?? 25)) === 0 ? 'Solo' : `${Math.round(Number(bfx.snakeCount ?? 25))}%`}</b></span>
                <input type="range" id="errl-browse-snake-count" min="0" max="100" step="1" value="${Math.round(Number(bfx.snakeCount ?? 25))}" />
              </label>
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
            <div class="errl-browse-style__select-row">
              <span class="errl-browse-style__sublabel">Bubble Motion</span>
              ${buildCustomSelectHtml('errl-browse-bubble-motion', 'Bubble motion mode', bl.interaction, LAB_INTERACTION_MODES.map((m) => ({ value: m.id, label: m.name })))}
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
      <div class="errl-browse-meta-toggles">
        <label class="errl-browse-toggle-row">
          <span class="errl-browse-toggle-row__text">
            <span>Customize Portal separately</span>
            <small>Off = synced with Forum</small>
          </span>
          <input type="checkbox" class="errl-browse-switch" data-errl-site-isolated${isolated ? ' checked' : ''} />
        </label>
        ${touchViewport ? `
          <label class="errl-browse-toggle-row">
            <span class="errl-browse-toggle-row__text">
              <span>Lock controls while scrolling</span>
              <small>Prevents accidental taps while scrolling</small>
            </span>
            <input type="checkbox" class="errl-browse-switch" data-errl-scroll-lock${lockEnabled ? ' checked' : ''} />
          </label>
        ` : ''}
      </div>
      <div class="errl-browse-style__footer-row">
        <a class="errl-browse-style__lab-link" href="${escapeHtml(forumOrigin)}/account?tab=ui" title="Open full Themes &amp; UI studio on the Forum">All Theme Settings ↗</a>
        <a class="errl-browse-style__lab-link errl-browse-style__lab-link--subtle" href="/fx/hue-examples.html" title="Open Theme Lab sandbox preview">Theme Lab ↗</a>
      </div>`;

  return `
    <div class="errl-browse-style-panel__inner${guardActive ? ' errl-pslider-guard' : ''}${isLocked ? ' is-locked' : ''}${guardActive && !isLocked ? ' is-unlocked' : ''}">
      ${guardActive ? `
        <div class="errl-pslider-guard__bar">
          <span class="errl-pslider-guard__label">${isLocked ? '🔒 Style controls locked' : '🔓 Style controls unlocked'}</span>
          <button type="button" class="errl-pslider-guard__btn" id="errl-browse-lock-btn">${isLocked ? 'Edit' : 'Lock'}</button>
        </div>
      ` : ''}
      <div class="errl-pslider-guard__body"${isLocked ? ' inert' : ''}>
        ${controlsHtml}
      </div>
    </div>
  `;
}

function renderDisplayStyleFooter(footerWrap, panelEl) {
  const prefs = readStoredUiPrefs();
  const mode = Number.isInteger(prefs?.colorMode) ? prefs.colorMode : 0;
  const modeLabel = mode === 1 ? 'Mono' : mode === 2 ? 'Neon' : 'Rainbow';
  const intensity = readPortalIntensity();
  const intensityLabel = FX_INTENSITY_MODES.find((m) => m.id === intensity)?.label || 'Ambient';
  const bfx = readPortalBorderFx();
  const hasCustom = mode !== 0 || Boolean(prefs?.invertColors) || intensity !== 'ambient' || !readPortalBubblesEnabled() || bfx.mode !== 'off' || Boolean(bfx.snakeEnabled);

  if (footerWrap) {
    footerWrap.innerHTML = `
      <div class="errl-browse-foot-bar">
        <button
          type="button"
          class="errl-browse-style__summary${stylePanelOpen ? ' is-open' : ''}"
          id="errl-browse-style-toggle"
          aria-expanded="${stylePanelOpen ? 'true' : 'false'}"
          aria-controls="errl-browse-style-panel"
          title="Style · ${escapeHtml(modeLabel)} · ${escapeHtml(intensityLabel)}"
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
      stylePanelOpen = !stylePanelOpen;
      renderDisplayStyleFooter(footerWrap, panelEl);
      if (stylePanelOpen && panelEl) {
        requestAnimationFrame(() => {
          try {
            panelEl.scrollIntoView({ behavior: 'smooth', block: 'end' });
          } catch (_) {}
        });
      }
    });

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
    if (!stylePanelOpen) {
      panelEl.innerHTML = '';
      return;
    }
    panelEl.innerHTML = buildDisplayStylePanelHtml(prefs);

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

    const isoToggle = panelEl.querySelector('[data-errl-site-isolated]');
    if (isoToggle) {
      isoToggle.addEventListener('change', () => {
        setSiteStyleIsolated(Boolean(isoToggle.checked));
        renderDisplayStyleFooter(footerWrap, panelEl);
      });
    }

    const scrollLockToggle = panelEl.querySelector('[data-errl-scroll-lock]');
    if (scrollLockToggle) {
      scrollLockToggle.addEventListener('change', () => {
        const on = Boolean(scrollLockToggle.checked);
        writeMobileLockEnabled(on);
        if (!on) styleControlsUnlocked = true;
        else styleControlsUnlocked = false;
        renderDisplayStyleFooter(footerWrap, panelEl);
      });
    }

    panelEl.querySelectorAll('[data-errl-color-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = Number(btn.getAttribute('data-errl-color-mode'));
        const current = readStoredUiPrefs();
        updateUiPrefs({ ...current, colorMode: nextMode, borderColor: current.borderColor });
      });
    });

    panelEl.querySelectorAll('[data-errl-intensity]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.getAttribute('data-errl-intensity');
        if (next) {
          applyPortalIntensity(next);
          renderDisplayStyleFooter(footerWrap, panelEl);
        }
      });
    });

    const colorInput = panelEl.querySelector('#errl-browse-neon-color');
    if (colorInput) {
      colorInput.addEventListener('input', () => {
        const current = readStoredUiPrefs();
        updateUiPrefs({ ...current, colorMode: 2, borderColor: colorInput.value });
      });
    }

    const invertInput = panelEl.querySelector('[data-errl-invert-toggle]');
    if (invertInput) {
      invertInput.addEventListener('change', () => {
        const current = readStoredUiPrefs();
        updateUiPrefs({ ...current, invertColors: Boolean(invertInput.checked) });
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

    wireCustomSelects(panelEl, (id, val) => {
      if (id === 'errl-browse-snake-head') {
        writePortalBorderFx({ snakeHead: val });
      } else if (id === 'errl-browse-bubble-motion') {
        writePortalBubbleLab({ interaction: val });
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
          writePortalBorderFx({ snakeTargets: { [key]: Boolean(input.checked) } });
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
          writePortalBorderFx({ targets: { [key]: Boolean(input.checked) } });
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
            <a class="errl-browse-mini__chip" href="${escapeHtml(profileHref)}">Profile ↗</a>
            <a class="errl-browse-mini__chip" href="${escapeHtml(accountHref)}">Settings ↗</a>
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
      <details class="errl-browse-fold" data-browse-fold="1" open>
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
          <div id="errl-browse-style-panel" class="errl-browse-style-panel" hidden></div>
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
  const searchToggleBtn = drawer.querySelector('#errl-browse-search-toggle');
  const filterInput = drawer.querySelector('#errl-browse-filter');
  const emptyEl = drawer.querySelector('#errl-browse-empty');
  const styleWrap = drawer.querySelector('#errl-browse-style-wrap');
  const stylePanel = drawer.querySelector('#errl-browse-style-panel');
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
    cancelDwell();
    clearCloseFallback();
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

  function finishClose() {
    clearCloseFallback();
    if (drawer.open) drawer.close();
    isClosing = false;
    styleControlsUnlocked = false;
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
    window.errlOpenBrowseStyle = () => {
      stylePanelOpen = true;
      renderDisplayStyleFooter(styleWrap, stylePanel);
      openDrawer().then(() => {
        requestAnimationFrame(() => {
          try {
            stylePanel?.scrollIntoView({ behavior: 'smooth', block: 'end' });
          } catch (_) {}
        });
      });
    };
    window.errlOpenAccountPopover = openAccountPopover;
  } catch (_) {}

  drawer.addEventListener('click', (event) => {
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

  // Apply stored FX intensity immediately so header bar reacts on boot
  document.documentElement.dataset.fxIntensity = readPortalIntensity();

  const syncRoleGatedDrawerItems = (user) => {
    const role = String(user?.role || '').toLowerCase();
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
