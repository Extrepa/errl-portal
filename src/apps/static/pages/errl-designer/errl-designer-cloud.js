// Errl Designer Cloud Errls bridge: session readiness, compact v3 state_json, and sync helpers
(function () {
  const CLOUD_LIMIT_DEFAULT = 30;
  const CORRUPTED_LEFT_ARM_RE = /^M\s*103\.60\s+1227\.30/i;

  function getSessionApi() {
    if (typeof window === 'undefined') return null;
    if (window.errlSession) return window.errlSession;
    try {
      if (window.parent && window.parent !== window && window.parent.errlSession) {
        return window.parent.errlSession;
      }
    } catch (_) {}
    return null;
  }

  function waitForSession(timeoutMs) {
    const maxWait = Number.isFinite(timeoutMs) ? timeoutMs : 3500;
    const immediate = getSessionApi();
    if (immediate) return Promise.resolve(immediate);

    return new Promise((resolve) => {
      let settled = false;
      const done = (api) => {
        if (settled) return;
        settled = true;
        window.removeEventListener('message', onMsg);
        clearInterval(poll);
        clearTimeout(timer);
        resolve(api || null);
      };
      const onMsg = (ev) => {
        if (ev && ev.data && ev.data.type === 'errl-designer:session-updated') {
          const api = getSessionApi();
          if (api) done(api);
        }
      };
      window.addEventListener('message', onMsg);
      const poll = setInterval(() => {
        const api = getSessionApi();
        if (api) done(api);
      }, 120);
      const timer = setTimeout(() => done(getSessionApi()), maxWait);
    });
  }

  async function resolveSignedInUser(opts) {
    const wait = !(opts && opts.noWait);
    const api = wait ? await waitForSession(opts && opts.timeoutMs) : getSessionApi();
    if (!api || typeof api.shouldConnectForum !== 'function' || !api.shouldConnectForum()) {
      return { api: api || null, user: null, connected: false };
    }
    try {
      const cached = typeof api.getCachedSessionSnapshot === 'function' ? api.getCachedSessionSnapshot() : null;
      if (cached && cached.user && !(opts && opts.forceRefresh)) {
        return { api, user: cached.user, connected: true };
      }
      if (typeof api.getSession === 'function') {
        const fresh = await api.getSession({ forceRefresh: Boolean(opts && opts.forceRefresh) });
        return { api, user: (fresh && fresh.user) || null, connected: Boolean(fresh && fresh.connected) };
      }
    } catch (_) {}
    return { api, user: null, connected: false };
  }

  function isCorruptedArmOutline(dStr) {
    return typeof dStr === 'string' && CORRUPTED_LEFT_ARM_RE.test(dStr.trim());
  }

  function buildCompactCloudState(snapshot, defaultBodyD) {
    if (!snapshot || typeof snapshot !== 'object') return null;
    const rawState = snapshot.state ? JSON.parse(JSON.stringify(snapshot.state)) : {};
    const outlineObj = snapshot.outline || {};
    const compactOutline = {
      stroke: outlineObj.stroke || rawState.plating || '#0a0a0c',
      strokeWidth: String(outlineObj.strokeWidth || rawState.outlineW || '8'),
    };
    // Only embed outline.d when it differs from the canonical body path & is not the corrupted arm path
    if (outlineObj.d && !isCorruptedArmOutline(outlineObj.d)) {
      const normOut = outlineObj.d.replace(/\s+/g, ' ').trim();
      const normBody = String(defaultBodyD || '').replace(/\s+/g, ' ').trim();
      if (!normBody || normOut !== normBody) {
        compactOutline.d = outlineObj.d;
      }
    }
    if (Array.isArray(rawState.extraParts)) {
      rawState.extraParts = rawState.extraParts.map((part) => {
        if (!part || typeof part !== 'object') return part;
        const copy = { ...part };
        // Keep `d` only if custom (we can reconstruct base-region copies from sourceRegion on load)
        if (copy.sourceRegion && ['body', 'face', 'eyeL', 'eyeR', 'mouth'].includes(copy.sourceRegion)) {
          delete copy.d;
        }
        return copy;
      });
    }
    return {
      version: 3,
      savedAt: snapshot.savedAt || Date.now(),
      state: rawState,
      outline: compactOutline,
      meta: snapshot.meta || {},
    };
  }

  async function hydrateCloudDesign(designRow) {
    if (!designRow) return null;
    let parsedState = null;
    if (designRow.state_json) {
      try {
        parsedState = typeof designRow.state_json === 'string'
          ? JSON.parse(designRow.state_json)
          : designRow.state_json;
      } catch (_) {}
    }

    // Legacy v1/v2 snapshots already contain the full SVG
    if (parsedState && (parsedState.version === 1 || parsedState.version === 2) && parsedState.svg) {
      return parsedState;
    }

    // Compact v3 state or SVG-only cloud row: fetch rendered SVG from R2 url when available
    let fetchedSvg = '';
    if (designRow.url) {
      try {
        const res = await fetch(designRow.url, { credentials: 'include', cache: 'no-store' });
        if (res.ok) {
          const txt = await res.text();
          if (txt && txt.includes('<svg')) fetchedSvg = txt;
        }
      } catch (_) {}
    }

    if (parsedState && parsedState.version === 3) {
      return {
        ...parsedState,
        svg: fetchedSvg || parsedState.svg || '',
        meta: { ...(parsedState.meta || {}), name: designRow.name || parsedState.meta?.name || 'Untitled Errl' },
      };
    }

    if (fetchedSvg) {
      return {
        version: 2,
        savedAt: Number(designRow.updated_at) || Date.now(),
        svg: fetchedSvg,
        state: (parsedState && parsedState.state) || {},
        outline: (parsedState && parsedState.outline) || {},
        meta: { name: designRow.name || 'Untitled Errl' },
      };
    }

    return null;
  }

  function getForumOrigin(api) {
    try {
      if (api && typeof api.getForumOrigin === 'function') return api.getForumOrigin();
    } catch (_) {}
    return 'https://forum.errl.wtf';
  }

  function subscribeSessionUpdates(callback) {
    if (typeof callback !== 'function') return () => {};
    const onMsg = (ev) => {
      if (ev && ev.data && ev.data.type === 'errl-designer:session-updated') {
        callback();
      }
    };
    const onLocal = () => callback();
    window.addEventListener('message', onMsg);
    window.addEventListener('errl:session-changed', onLocal);
    try {
      if (window.parent && window.parent !== window) {
        window.parent.addEventListener('errl:session-changed', onLocal);
      }
    } catch (_) {}
    return () => {
      window.removeEventListener('message', onMsg);
      window.removeEventListener('errl:session-changed', onLocal);
      try {
        if (window.parent && window.parent !== window) {
          window.parent.removeEventListener('errl:session-changed', onLocal);
        }
      } catch (_) {}
    };
  }

  window.ErrlDesignerCloud = {
    CLOUD_LIMIT_DEFAULT,
    getSessionApi,
    waitForSession,
    resolveSignedInUser,
    isCorruptedArmOutline,
    buildCompactCloudState,
    hydrateCloudDesign,
    getForumOrigin,
    subscribeSessionUpdates,
  };
})();
