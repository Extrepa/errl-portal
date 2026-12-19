/**
 * Bidirectional warp nav for static portal pages:
 * - Arrival fade-in when sessionStorage handoff is set
 * - Outbound intercept on internal portal links (subpage ↔ subpage, subpage → portal)
 * - Destination-tinted Forum neon chroma ribbon + Walking Errl overlay (>160ms)
 * - Non-blocking chromatic departure ribbon when crossing into forum.errl.wtf
 */
const HANDOFF_KEY = 'errl_warp_handoff';
const WARP_SHOW_DELAY_MS = 160;
const WARP_MAX_MS = 8000;
const WALKING_ERRL_PATH = '/assets/walking-errl/index.html?embed=1';

let warpBusy = false;
const prefetched = new Set();

function resolveSectionChroma(href) {
  try {
    const u = new URL(href, window.location.href);
    if (u.hostname.includes('forum.errl.wtf')) {
      return {
        primary: '#ff34f5',
        secondary: '#34e1ff',
        tertiary: '#f5ffb7',
        label: 'Entering Errl Forum…',
      };
    }
    const p = u.pathname.toLowerCase();
    if (p.startsWith('/gallery')) {
      return { primary: '#f5ffb7', secondary: '#ff34f5', tertiary: '#34e1ff', label: 'Opening Gallery…' };
    }
    if (p.startsWith('/studio') || p.startsWith('/errl-designer') || p.startsWith('/pin-designer')) {
      return { primary: '#00f5a0', secondary: '#34e1ff', tertiary: '#ff34f5', label: 'Opening Studio…' };
    }
    if (p.startsWith('/about')) {
      return { primary: '#34e1ff', secondary: '#b026ff', tertiary: '#00f5a0', label: 'Opening About…' };
    }
    if (p.startsWith('/assets') || p.startsWith('/fx')) {
      return { primary: '#b026ff', secondary: '#34e1ff', tertiary: '#f5ffb7', label: 'Opening Vault…' };
    }
  } catch (_) {}
  return { primary: '#34e1ff', secondary: '#ff34f5', tertiary: '#00f5a0', label: 'Warping to Portal…' };
}

function ensureProgressBar() {
  let bar = document.getElementById('errl-warp-progress');
  if (bar) return bar;
  bar = document.createElement('div');
  bar.id = 'errl-warp-progress';
  bar.className = 'errl-warp-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  return bar;
}

function triggerChromaticRibbon(href) {
  const chroma = resolveSectionChroma(href);
  const bar = ensureProgressBar();
  bar.style.setProperty('--warp-c1', chroma.primary);
  bar.style.setProperty('--warp-c2', chroma.secondary);
  bar.style.setProperty('--warp-c3', chroma.tertiary);
  bar.classList.remove('is-active');
  void bar.offsetWidth;
  bar.classList.add('is-active');
  return chroma;
}

function runArrival() {
  try {
    if (sessionStorage.getItem(HANDOFF_KEY) !== '1') return;
    sessionStorage.removeItem(HANDOFF_KEY);
    document.documentElement.classList.add('errl-warp-arriving');
    const reveal = () => {
      document.documentElement.classList.remove('errl-warp-arriving');
      document.documentElement.classList.add('errl-warp-arrived');
    };
    if (document.readyState === 'complete') {
      requestAnimationFrame(reveal);
      return;
    }
    window.addEventListener('load', () => requestAnimationFrame(reveal), { once: true });
  } catch (_) {}
}

function isModifiedClick(event) {
  return (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  );
}

function resolveHref(a) {
  const raw = a.getAttribute('href');
  if (!raw) return null;
  try {
    return new URL(raw, window.location.href).href;
  } catch (_) {
    return null;
  }
}

function isForumEcosystemLink(a) {
  if (!a || a.target === '_blank' || a.hasAttribute('download')) return false;
  const href = resolveHref(a);
  if (!href) return false;
  try {
    const u = new URL(href);
    return u.hostname.toLowerCase() === 'forum.errl.wtf';
  } catch (_) {
    return false;
  }
}

