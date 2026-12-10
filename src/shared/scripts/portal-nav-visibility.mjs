import './warp-portal-nav.mjs';
import './errl-session.mjs';
import { bindHeaderScroll } from './portal-header-scroll.mjs';
import { mountBrowseDrawer } from './portal-browse-drawer.mjs';
import { mountForumPulse } from './portal-live-pulse.mjs';

/**
 * Syncs Design nav visibility with localStorage (errl_portal_show_design_nav),
 * tags the active section for Forum-derived chromatic washes,
 * enhances the Portal Home button with a hue-drifting Errl mini-mark,
 * and mounts the shared Browse Mega-Drawer + Live Forum Session/Pulse.
 */
const KEY = 'errl_portal_show_design_nav';

function readShow() {
  try {
    return localStorage.getItem(KEY) === 'true';
  } catch (_) {
    return false;
  }
}

function apply() {
  const show = readShow();
  if (show) {
    document.documentElement.removeAttribute('data-errl-hide-design-nav');
  } else {
    document.documentElement.setAttribute('data-errl-hide-design-nav', '');
  }
  try {
    document.dispatchEvent(new CustomEvent('errl-design-nav-visibility', { detail: { show } }));
  } catch (_) {}
}

function tagCurrentSection() {
  if (typeof document === 'undefined' || !document.body) return;
  if (document.body.dataset.errlSection) return;
  const p = (window.location.pathname || '/').toLowerCase();
  let section = 'portal';
  if (p.startsWith('/about')) section = 'about';
  else if (p.startsWith('/gallery')) section = 'gallery';
  else if (p.startsWith('/studio') || p.startsWith('/pin-designer')) section = 'studio';
  else if (p.startsWith('/assets') || p.startsWith('/fx')) section = 'assets';
  else if (p.startsWith('/forum')) section = 'forum';
  else if (p.startsWith('/design')) section = 'studio';
  document.body.dataset.errlSection = section;
}

function enhanceHomeButton() {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('.errl-home-btn').forEach((btn) => {
    if (!btn.getAttribute('aria-label')) {
      btn.setAttribute('aria-label', 'Back to portal');
    }
    if (!btn.querySelector('.errl-home-face')) {
      const badge = document.createElement('span');
      badge.className = 'errl-home-face';
      badge.setAttribute('aria-hidden', 'true');
      badge.innerHTML =
        '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
        '<circle class="errl-home-face__path" cx="32" cy="32" r="24" stroke-width="3.2" />' +
        '<ellipse class="errl-home-face__path" cx="23" cy="27" rx="4.2" ry="6.2" stroke-width="2.4" />' +
        '<ellipse class="errl-home-face__path" cx="41" cy="27" rx="4.2" ry="6.2" stroke-width="2.4" />' +
        '<path class="errl-home-face__path" d="M22 41 Q32 48 42 41 Q32 44 22 41 Z" stroke-width="2.2" />' +
        '</svg>';
      const chevron = btn.querySelector('.chevron');
      if (chevron && chevron.nextSibling) {
        btn.insertBefore(badge, chevron.nextSibling);
      } else {
        btn.prepend(badge);
      }
      if (!reduced) {
        let timer = null;
        const drift = () => {
          badge.style.setProperty('--logo-hue', String(Math.floor(Math.random() * 360)));
          timer = window.setTimeout(drift, 18000 + Math.floor(Math.random() * 8000));
        };
        timer = window.setTimeout(drift, 4000);
        window.addEventListener('pagehide', () => window.clearTimeout(timer), { once: true });
      }
    }
  });
}

apply();
tagCurrentSection();
enhanceHomeButton();
bindHeaderScroll();
mountBrowseDrawer();
mountForumPulse();

window.addEventListener('storage', (e) => {
  if (e.key === KEY) apply();
});

try {
  window.errlSetDesignNavVisibility = function (visible) {
    try {
      if (visible) localStorage.setItem(KEY, 'true');
      else localStorage.removeItem(KEY);
    } catch (_) {}
    apply();
  };
  window.__errlSyncDesignNavFromStorage = apply;
} catch (_) {}
