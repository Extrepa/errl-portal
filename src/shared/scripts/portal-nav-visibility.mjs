import './warp-portal-nav.mjs';
import './errl-session.mjs';
import { bindHeaderScroll } from './portal-header-scroll.mjs';
import { mountBrowseDrawer } from './portal-browse-drawer.mjs';
import { mountForumPulse } from './portal-live-pulse.mjs';
import { mountSubpageBackdrop } from './portal-subpage-backdrop.mjs';
import { initPortalBorderFxHost } from './portal-border-fx-host.mjs';
import { initSpotABug } from './portal-spot-a-bug.mjs';
import './portal-ui-inspector.mjs';

const ERRL_FACE_SVG_URL = new URL('../assets/portal/L4_Central/errl-face-2.svg', import.meta.url).href;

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
  else if (p.startsWith('/studio') || p.startsWith('/errl-designer') || p.startsWith('/pin-designer')) section = 'studio';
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
      badge.innerHTML = `<img class="errl-home-face__img" src="${ERRL_FACE_SVG_URL}" alt="" width="22" height="22" decoding="async" />`;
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
mountSubpageBackdrop();
initPortalBorderFxHost();
initSpotABug();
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
