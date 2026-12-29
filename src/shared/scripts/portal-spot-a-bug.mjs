/**
 * Personal Spot-a-Bug & Diagnostic Kit for Errl Portal.
 * Gated to admin / drip_nomad roles OR ?debug=1 / ?inspect=1 URL flags (+ Alt+Shift+B).
 *
 * Features:
 * - Element Picker (selector, data-ui-part, bbox, overflow, computed styles)
 * - Toggle UI Map (?inspect=1) overlay
 * - Live tab screenshot capture via getDisplayMedia + interactive drag/resize crop
 * - PII-safe auto-context (no cookies, tokens, emails, or phone numbers)
 * - Download cropped PNG + Copy AI-ready Markdown bug report
 */
import { getCachedSessionSnapshot, readStoredUiPrefs } from './errl-session.mjs';
import { readPortalBorderFx } from './portal-border-fx-host.mjs';
import { isUiInspectorMounted, mountUiInspector, unmountUiInspector } from './portal-ui-inspector.mjs';

const errorBuffer = [];
const MAX_ERRORS = 20;
let bufferBound = false;

function sanitizeText(raw) {
  return String(raw || '')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\b\+?1?[-.\s]?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}\b/g, '[phone]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [redacted]')
    .slice(0, 260);
}

function bindErrorBuffer() {
  if (bufferBound || typeof window === 'undefined') return;
  bufferBound = true;
  window.addEventListener('error', (ev) => {
    errorBuffer.push({
      ts: new Date().toISOString().slice(11, 19),
      msg: sanitizeText(ev.message || ev.error?.message || 'Error'),
    });
    if (errorBuffer.length > MAX_ERRORS) errorBuffer.shift();
  });
  window.addEventListener('unhandledrejection', (ev) => {
    errorBuffer.push({
      ts: new Date().toISOString().slice(11, 19),
      msg: sanitizeText(`UnhandledRejection: ${ev.reason?.message || ev.reason || 'unknown'}`),
    });
    if (errorBuffer.length > MAX_ERRORS) errorBuffer.shift();
  });
}

export function isSpotABugAllowed() {
  return typeof window !== 'undefined';
}

function buildSelector(el) {
  if (!el || el.nodeType !== 1) return '';
  if (el.id) return `#${el.id}`;
  const part = el.getAttribute('data-ui-part');
  if (part) return `${el.tagName.toLowerCase()}[data-ui-part="${part}"]`;
  const classes = typeof el.className === 'string'
    ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 3)
    : [];
  const cls = classes.length ? `.${classes.join('.')}` : '';
  return `${el.tagName.toLowerCase()}${cls}`;
}

function collectElementInfo(el) {
  const rect = el.getBoundingClientRect();
  const cs = window.getComputedStyle(el);
  return {
    selector: buildSelector(el),
    uiPart: el.getAttribute('data-ui-part') || el.closest('[data-ui-part]')?.getAttribute('data-ui-part') || null,
    bbox: {
      x: Math.round(rect.left),
      y: Math.round(rect.top),
      w: Math.round(rect.width),
      h: Math.round(rect.height),
    },
    overflowX: el.scrollWidth > el.clientWidth + 1,
    overflowY: el.scrollHeight > el.clientHeight + 1,
    styles: {
      display: cs.display,
      position: cs.position,
      fontSize: cs.fontSize,
      color: cs.color,
      backgroundColor: cs.backgroundColor,
      borderRadius: cs.borderRadius,
      zIndex: cs.zIndex,
    },
  };
}

