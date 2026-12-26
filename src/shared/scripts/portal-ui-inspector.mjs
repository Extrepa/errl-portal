/**
 * Dev-only visual UI-part inspector.
 * Activates ONLY when `?inspect=1` is present in the URL.
 * Draws labeled bounding boxes over every `[data-ui-part]` element on screen;
 * clicking a badge copies its part name so you can reference it directly in chat.
 */
let inspectorCleanup = null;

export function isUiInspectorMounted() {
  return Boolean(typeof document !== 'undefined' && document.getElementById('errlUiInspectorLayer'));
}

export function unmountUiInspector() {
  if (typeof inspectorCleanup === 'function') {
    inspectorCleanup();
    inspectorCleanup = null;
  }
  const existing = typeof document !== 'undefined' ? document.getElementById('errlUiInspectorLayer') : null;
  if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
}

export function mountUiInspector() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (document.getElementById('errlUiInspectorLayer')) return;

  const layer = document.createElement('div');
  layer.id = 'errlUiInspectorLayer';
  layer.setAttribute('aria-hidden', 'true');
  Object.assign(layer.style, {
    position: 'fixed',
    inset: '0',
    pointerEvents: 'none',
    zIndex: '2147483640',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  });

  const banner = document.createElement('div');
  banner.textContent = 'UI MAP INSPECT (?inspect=1) · Click any badge to copy data-ui-part';
  Object.assign(banner.style, {
    position: 'fixed',
    bottom: '8px',
    left: '50%',
    transform: 'translateX(-50%)',
    background: 'rgba(2, 7, 14, 0.92)',
    color: '#34e1ff',
    border: '1px solid rgba(52, 225, 255, 0.65)',
    borderRadius: '999px',
    padding: '4px 12px',
    fontSize: '11px',
    letterSpacing: '0.03em',
    pointerEvents: 'auto',
    boxShadow: '0 4px 18px rgba(0, 0, 0, 0.55)',
  });
  layer.appendChild(banner);

  const boxesRoot = document.createElement('div');
  layer.appendChild(boxesRoot);

  const COLORS = ['#34e1ff', '#ff34f5', '#00f5a0', '#ffe95c', '#ff9f43', '#a855ff'];

  function render() {
    boxesRoot.textContent = '';
    const nodes = document.querySelectorAll('[data-ui-part]');
    const cornerCounts = new Map();
    let idx = 0;
    nodes.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) return;
      const cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return;
      const name = el.getAttribute('data-ui-part');
      if (!name) return;
      const color = COLORS[idx++ % COLORS.length];

      const boxLeft = Math.max(0, rect.left);
      const boxTop = Math.max(0, rect.top);
      const bucketKey = `${Math.round(boxLeft / 16)},${Math.round(boxTop / 16)}`;
      const offset = cornerCounts.get(bucketKey) || 0;
      cornerCounts.set(bucketKey, offset + 1);

      const box = document.createElement('div');
      Object.assign(box.style, {
        position: 'fixed',
        left: `${boxLeft}px`,
        top: `${boxTop}px`,
        width: `${Math.min(window.innerWidth - boxLeft, rect.width)}px`,
        height: `${Math.min(window.innerHeight - boxTop, rect.height)}px`,
        outline: `1.5px dashed ${color}`,
        outlineOffset: '-1px',
        pointerEvents: 'none',
      });

      const badge = document.createElement('button');
      badge.type = 'button';
      badge.textContent = name;
      Object.assign(badge.style, {
        position: 'absolute',
        top: `${2 + offset * 20}px`,
        left: '2px',
        background: 'rgba(2, 7, 14, 0.9)',
        color,
        border: `1px solid ${color}`,
        borderRadius: '4px',
        padding: '1px 5px',
        fontSize: '10px',
        lineHeight: '1.3',
        cursor: 'pointer',
        pointerEvents: 'auto',
        whiteSpace: 'nowrap',
      });
      badge.addEventListener('click', (e) => {
        e.stopPropagation();
        try {
          navigator.clipboard?.writeText(name);
          const prev = badge.textContent;
          badge.textContent = `copied: ${name}`;
          window.setTimeout(() => { badge.textContent = prev; }, 900);
        } catch (_) {}
      });

      box.appendChild(badge);
      boxesRoot.appendChild(box);
    });
  }

  document.body.appendChild(layer);
  render();
  let raf = 0;
  const schedule = () => {
    if (raf) return;
    raf = window.requestAnimationFrame(() => {
      raf = 0;
      render();
    });
  };
  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('scroll', schedule, { passive: true, capture: true });
  const mo = new MutationObserver(schedule);
  mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'style', 'open'] });

  inspectorCleanup = () => {
    if (raf) window.cancelAnimationFrame(raf);
    window.removeEventListener('resize', schedule);
    window.removeEventListener('scroll', schedule, true);
    mo.disconnect();
  };
}

export function maybeMountUiInspector() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  let enabled = false;
  try {
    enabled = new URLSearchParams(window.location.search).get('inspect') === '1';
  } catch (_) {
    return;
  }
  if (enabled) mountUiInspector();
}

if (typeof window !== 'undefined') {
  window.errlUiInspector = {
    mount: mountUiInspector,
    unmount: unmountUiInspector,
    isActive: isUiInspectorMounted,
    toggle: (force) => {
      const next = typeof force === 'boolean' ? force : !isUiInspectorMounted();
      if (next) mountUiInspector();
      else unmountUiInspector();
      return next;
    },
  };
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', maybeMountUiInspector, { once: true });
  } else {
    maybeMountUiInspector();
  }
}
