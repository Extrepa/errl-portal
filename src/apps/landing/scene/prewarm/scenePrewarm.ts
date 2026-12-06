import { isErrlLayoutReady } from '../nav/orbitLayout';
import { isMetaballNavActive } from '../navRenderMode';

export const SCENE_PREWARM_EVENT = 'errl:scene-prewarm-ready';
const PREWARM_TIMEOUT_MS = 8000;
const MIN_LINKS = 4;
const MIN_ORBIT_SPREAD_PX = 80;

let prewarmDone = false;

async function loadNavFont(): Promise<void> {
  try {
    if (document.fonts) {
      await document.fonts.load('1em "Meltdown MF"');
    }
  } catch (_) {}
}

function linksAreSnapped(): boolean {
  const links = Array.from(document.querySelectorAll<HTMLElement>('.errl-metaball-link'));
  if (links.length < MIN_LINKS) return false;

  const { cx, cy } = (() => {
    const errl = document.getElementById('errl');
    if (errl) {
      const r = errl.getBoundingClientRect();
      return { cx: r.left + r.width * 0.5, cy: r.top + r.height * 0.5 };
    }
    return { cx: window.innerWidth * 0.5, cy: window.innerHeight * 0.5 };
  })();

  let spread = 0;
  for (const el of links) {
    const r = el.getBoundingClientRect();
    const lx = r.left + r.width * 0.5;
    const ly = r.top + r.height * 0.5;
    if (Math.hypot(lx - cx, ly - cy) > MIN_ORBIT_SPREAD_PX) spread += 1;
  }
  return spread >= MIN_LINKS;
}

function checkPrewarmReady(): boolean {
  if (!isErrlLayoutReady()) return false;
  if (!document.body.classList.contains('errl-layout-ready')) return false;
  const readyLinks = document.querySelectorAll('.errl-metaball-link--ready');
  if (readyLinks.length < MIN_LINKS) return false;
  return linksAreSnapped();
}

function finishPrewarm(resolve: () => void, settled: { value: boolean }) {
  if (settled.value) return;
  settled.value = true;
  prewarmDone = true;
  document.body.classList.remove('errl-scene-booting', 'errl-scene-prewarm');
  document.body.classList.add('errl-scene-prewarm-ready');
  window.dispatchEvent(new CustomEvent(SCENE_PREWARM_EVENT));
  resolve();
}

export function isScenePrewarmReady(): boolean {
  return prewarmDone;
}

/** Wait until metaball nav is laid out and snapped to orbit (or timeout). */
export function waitForScenePrewarm(): Promise<void> {
  if (prewarmDone) return Promise.resolve();

  if (!isMetaballNavActive()) {
    prewarmDone = true;
    document.body.classList.remove('errl-scene-booting', 'errl-scene-prewarm');
    document.body.classList.add('errl-scene-prewarm-ready');
    window.dispatchEvent(new CustomEvent(SCENE_PREWARM_EVENT));
    return Promise.resolve();
  }

  try {
    if (
      document.body.classList.contains('reduced-motion') ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      prewarmDone = true;
      document.body.classList.remove('errl-scene-booting', 'errl-scene-prewarm');
      document.body.classList.add('errl-scene-prewarm-ready');
      window.dispatchEvent(new CustomEvent(SCENE_PREWARM_EVENT));
      return Promise.resolve();
    }
  } catch (_) {}

  return new Promise((resolve) => {
    const settled = { value: false };
    document.body.classList.add('errl-scene-prewarm');

    const timeout = window.setTimeout(() => {
      if (import.meta.env.DEV) {
        console.warn('[errl] scene prewarm timeout — continuing');
      }
      finishPrewarm(resolve, settled);
    }, PREWARM_TIMEOUT_MS);

    const onOrbitSnapped = () => {
      if (checkPrewarmReady()) {
        clearTimeout(timeout);
        window.removeEventListener('errl:nav-orbit-snapped', onOrbitSnapped);
        finishPrewarm(resolve, settled);
      }
    };

    window.addEventListener('errl:nav-orbit-snapped', onOrbitSnapped);

    const loop = async () => {
      if (settled.value) return;
      await loadNavFont();
      if (checkPrewarmReady()) {
        clearTimeout(timeout);
        window.removeEventListener('errl:nav-orbit-snapped', onOrbitSnapped);
        finishPrewarm(resolve, settled);
        return;
      }
      requestAnimationFrame(loop);
    };
    loop();
  });
}