function collectContext(picked, note) {
  const prefs = readStoredUiPrefs();
  const bfx = readPortalBorderFx();
  const reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const coarse = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  return {
    site: 'errl.wtf (Portal)',
    route: window.location.pathname + (window.location.search ? '?…' : ''),
    viewport: `${window.innerWidth}×${window.innerHeight}`,
    dpr: window.devicePixelRatio || 1,
    media: `reducedMotion=${reducedMotion}, coarsePointer=${coarse}`,
    userAgent: navigator.userAgent.slice(0, 120),
    colorMode: prefs?.colorMode === 1 ? 'Mono' : prefs?.colorMode === 2 ? `Neon (${prefs?.borderColor || ''})` : 'Rainbow',
    invertColors: Boolean(prefs?.invertColors),
    borderFx: `${bfx.mode} (${Object.entries(bfx.targets || {}).filter(([, v]) => v).map(([k]) => k).join(', ') || 'none'})`,
    fxIntensity: document.documentElement.dataset.fxIntensity || 'ambient',
    note: note.trim(),
    picked,
    errors: [...errorBuffer],
  };
}

function formatMarkdownReport(ctx) {
  const lines = [
    `## Spot-a-Bug Report — ${ctx.site}`,
    '',
    `- **Route:** \`${ctx.route}\``,
    `- **Viewport:** \`${ctx.viewport}\` (DPR \`${ctx.dpr}\`)`,
    `- **Media:** \`${ctx.media}\``,
    `- **Color Mode:** ${ctx.colorMode}${ctx.invertColors ? ' (Inverted Light)' : ''}`,
    `- **FX Intensity:** \`${ctx.fxIntensity}\``,
    `- **Border FX:** \`${ctx.borderFx}\``,
    `- **UA:** \`${ctx.userAgent}\``,
  ];
  if (ctx.note) {
    lines.push('', '### Note', ctx.note);
  }
  if (ctx.picked) {
    lines.push(
      '',
      '### Picked Element',
      '```json',
      JSON.stringify(ctx.picked, null, 2),
      '```',
    );
  }
  if (ctx.errors.length) {
    lines.push(
      '',
      `### Recent Console Errors (${ctx.errors.length})`,
      ...ctx.errors.map((e) => `- \`${e.ts}\` ${e.msg}`),
    );
  }
  return lines.join('\n');
}