function isInternalPortalLink(a) {
  if (!a || a.target === '_blank' || a.hasAttribute('download')) return false;
  const href = resolveHref(a);
  if (!href) return false;
  let url;
  try {
    url = new URL(href);
  } catch (_) {
    return false;
  }
  if (url.origin !== window.location.origin) return false;
  if (a.hasAttribute('data-portal-link')) return true;
  if (a.classList.contains('errl-home-btn')) return true;
  if (a.classList.contains('errl-browse-link')) return true;
  if (!a.classList.contains('errl-bubble-btn')) return false;
  const path = url.pathname.replace(/\/index\.html$/, '/').replace(/\/$/, '') || '/';
  return path === '' || path === '/' || path === '/about' || path === '/gallery' || path === '/studio';
}

function ensureWarpOverlay(chroma) {
  let root = document.getElementById('errl-warp-portal-overlay');
  if (!root) {
    root = document.createElement('div');
    root.id = 'errl-warp-portal-overlay';
    root.className = 'errl-warp-portal-overlay';
    root.setAttribute('aria-hidden', 'true');
    const frame = document.createElement('iframe');
    frame.className = 'errl-warp-portal-overlay__loader';
    frame.src = WALKING_ERRL_PATH;
    frame.title = '';
    frame.setAttribute('tabindex', '-1');
    root.appendChild(frame);
    document.body.appendChild(root);
  }
  if (chroma) {
    root.style.setProperty('--warp-c1', chroma.primary);
    root.style.setProperty('--warp-c2', chroma.secondary);
  }
  return root;
}

function showWarpDeparting(chroma) {
  document.documentElement.classList.add('errl-warp-departing');
  try {
    document.body.dataset.errlWarpStage = 'OUT';
  } catch (_) {}
  const overlay = ensureWarpOverlay(chroma);
  overlay.hidden = false;
}

function prefetchRoute(href) {
  if (!href || prefetched.has(href)) return;
  prefetched.add(href);
  fetch(href, { method: 'GET', credentials: 'same-origin', cache: 'force-cache' }).catch(() => {
    prefetched.delete(href);
  });
}

async function startWarpNav(href) {
  if (warpBusy || !href) return;
  warpBusy = true;

  const chroma = triggerChromaticRibbon(href);

  // Instant navigation when already prefetched (zero artificial loading delay)
  if (prefetched.has(href)) {
    window.location.assign(href);
    return;
  }

  let finished = false;
  const go = () => {
    if (finished) return;
    finished = true;
    window.clearTimeout(loaderTimer);
    window.clearTimeout(maxTimer);
    window.location.assign(href);
  };

  // Only reveal the Walking Errl overlay if the route genuinely takes >160ms
  const loaderTimer = window.setTimeout(() => {
    if (finished) return;
    try {
      sessionStorage.setItem(HANDOFF_KEY, '1');
    } catch (_) {}
    showWarpDeparting(chroma);
  }, WARP_SHOW_DELAY_MS);

  const maxTimer = window.setTimeout(go, WARP_MAX_MS);

  try {
    await fetch(href, { method: 'GET', credentials: 'same-origin', cache: 'force-cache' });
    prefetched.add(href);
  } catch (_) {}

  go();
}

function bindWarpNav() {
  document.addEventListener(
    'click',
    (event) => {
      const a = event.target.closest?.('a');
      if (!a || isModifiedClick(event)) return;

      // Cross-subdomain Forum jump: show instant chromatic ribbon without blocking navigation
      if (isForumEcosystemLink(a)) {
        triggerChromaticRibbon(resolveHref(a));
        return;
      }

      if (!isInternalPortalLink(a)) return;
      const href = resolveHref(a);
      if (!href || href === window.location.href) return;
      event.preventDefault();
      event.stopPropagation();
      startWarpNav(href);
    },
    { capture: true },
  );

  document.addEventListener(
    'mouseover',
    (event) => {
      const a = event.target.closest?.('a');
      if (!a || !isInternalPortalLink(a)) return;
      prefetchRoute(resolveHref(a));
    },
    { passive: true },
  );

  document.addEventListener(
    'focusin',
    (event) => {
      const a = event.target.closest?.('a');
      if (!a || !isInternalPortalLink(a)) return;
      prefetchRoute(resolveHref(a));
    },
    { passive: true },
  );
}

runArrival();
bindWarpNav();
