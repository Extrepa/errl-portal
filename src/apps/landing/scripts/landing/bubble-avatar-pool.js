/**
 * Real Errl face avatar SVG sprite cache for Bubble Lab rising bubbles (`errl-avatar` fill).
 * Uses ONLY the face SVG (matching forum.errl.wtf avatars), never the full body with limbs.
 * Rasterizes SVGs once into 160x160 offscreen canvases so Canvas 2D renders them at 60fps:
 *   1. Canonical Errl Face SVG (errl-face-2.svg)
 *   2. User's live face avatar (customized local SVG extracted to face-only, or Forum avatar URL)
 *   3. Opt-in Community Avatars (lazy-loaded from Forum's CORS-enabled GET /api/public/pulse)
 */
import { extractFaceFromFullSvg, hasFullBodyRegion } from '../../../../shared/scripts/errl-design-sync.mjs';

const SPRITE_SIZE = 160;
const CANONICAL_FACE_URL = new URL('../../../../shared/assets/portal/L4_Central/errl-face-2.svg', import.meta.url).href;
const MAX_COMMUNITY_SPRITES = 16;

function ensureFaceOnlySvg(svgText) {
  if (!svgText || typeof svgText !== 'string' || !svgText.includes('<svg')) return null;
  try {
    if (hasFullBodyRegion(svgText)) {
      const extracted = extractFaceFromFullSvg(svgText, { source: 'bubble-lab' });
      if (extracted && extracted.svg) return extracted.svg;
    }
  } catch (_) {}
  return svgText;
}

function drawCenteredImage(img) {
  const w = img.naturalWidth || img.width || SPRITE_SIZE;
  const h = img.naturalHeight || img.height || SPRITE_SIZE;
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const pad = 8;
  const box = SPRITE_SIZE - pad * 2;
  const scale = Math.min(box / Math.max(1, w), box / Math.max(1, h));
  const dw = w * scale;
  const dh = h * scale;
  ctx.drawImage(img, (SPRITE_SIZE - dw) * 0.5, (SPRITE_SIZE - dh) * 0.5, dw, dh);
  return canvas;
}