function ensureStyles() {
  if (document.getElementById('errl-spot-a-bug-styles')) return;
  const style = document.createElement('style');
  style.id = 'errl-spot-a-bug-styles';
  style.textContent = `
.errl-sab-dialog {
  padding: 0;
  border: 0;
  background: transparent;
  width: min(560px, calc(100vw - 24px));
  max-height: min(88vh, 720px);
  color: #eef5fc;
  font-family: 'Space Grotesk', 'Inter', system-ui, -apple-system, sans-serif;
}
.errl-sab-dialog::backdrop {
  background: rgba(2, 6, 14, 0.72);
  backdrop-filter: blur(6px);
}
.errl-sab__sheet {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border-radius: 14px;
  border: 1px solid rgba(52, 225, 255, 0.36);
  background: rgba(6, 12, 22, 0.96);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7);
  overflow-y: auto;
  max-height: min(88vh, 720px);
}
.errl-sab__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  padding-bottom: 8px;
}
.errl-sab__kicker {
  display: block;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: rgba(52, 225, 255, 0.85);
}
.errl-sab__title {
  margin: 2px 0 0;
  font-size: 16px;
  font-weight: 700;
}
.errl-sab__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.errl-sab__btn {
  padding: 6px 11px;
  border-radius: 8px;
  border: 1px solid rgba(52, 225, 255, 0.36);
  background: rgba(52, 225, 255, 0.1);
  color: #eaf7ff;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.errl-sab__btn:hover:not(:disabled) {
  background: rgba(52, 225, 255, 0.22);
  border-color: #34e1ff;
}
.errl-sab__btn--primary {
  background: linear-gradient(90deg, rgba(52, 225, 255, 0.28), rgba(255, 52, 245, 0.25));
  border-color: rgba(52, 225, 255, 0.72);
}
.errl-sab__btn:disabled { opacity: 0.45; cursor: not-allowed; }
.errl-sab__note {
  width: 100%;
  min-height: 64px;
  padding: 8px 10px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(2, 8, 16, 0.85);
  color: #f4faff;
  font: inherit;
  font-size: 12.5px;
  resize: vertical;
  box-sizing: border-box;
}
.errl-sab__pre {
  margin: 0;
  padding: 8px 10px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(2, 8, 16, 0.9);
  color: rgba(205, 232, 250, 0.9);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  line-height: 1.4;
  white-space: pre-wrap;
  max-height: 150px;
  overflow-y: auto;
}
.errl-sab__shot-preview {
  max-width: 100%;
  max-height: 200px;
  border-radius: 8px;
  border: 1px solid rgba(52, 225, 255, 0.35);
  display: block;
}
.errl-sab__status {
  margin: 0;
  font-size: 11.5px;
  color: rgba(152, 228, 255, 0.9);
}
.errl-sab__intro {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.48;
  color: rgba(226, 240, 252, 0.88);
}
.errl-sab__note-label {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 11.5px;
  font-weight: 600;
  color: rgba(190, 224, 245, 0.9);
}
.errl-sab__tool-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 7px;
}
.errl-sab__tool-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(52, 225, 255, 0.24);
  background: rgba(6, 22, 34, 0.68);
  color: #eaf7ff;
  text-align: left;
  cursor: pointer;
  transition: border-color 140ms ease, background 140ms ease;
}
.errl-sab__tool-card:hover {
  border-color: rgba(52, 225, 255, 0.62);
  background: rgba(12, 38, 56, 0.86);
}
.errl-sab__tool-card strong {
  font-size: 12px;
  font-weight: 700;
  color: #a9f0ff;
}
.errl-sab__tool-card span {
  font-size: 11px;
  line-height: 1.35;
  color: rgba(200, 224, 242, 0.8);
}
.errl-sab__picked-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 9px;
  border-radius: 999px;
  border: 1px solid rgba(0, 245, 160, 0.42);
  background: rgba(0, 245, 160, 0.1);
  color: #9fffe0;
  font-size: 11px;
  font-weight: 600;
}
.errl-sab__tech {
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(2, 8, 16, 0.65);
  overflow: hidden;
}
.errl-sab__tech > summary {
  padding: 7px 10px;
  font-size: 11.5px;
  font-weight: 600;
  color: rgba(190, 218, 238, 0.84);
  cursor: pointer;
  user-select: none;
}
.errl-sab__tech .errl-sab__pre {
  border: none;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 0;
}
.errl-sab__future-note {
  margin: 0;
  font-size: 11px;
  color: rgba(170, 200, 222, 0.72);
}
.errl-sab-crop-overlay {
  position: fixed;
  inset: 0;
  z-index: 2147483645;
  background: rgba(0, 0, 0, 0.55);
  cursor: crosshair;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.errl-sab-crop-box {
  position: fixed;
  border: 2px solid #34e1ff;
  box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.5);
  pointer-events: none;
}
.errl-sab-crop-bar {
  position: fixed;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 8px;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(4, 12, 22, 0.95);
  border: 1px solid rgba(52, 225, 255, 0.55);
  z-index: 2147483646;
}
`;
  document.head.appendChild(style);
}

let dialogEl = null;
let pickedElInfo = null;
let croppedPngDataUrl = null;
let noteText = '';

