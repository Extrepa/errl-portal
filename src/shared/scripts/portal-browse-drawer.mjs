/**
 * Shared Browse Mega-Drawer for Errl Portal.
 * Built on native modal <dialog> + horizontal scroll-snap swipe-to-dismiss
 * with scroll-driven backdrop fade and cross-browser fallbacks.
 */

const BROWSE_SECTIONS = [
  {
    title: 'Portal Core',
    items: [
      { label: 'Portal Home', desc: 'Interactive cosmic landing & Errl Phone', href: '/', tag: 'home' },
      { label: 'Art Gallery', desc: '315 artworks across 8 collections', href: '/gallery/', tag: 'art images collections' },
      { label: 'Studio Hub', desc: 'Interactive toys, customizers & labs', href: '/studio/', tag: 'tools create' },
      { label: 'About & Lore', desc: 'Story of Errl & Extrepa Continuum', href: '/about/', tag: 'lore info' },
    ],
  },
  {
    title: 'Studio Tools & Toys',
    items: [
      { label: 'SVG Color Customizer', desc: 'Paint Errl, metallic finishes & shareable presets', href: '/studio/svg-colorer/', tag: 'color svg paint customizer' },
      { label: 'Pin Designer', desc: 'Interactive Errl enamel pin designer', href: '/pin-designer/', tag: 'pin merch design' },
      { label: 'Face Designer', desc: 'Errl face & expression customizer', href: '/pin-designer-face-only/', tag: 'face avatar design' },
      { label: 'Psychedelic Math Lab', desc: '100 interactive generative math toys', href: '/studio/math-lab/', tag: 'math generative fractal' },
      { label: 'Shape Madness', desc: '32 shader labs & audio-reactive studies', href: '/studio/shape-madness/', tag: 'shaders audio webgl' },
      { label: 'LimeWire Simulator', desc: 'Retro 2000s P2P nostalgia toy', href: '/studio/limewire-simulator/', tag: 'retro music nostalgia' },
    ],
  },
  {
    title: 'Vault & Shader Labs',
    items: [
      { label: 'Element & UI Vault', desc: '36 reusable loaders, coins & CSS primitives', href: '/assets/', tag: 'components css ui vault' },
      { label: 'Metaball Shader Lab', desc: 'Isolated 3D goo shader sandbox', href: '/fx/metaball-lab/', tag: 'threejs webgl goo' },
      { label: 'Hue Filter Sandbox', desc: 'Interactive color & hue filter tests', href: '/fx/hue-examples.html', tag: 'fx color filter' },
    ],
  },
  {
    title: 'Community (forum.errl.wtf)',
    items: [
      { label: 'Forum Feed', desc: 'Latest posts & activity across the community', href: 'https://forum.errl.wtf/feed', external: true, tag: 'community forum feed' },
      { label: 'Explore Sections', desc: 'All 10 forum rooms & categories', href: 'https://forum.errl.wtf/?home=1', external: true, tag: 'forum directory rooms' },
      { label: 'Events & RSVPs', desc: 'Upcoming gatherings & attendance', href: 'https://forum.errl.wtf/events', external: true, tag: 'events calendar rsvp' },
      { label: 'Music & Vibes', desc: 'Tracks, SoundCloud embeds & vibe ratings', href: 'https://forum.errl.wtf/music', external: true, tag: 'music boombox soundcloud' },
      { label: 'Art & Nostalgia', desc: 'Share creations, throws & retro finds', href: 'https://forum.errl.wtf/art-nostalgia', external: true, tag: 'art nostalgia showcase' },
      { label: 'Projects & Devlog', desc: 'Builds, prototypes & forum updates', href: 'https://forum.errl.wtf/projects', external: true, tag: 'projects devlog builds' },
    ],
  },
];

function normalizePath(href) {
  try {
    const u = new URL(href, window.location.origin);
    if (u.origin !== window.location.origin) return '';
    return u.pathname.replace(/\/index\.html$/, '/').replace(/\/$/, '') || '/';
  } catch (_) {
    return '';
  }
}

function buildDrawerMarkup(currentPath) {
  const sectionsHtml = BROWSE_SECTIONS.map((section) => {
    const itemsHtml = section.items
      .map((item) => {
        const isCurrent = !item.external && normalizePath(item.href) === currentPath;
        const searchText = `${item.label} ${item.desc} ${item.tag || ''} ${section.title}`.toLowerCase();
        const badge = item.external ? '<span class="errl-browse-link__ext" aria-hidden="true">↗</span>' : '';
        return `
          <li class="errl-browse-item" data-search="${searchText.replace(/"/g, '&quot;')}">
            <a class="errl-browse-link${isCurrent ? ' is-current' : ''}" href="${item.href}"${isCurrent ? ' aria-current="page"' : ''}>
              <span class="errl-browse-link__row">
                <span class="errl-browse-link__title">${item.label}</span>
                ${badge}
              </span>
              <span class="errl-browse-link__desc">${item.desc}</span>
            </a>
          </li>
        `;
      })
      .join('');

    return `
      <section class="errl-browse-group" data-browse-group="1">
        <h3 class="errl-browse-group__title">${section.title}</h3>
        <ul class="errl-browse-list">${itemsHtml}</ul>
      </section>
    `;
  }).join('');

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
            placeholder="Filter tools, labs, forum rooms…"
            aria-label="Filter Errl routes and tools"
            autocomplete="off"
          />
        </div>
        <div class="errl-browse-drawer__body" id="errl-browse-groups">
          ${sectionsHtml}
          <p class="errl-browse-drawer__empty" id="errl-browse-empty" hidden>No matching Errl routes found.</p>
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

  const openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.id = 'errl-browse-open';
  openBtn.className = 'errl-bubble-btn errl-browse-trigger';
  openBtn.setAttribute('aria-label', 'Browse all Errl pages');
  openBtn.setAttribute('aria-expanded', 'false');
  openBtn.setAttribute('aria-controls', 'errl-browse-drawer');
  openBtn.innerHTML =
    '<span class="errl-nav-label errl-nav-label--full">Browse</span><span class="errl-nav-label errl-nav-label--short" aria-hidden="true">☰</span>';
  nav.appendChild(openBtn);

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
  if (!scroller || !sheet || !closeBtn) return;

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

  async function openDrawer() {
    if (drawer.open) return;
    isClosing = false;
    drawer.showModal();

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

  if (filterInput) {
    filterInput.addEventListener('input', () => {
      const q = filterInput.value.trim().toLowerCase();
      let visibleTotal = 0;
      drawer.querySelectorAll('[data-browse-group="1"]').forEach((group) => {
        let groupVisible = 0;
        group.querySelectorAll('.errl-browse-item').forEach((li) => {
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
      if (emptyEl) emptyEl.hidden = visibleTotal > 0;
    });
  }
}