function rasterizeSvgString(svgText) {
  if (!svgText || typeof svgText !== 'string' || !svgText.includes('<svg')) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let url = '';
    try {
      const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
      url = URL.createObjectURL(blob);
    } catch (_) {
      url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const sprite = drawCenteredImage(img);
        if (url.startsWith('blob:')) URL.revokeObjectURL(url);
        resolve(sprite);
      } catch (_) {
        if (url.startsWith('blob:')) URL.revokeObjectURL(url);
        resolve(null);
      }
    };
    img.onerror = () => {
      if (url.startsWith('blob:')) URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

async function rasterizeUrl(url) {
  if (!url || typeof url !== 'string') return null;
  if (url.startsWith('data:image/svg+xml')) {
    try {
      const comma = url.indexOf(',');
      if (comma > -1) {
        const raw = url.slice(comma + 1);
        const decoded = url.includes(';base64,') ? atob(raw) : decodeURIComponent(raw);
        return await rasterizeSvgString(decoded);
      }
    } catch (_) {}
  }
  // Prefer text fetch for SVG URLs to avoid Safari canvas tainting quirks
  if (/\.svg(\?|$)/i.test(url) || url.includes('/avatar')) {
    try {
      const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
      if (res.ok) {
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('svg')) {
          const text = await res.text();
          return await rasterizeSvgString(text);
        }
      }
    } catch (_) {}
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try { resolve(drawCenteredImage(img)); } catch (_) { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function collectPulseAvatarUrls(pulse) {
  const urls = [];
  const seen = new Set();
  const push = (raw) => {
    if (!raw || typeof raw !== 'string') return;
    if (seen.has(raw)) return;
    seen.add(raw);
    urls.push(raw);
  };
  if (!pulse || typeof pulse !== 'object') return urls;
  const act = pulse.activity || {};
  (act.activeUsers || []).forEach((u) => push(u && u.authorAvatarUrl));
  if (act.newestMember) push(act.newestMember.authorAvatarUrl);
  (act.recentReplies || []).forEach((r) => push(r && r.authorAvatarUrl));
  (pulse.latest || []).forEach((item) => push(item && item.authorAvatarUrl));
  return urls.slice(0, MAX_COMMUNITY_SPRITES);
}

export function createBubbleAvatarPool() {
  let canonicalSprite = null;
  let canonicalPromise = null;
  let userSprite = null;
  let lastUserSrc = '';
  let userLoading = false;
  let communitySprites = [];
  let communityAttempted = false;
  let communityLoading = false;
  let communityStatus = 'off'; // 'off' | 'loading' | 'ready' | 'offline'
  const listeners = new Set();

  function notify() {
    listeners.forEach((fn) => {
      try { fn({ communityCount: communitySprites.length, communityStatus }); } catch (_) {}
    });
  }

  async function loadCanonical() {
    if (canonicalSprite) return canonicalSprite;
    if (canonicalPromise) return canonicalPromise;
    canonicalPromise = (async () => {
      let svgText = null;
      try {
        const res = await fetch(CANONICAL_FACE_URL);
        if (res.ok) svgText = await res.text();
      } catch (_) {}
      if (svgText) canonicalSprite = await rasterizeSvgString(ensureFaceOnlySvg(svgText));
      return canonicalSprite;
    })();
    return canonicalPromise;
  }

  async function refreshUserSprite({ force = false } = {}) {
    if (userLoading && !force) return;
    const errlImg = document.getElementById('errlCenter');
    const domSrc = errlImg ? String(errlImg.getAttribute('src') || '') : '';
    const sessionUser = window.errlSession?.getCachedSessionSnapshot?.()?.user || null;
    const customLocalSvg = (() => {
      try { return window.localStorage.getItem('errlCustomizedSvg') || ''; } catch (_) { return ''; }
    })();
    const key = customLocalSvg
      ? `local:${customLocalSvg.length}:${customLocalSvg.slice(-24)}`
      : `${sessionUser?.avatarUrl || ''}|${domSrc.startsWith('data:') ? domSrc.slice(-24) : ''}`;
    if (!force && key === lastUserSrc && userSprite) return;
    lastUserSrc = key;
    userLoading = true;
    try {
      if (customLocalSvg && customLocalSvg.includes('<svg')) {
        userSprite = await rasterizeSvgString(ensureFaceOnlySvg(customLocalSvg));
      } else if (sessionUser?.avatarUrl) {
        userSprite = await rasterizeUrl(sessionUser.avatarUrl);
      } else if (domSrc.startsWith('data:image/svg+xml')) {
        const comma = domSrc.indexOf(',');
        if (comma > -1) {
          const raw = domSrc.slice(comma + 1);
          const decoded = domSrc.includes(';base64,') ? atob(raw) : decodeURIComponent(raw);
          userSprite = await rasterizeSvgString(ensureFaceOnlySvg(decoded));
        } else {
          userSprite = await loadCanonical();
        }
      } else {
        userSprite = await loadCanonical();
      }
    } catch (_) {
      userSprite = canonicalSprite;
    } finally {
      userLoading = false;
    }
  }

  async function loadCommunityAvatars() {
    if (communityAttempted || communityLoading) return;
    const session = window.errlSession;
    if (!session || typeof session.shouldConnectForum !== 'function' || !session.shouldConnectForum()) {
      communityStatus = 'offline';
      notify();
      return;
    }
    communityAttempted = true;
    communityLoading = true;
    communityStatus = 'loading';
    notify();
    try {
      const pulse = await session.fetchForumPulse();
      const urls = collectPulseAvatarUrls(pulse);
      const settled = await Promise.all(urls.map((u) => rasterizeUrl(u)));
      communitySprites = settled.filter(Boolean);
      communityStatus = 'ready';
    } catch (_) {
      communityStatus = 'offline';
    } finally {
      communityLoading = false;
      notify();
    }
  }

  // Watch #errlCenter src changes so Pin Designer "Inject" & "Face -> Errl" update live
  try {
    const errlImg = document.getElementById('errlCenter');
    if (errlImg && typeof MutationObserver === 'function') {
      const obs = new MutationObserver(() => { refreshUserSprite({ force: true }); });
      obs.observe(errlImg, { attributes: true, attributeFilter: ['src'] });
    }
  } catch (_) {}

  window.addEventListener('errl:session-changed', () => {
    refreshUserSprite({ force: true });
  });

  function ensureLoaded({ avatarSource = 'user', includeCommunityAvatars = false } = {}) {
    loadCanonical();
    if (avatarSource === 'user') refreshUserSprite();
    if (includeCommunityAvatars) {
      loadCommunityAvatars();
    } else if (communityStatus !== 'off' && !communityLoading && communitySprites.length === 0) {
      communityStatus = 'off';
      notify();
    }
  }

  function getSpriteForBubble(slotIndex, { avatarSource = 'user', includeCommunityAvatars = false } = {}) {
    const primary = avatarSource === 'canonical'
      ? canonicalSprite
      : (userSprite || canonicalSprite);

    if (includeCommunityAvatars && communitySprites.length > 0) {
      const pool = primary ? [primary, ...communitySprites] : communitySprites;
      return pool[Math.abs(slotIndex | 0) % pool.length] || null;
    }
    return primary || null;
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  }

  return {
    ensureLoaded,
    getSpriteForBubble,
    getCommunityCount: () => communitySprites.length,
    getCommunityStatus: () => communityStatus,
    subscribe,
  };
}
