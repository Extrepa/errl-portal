/**
 * Synchronous first-paint boot shell.
 * Must run as the first script inside <body> before any visible chrome paints.
 * Sets body classes for phone lock, nav mode, and scene phase.
 */
(function errlBootShell() {
  const SETTINGS_KEY = 'errl_portal_settings_v1';
  const DEV_KEY = 'errl_dev_unlock_v1';
  const ENTERED_KEY = 'errl_entered_v1';
  /** Keep in sync with scene/portalVersion.ts and portal-app.js */
  const PORTAL_LAYOUT_VERSION = 3;

  let params;
  try {
    params = new URLSearchParams(window.location.search);
  } catch (_) {
    params = new URLSearchParams();
  }

  const dev = params.get('dev') === '1';
  const skipIntro = params.get('skipIntro') === '1';
  const showIntro = params.get('intro') === '1' && !skipIntro;
  const zenParam = params.get('zen');
  let zenMode = zenParam === '1';
  if (zenParam !== '0' && !zenMode) {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.ui && parsed.ui.zenModeToggle === true) {
          zenMode = true;
        }
      }
    } catch (_) {}
  }

  const KEEP_UNLOCK_KEY = 'errl_keep_phone_unlocked_v1';
  let unlocked = dev;
  if (!unlocked) {
    try {
      const keepUnlocked = localStorage.getItem(KEEP_UNLOCK_KEY) === '1';
      unlocked = keepUnlocked && localStorage.getItem(DEV_KEY) === 'true';
    } catch (_) {}
  }

  // Classic DOM nav is the sole active nav mode; scrub any legacy metaball config safely.
  const navMode = 'dom';
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const bundle = JSON.parse(raw);
      const storedVer = bundle.version ?? 1;
      const hadMetaball =
        bundle.scene &&
        (bundle.scene.navRenderMode === 'metaball' ||
          bundle.scene.preset === 'metaball' ||
          'metaball' in bundle.scene);
      if (storedVer < PORTAL_LAYOUT_VERSION || hadMetaball) {
        if (bundle.scene && typeof bundle.scene === 'object') {
          bundle.scene.navRenderMode = 'dom';
          if (bundle.scene.preset === 'metaball') bundle.scene.preset = 'atmospheric';
          delete bundle.scene.metaball;
        }
        bundle.version = PORTAL_LAYOUT_VERSION;
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(bundle));
      }
    }
  } catch (_) {}

  const entered = !showIntro;

  const body = document.body;
  if (!body) return;

  if (unlocked) {
    body.classList.add('errl-phone-unlocked');
    body.classList.remove('errl-phone-hidden');
  } else {
    body.classList.add('errl-phone-hidden');
    body.classList.remove('errl-phone-unlocked');
  }

  body.classList.remove('errl-nav-mode-metaball', 'errl-scene-3d-nav');
  body.classList.add('errl-nav-mode-dom');

  body.classList.remove('errl-scene-arrival', 'errl-scene-entering', 'errl-scene-main');
  body.classList.add(entered ? 'errl-scene-main' : 'errl-scene-arrival');

  body.classList.toggle('errl-zen-mode', !!zenMode);

  // Apply comfort/accessibility preferences synchronously before first paint so photosensitive visitors never see an unguarded flash.
  try {
    const rawComfort = localStorage.getItem('errl_a11y_comfort_v1');
    const comfort = rawComfort ? JSON.parse(rawComfort) : null;
    const osReduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const shouldReduce =
      comfort && typeof comfort.reduce === 'boolean' ? comfort.reduce : osReduce;
    if (shouldReduce) {
      body.classList.add('reduced-motion');
    }
    if (comfort && comfort.contrast === true) {
      body.classList.add('high-contrast');
      document.documentElement.setAttribute('data-errl-contrast', 'true');
    }
    if (comfort && comfort.invert === true) {
      document.documentElement.setAttribute('data-ui-invert', 'true');
    }
  } catch (_) {}

  body.classList.add('errl-boot-ready');

  try {
    if (sessionStorage.getItem('errl_warp_handoff') === '1') {
      sessionStorage.removeItem('errl_warp_handoff');
      body.classList.add('errl-warp-landing-arrival');
      const boost = () => {
        try {
          window.errlBgParticlesBoost?.({ amount: 1.1, durationMs: 1400 });
        } catch (_) {}
      };
      if (typeof window.errlBgParticlesBoost === 'function') boost();
      else window.addEventListener('load', boost, { once: true });
    }
  } catch (_) {}

  window.__errlBootShell = {
    dev: dev,
    skipIntro: skipIntro,
    unlocked: unlocked,
    navMode: navMode,
    entered: entered,
    zenMode: zenMode,
  };
})();
