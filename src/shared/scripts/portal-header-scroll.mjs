/**
 * Adds .errl-header--scrolled when the page scrolls — subtle glass only when needed.
 * Also mounts the arrowless Forum-style Return-to-Top Errl orb on scrollable Portal subpages.
 */
const ERRL_ORB_FACE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" class="errl-portal-scroll-top__face" aria-hidden="true" focusable="false">' +
  '<circle cx="50" cy="50" r="43" fill="#05080f" stroke="currentColor" stroke-width="3.2" />' +
  '<ellipse cx="33.5" cy="42" rx="8.2" ry="13.5" transform="rotate(-8 33.5 42)" fill="#05080f" stroke="currentColor" stroke-width="3.2" />' +
  '<ellipse cx="66.5" cy="41.5" rx="8.6" ry="13.8" transform="rotate(7 66.5 41.5)" fill="#05080f" stroke="currentColor" stroke-width="3.2" />' +
  '<rect x="34" y="69" width="31" height="11.5" rx="5.75" fill="#05080f" stroke="currentColor" stroke-width="3.2" />' +
  '</svg>';

function ensureSubpageScrollTopButton() {
  if (typeof document === 'undefined') return null;
  // Don't collide with Portal Home's minimized Customize orb
  if (document.getElementById('errlPanel')) return null;
  let btn = document.getElementById('errlPortalScrollTop');
  if (btn) return btn;

  btn = document.createElement('button');
  btn.id = 'errlPortalScrollTop';
  btn.type = 'button';
  btn.className = 'errl-portal-scroll-top';
  btn.setAttribute('aria-label', 'Return to top');
  btn.title = 'Return to top';
  btn.innerHTML = ERRL_ORB_FACE_SVG;
  btn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  document.body.appendChild(btn);
  return btn;
}

export function bindHeaderScroll() {
  const scrollTopBtn = ensureSubpageScrollTopButton();

  const onScroll = () => {
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    const scrolled = y > 8;
    document.querySelectorAll('.errl-header').forEach((header) => {
      header.classList.toggle('errl-header--scrolled', scrolled);
    });
    if (scrollTopBtn) {
      const scrollable = document.documentElement.scrollHeight > window.innerHeight + 120;
      scrollTopBtn.classList.toggle('is-visible', scrollable && y > 260);
    }
  };

  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  return () => window.removeEventListener('scroll', onScroll);
}
