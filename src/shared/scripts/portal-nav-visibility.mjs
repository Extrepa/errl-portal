import './warp-portal-nav.mjs';
import { bindHeaderScroll } from './portal-header-scroll.mjs';
import { mountBrowseDrawer } from './portal-browse-drawer.mjs';
import { mountForumPulse } from './portal-live-pulse.mjs';

/**
 * Syncs Design nav visibility with localStorage (errl_portal_show_design_nav).
 * Same key as the Errl Phone "Show Design in navigation" toggle on the landing page.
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

function enhanceHomeButton() {
  document.querySelectorAll('.errl-home-btn').forEach((btn) => {
    if (!btn.getAttribute('aria-label')) {
      btn.setAttribute('aria-label', 'Back to portal');
    }
  });
}

apply();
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