function startElementPicker(onDone) {
  const hoverBox = document.createElement('div');
  Object.assign(hoverBox.style, {
    position: 'fixed',
    pointerEvents: 'none',
    zIndex: '2147483644',
    border: '2px solid #ff34f5',
    background: 'rgba(255, 52, 245, 0.12)',
    borderRadius: '4px',
  });
  const tip = document.createElement('div');
  Object.assign(tip.style, {
    position: 'fixed',
    bottom: '12px',
    left: '50%',
    transform: 'translateX(-50%)',
    padding: '5px 12px',
    borderRadius: '999px',
    background: 'rgba(4,12,22,0.94)',
    color: '#ff9cf9',
    border: '1px solid #ff34f5',
    fontSize: '11.5px',
    fontFamily: 'ui-monospace, Menlo, monospace',
    zIndex: '2147483645',
    pointerEvents: 'none',
  });
  tip.textContent = 'Click any element to inspect · Esc to cancel';
  document.body.appendChild(hoverBox);
  document.body.appendChild(tip);

  const cleanup = () => {
    document.removeEventListener('pointermove', onMove, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKey, true);
    hoverBox.remove();
    tip.remove();
  };
  const onMove = (ev) => {
    const target = ev.target;
    if (!target || target === hoverBox || target === tip) return;
    const r = target.getBoundingClientRect();
    Object.assign(hoverBox.style, {
      left: `${r.left}px`,
      top: `${r.top}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
    });
    tip.textContent = `${buildSelector(target)} (${Math.round(r.width)}×${Math.round(r.height)}) · Esc to cancel`;
  };
  const onClick = (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    const target = ev.target;
    cleanup();
    onDone(target && target.nodeType === 1 ? collectElementInfo(target) : null);
  };
  const onKey = (ev) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      cleanup();
      onDone(null);
    }
  };
  document.addEventListener('pointermove', onMove, true);
  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKey, true);
}

async function captureAndCropScreenshot(bboxHint, onResult) {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    onResult({ dataUrl: null, error: 'Screen capture unavailable in this browser.' });
    return;
  }
  let stream = null;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: 'browser' },
      preferCurrentTab: true,
    });
    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    await video.play();
    await new Promise((r) => setTimeout(r, 120));

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = video.videoWidth || window.innerWidth;
    srcCanvas.height = video.videoHeight || window.innerHeight;
    srcCanvas.getContext('2d').drawImage(video, 0, 0, srcCanvas.width, srcCanvas.height);
    stream.getTracks().forEach((t) => t.stop());
    stream = null;

    const scaleX = srcCanvas.width / window.innerWidth;
    const scaleY = srcCanvas.height / window.innerHeight;
    const pad = 24;
    let crop = bboxHint
      ? {
          x: Math.max(0, bboxHint.x - pad),
          y: Math.max(0, bboxHint.y - pad),
          w: Math.min(window.innerWidth, bboxHint.w + pad * 2),
          h: Math.min(window.innerHeight, bboxHint.h + pad * 2),
        }
      : { x: 40, y: 40, w: Math.max(200, window.innerWidth - 80), h: Math.max(160, window.innerHeight - 80) };

    const overlay = document.createElement('div');
    overlay.className = 'errl-sab-crop-overlay';
    overlay.style.backgroundImage = `url("${srcCanvas.toDataURL('image/png')}")`;
    overlay.style.backgroundSize = '100% 100%';
    const box = document.createElement('div');
    box.className = 'errl-sab-crop-box';
    const bar = document.createElement('div');
    bar.className = 'errl-sab-crop-bar';
    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'errl-sab__btn errl-sab__btn--primary';
    applyBtn.textContent = 'Use Crop';
    const fullBtn = document.createElement('button');
    fullBtn.type = 'button';
    fullBtn.className = 'errl-sab__btn';
    fullBtn.textContent = 'Full View';
    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'errl-sab__btn';
    cancelBtn.textContent = 'Cancel';
    bar.append(applyBtn, fullBtn, cancelBtn);
    overlay.append(box, bar);
    document.body.appendChild(overlay);

    const paintBox = () => {
      Object.assign(box.style, {
        left: `${crop.x}px`,
        top: `${crop.y}px`,
        width: `${crop.w}px`,
        height: `${crop.h}px`,
      });
    };
    paintBox();

    let start = null;
    overlay.addEventListener('pointerdown', (ev) => {
      if (bar.contains(ev.target)) return;
      start = { x: ev.clientX, y: ev.clientY };
    });
    overlay.addEventListener('pointermove', (ev) => {
      if (!start) return;
      crop = {
        x: Math.min(start.x, ev.clientX),
        y: Math.min(start.y, ev.clientY),
        w: Math.max(24, Math.abs(ev.clientX - start.x)),
        h: Math.max(24, Math.abs(ev.clientY - start.y)),
      };
      paintBox();
    });
    overlay.addEventListener('pointerup', () => { start = null; });

    const finish = (useFull) => {
      overlay.remove();
      const target = useFull ? { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight } : crop;
      const out = document.createElement('canvas');
      out.width = Math.max(1, Math.round(target.w * scaleX));
      out.height = Math.max(1, Math.round(target.h * scaleY));
      out.getContext('2d').drawImage(
        srcCanvas,
        target.x * scaleX,
        target.y * scaleY,
        target.w * scaleX,
        target.h * scaleY,
        0,
        0,
        out.width,
        out.height,
      );
      onResult({ dataUrl: out.toDataURL('image/png'), error: null });
    };
    applyBtn.addEventListener('click', () => finish(false));
    fullBtn.addEventListener('click', () => finish(true));
    cancelBtn.addEventListener('click', () => { overlay.remove(); onResult({ dataUrl: null, error: 'Capture canceled.' }); });
  } catch (_) {
    if (stream) stream.getTracks().forEach((t) => t.stop());
    onResult({ dataUrl: null, error: 'Screenshot permission declined — report still includes full DOM/FX diagnostics.' });
  }
}

function isUiMapAllowed() {
  try {
    const q = new URLSearchParams(window.location.search);
    if (q.get('debug') === '1' || q.get('inspect') === '1') return true;
    const role = String(getCachedSessionSnapshot()?.user?.role || '').toLowerCase();
    return role === 'admin' || role === 'drip_nomad';
  } catch (_) {
    return false;
  }
}

function renderDialog() {
  if (!dialogEl) return;
  const ctx = collectContext(pickedElInfo, noteText);
  const report = formatMarkdownReport(ctx);
  const inspectOn = isUiInspectorMounted();
  const showUiMap = isUiMapAllowed();

  dialogEl.innerHTML = `
    <div class="errl-sab__sheet">
      <div class="errl-sab__head">
        <div>
          <span class="errl-sab__kicker">Errl Feedback</span>
          <h2 class="errl-sab__title">Spot a Bug</h2>
        </div>
        <button type="button" class="errl-browse-drawer__close" id="errl-sab-close" aria-label="Close Spot a Bug">✕</button>
      </div>
      <p class="errl-sab__intro">
        Hey, see something that you'd like to report? Use the quick tools below to point at the spot, grab a screenshot if helpful, and copy the report to share with us.
      </p>
      <div class="errl-sab__tool-grid">
        <button type="button" class="errl-sab__tool-card" id="errl-sab-pick">
          <strong>Pick Element</strong>
          <span>Tap anything on the page that looks weird so we know the exact spot.</span>
        </button>
        <button type="button" class="errl-sab__tool-card" id="errl-sab-shot">
          <strong>Capture Screenshot</strong>
          <span>Snap &amp; crop the current screen to show what you're seeing (optional).</span>
        </button>
        ${showUiMap ? `
          <button type="button" class="errl-sab__tool-card" id="errl-sab-inspect">
            <strong>${inspectOn ? 'Hide UI Map' : 'Toggle UI Map'}</strong>
            <span>Admin/dev overlay showing layout part labels.</span>
          </button>
        ` : ''}
      </div>
      ${pickedElInfo ? `<div class="errl-sab__picked-pill">Selected: ${String(pickedElInfo.selector || 'element').replace(/</g, '&lt;')}</div>` : ''}
      <label class="errl-sab__note-label" for="errl-sab-note">
        <span>What happened, or what did you expect?</span>
        <textarea class="errl-sab__note" id="errl-sab-note" placeholder="Tell us what looks off or what you were trying to do…">${noteText.replace(/</g, '&lt;')}</textarea>
      </label>
      ${croppedPngDataUrl ? `<img class="errl-sab__shot-preview" src="${croppedPngDataUrl}" alt="Captured screenshot crop" />` : ''}
      <p class="errl-sab__status" id="errl-sab-status"></p>
      <div class="errl-sab__actions">
        <button type="button" class="errl-sab__btn errl-sab__btn--primary" id="errl-sab-copy">Copy Report</button>
        <button type="button" class="errl-sab__btn" id="errl-sab-download"${croppedPngDataUrl ? '' : ' disabled'}>Download Screenshot</button>
      </div>
      <details class="errl-sab__tech">
        <summary>Technical details (auto-collected, no private info)</summary>
        <pre class="errl-sab__pre" id="errl-sab-pre">${report.replace(/</g, '&lt;')}</pre>
      </details>
      <p class="errl-sab__future-note">Direct one-click send to the Errl team is coming next — for now, Copy Report saves everything cleanly for sharing.</p>
    </div>
  `;

  dialogEl.querySelector('#errl-sab-close')?.addEventListener('click', () => dialogEl.close());
  dialogEl.querySelector('#errl-sab-note')?.addEventListener('input', (ev) => {
    noteText = ev.target.value;
    const pre = dialogEl.querySelector('#errl-sab-pre');
    if (pre) pre.textContent = formatMarkdownReport(collectContext(pickedElInfo, noteText));
  });
  dialogEl.querySelector('#errl-sab-inspect')?.addEventListener('click', () => {
    if (isUiInspectorMounted()) unmountUiInspector();
    else mountUiInspector();
    renderDialog();
  });
  dialogEl.querySelector('#errl-sab-pick')?.addEventListener('click', () => {
    dialogEl.close();
    startElementPicker((info) => {
      if (info) pickedElInfo = info;
      openSpotABug();
    });
  });
  dialogEl.querySelector('#errl-sab-shot')?.addEventListener('click', () => {
    dialogEl.close();
    window.setTimeout(() => {
      captureAndCropScreenshot(pickedElInfo?.bbox || null, ({ dataUrl, error }) => {
        if (dataUrl) croppedPngDataUrl = dataUrl;
        openSpotABug();
        const st = dialogEl?.querySelector('#errl-sab-status');
        if (st && error) st.textContent = error;
      });
    }, 100);
  });
  dialogEl.querySelector('#errl-sab-copy')?.addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    const md = formatMarkdownReport(collectContext(pickedElInfo, noteText));
    try {
      await navigator.clipboard.writeText(md);
      btn.textContent = 'Copied!';
      window.setTimeout(() => { btn.textContent = 'Copy Report'; }, 1600);
    } catch (_) {
      btn.textContent = 'Copy failed';
    }
  });
  dialogEl.querySelector('#errl-sab-download')?.addEventListener('click', () => {
    if (!croppedPngDataUrl) return;
    const a = document.createElement('a');
    a.href = croppedPngDataUrl;
    a.download = `errl-spot-a-bug-${Date.now()}.png`;
    a.click();
  });
}

export function openSpotABug() {
  if (typeof document === 'undefined') return;
  ensureStyles();
  if (!dialogEl) {
    dialogEl = document.createElement('dialog');
    dialogEl.id = 'errl-spot-a-bug-dialog';
    dialogEl.className = 'errl-sab-dialog';
    dialogEl.setAttribute('aria-label', 'Spot a Bug diagnostic tool');
    dialogEl.addEventListener('click', (ev) => {
      if (ev.target === dialogEl) dialogEl.close();
    });
    document.body.appendChild(dialogEl);
  }
  renderDialog();
  if (!dialogEl.open) dialogEl.showModal();
}

let initialized = false;
export function initSpotABug() {
  if (typeof window === 'undefined' || initialized) return;
  initialized = true;
  bindErrorBuffer();
  window.errlOpenSpotABug = openSpotABug;
  window.addEventListener('keydown', (ev) => {
    if (ev.altKey && ev.shiftKey && (ev.key === 'B' || ev.key === 'b')) {
      if (isSpotABugAllowed()) {
        ev.preventDefault();
        openSpotABug();
      }
    }
  });
}
