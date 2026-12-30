/**
 * Canonical two-way sync between Full Errl designs (Homepage / Pin Designer / SVG Colorer)
 * and Face-Only Forum Avatars (forum.errl.wtf AvatarCustomizer).
 *
 * All Errl surfaces share the exact same canonical path coordinate space for
 * face, eyeL, eyeR, and mouth (`viewBox="70 191 983 983"`).
 */

export const FACE_REGION_IDS = ['face', 'eyeL', 'eyeR', 'mouth'];
export const FULL_REGION_IDS = ['body', 'face', 'eyeL', 'eyeR', 'mouth'];
export const CUSTOM_SVG_KEY = 'errlCustomizedSvg';
export const FACE_VIEWBOX = '70 191 983 983';
export const FACE_CENTER = { cx: 561.5, cy: 682.5 };

const CANONICAL_FULL_SVG_URLS = [
  '/shared/assets/portal/L4_Central/errl-body-with-limbs.svg',
  './shared/assets/portal/L4_Central/errl-body-with-limbs.svg',
];

const DEFAULT_FACE_DEFAULTS = {
  face: { color: '#ffffff', stroke: '#e5eef7', strokeWidth: 25, type: 'face' },
  eyeL: { color: '#0a0a0a', stroke: '#e5eef7', strokeWidth: 4, type: 'eye' },
  eyeR: { color: '#0a0a0a', stroke: '#e5eef7', strokeWidth: 4, type: 'eye' },
  mouth: { color: '#0a0a0a', stroke: '#e5eef7', strokeWidth: 4, type: 'mouth' },
};

const ACCESSORY_MARKUP = {
  halo: '<g id="errl-accessory-halo" pointer-events="none"><ellipse cx="561" cy="175" rx="220" ry="38" fill="none" stroke="#34e1ff" stroke-width="18" opacity="0.92"/><ellipse cx="561" cy="175" rx="220" ry="38" fill="none" stroke="#ffe66d" stroke-width="8" opacity="0.95"/></g>',
  crown: '<g id="errl-accessory-crown" pointer-events="none"><path d="M360 230 L405 110 L490 185 L561 88 L632 185 L717 110 L762 230 Z" fill="#ffd43b" stroke="#fff7cc" stroke-width="12" stroke-linejoin="round"/><circle cx="405" cy="108" r="14" fill="#34e1ff"/><circle cx="561" cy="86" r="16" fill="#ff34f5"/><circle cx="717" cy="108" r="14" fill="#34e1ff"/></g>',
  shades: '<g id="errl-accessory-shades" pointer-events="none"><rect x="192" y="425" width="295" height="175" rx="44" fill="#070d1c" fill-opacity="0.9" stroke="#34e1ff" stroke-width="14"/><rect x="635" y="425" width="295" height="175" rx="44" fill="#070d1c" fill-opacity="0.9" stroke="#ff34f5" stroke-width="14"/><path d="M487 495 Q561 460 635 495" fill="none" stroke="#e5eef7" stroke-width="16" stroke-linecap="round"/><line x1="230" y1="470" x2="310" y2="470" stroke="#ffffff" stroke-width="10" stroke-linecap="round" opacity="0.55"/><line x1="673" y1="470" x2="753" y2="470" stroke="#ffffff" stroke-width="10" stroke-linecap="round" opacity="0.55"/></g>',
  headphones: '<g id="errl-accessory-headphones" pointer-events="none"><path d="M125 600 C125 145 998 145 998 600" fill="none" stroke="#34e1ff" stroke-width="28" stroke-linecap="round"/><rect x="64" y="540" width="96" height="250" rx="42" fill="#0c1730" stroke="#ff34f5" stroke-width="14"/><rect x="962" y="540" width="96" height="250" rx="42" fill="#0c1730" stroke="#ff34f5" stroke-width="14"/></g>',
  sparkles: '<g id="errl-accessory-sparkles" pointer-events="none"><path d="M175 260 L195 315 L250 335 L195 355 L175 410 L155 355 L100 335 L155 315 Z" fill="#34e1ff"/><path d="M945 270 L962 315 L1008 332 L962 349 L945 395 L928 349 L882 332 L928 315 Z" fill="#ff34f5"/><path d="M890 940 L904 978 L942 992 L904 1006 L890 1044 L876 1006 L838 992 L876 978 Z" fill="#ffe66d"/><circle cx="215" cy="965" r="16" fill="#00ff95"/></g>',
};

let cachedCanonicalSvg = null;

export function parseSvgMarkup(svgText) {
  if (!svgText || typeof svgText !== 'string' || !svgText.includes('<svg')) return null;
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgText, 'image/svg+xml');
  const svg = doc && doc.documentElement;
  if (!svg || svg.nodeName.toLowerCase() !== 'svg') return null;
  return { doc, svg };
}

export function serializeSvg(svgEl) {
  return new XMLSerializer().serializeToString(svgEl);
}

export function hasFullBodyRegion(svgText) {
  const parsed = parseSvgMarkup(svgText);
  if (!parsed) return false;
  const { svg } = parsed;
  const body = findRegionContainer(svg, 'body');
  if (!body) return false;
  const p = body.tagName.toLowerCase() === 'path' ? body : body.querySelector('path');
  return !!(p && p.getAttribute('d'));
}

export async function fetchCanonicalFullErrlSvg() {
  if (cachedCanonicalSvg) return cachedCanonicalSvg;
  for (const url of CANONICAL_FULL_SVG_URLS) {
    try {
      const res = await fetch(url, { cache: 'default' });
      if (res && res.ok) {
        const txt = await res.text();
        if (txt && txt.includes('<svg') && txt.length > 200) {
          cachedCanonicalSvg = txt;
          return txt;
        }
      }
    } catch (_) {}
  }
  return null;
}

export async function getFullHomeErrlSvg() {
  try {
    const saved = window.localStorage.getItem(CUSTOM_SVG_KEY);
    if (saved && hasFullBodyRegion(saved)) return saved;
  } catch (_) {}
  return fetchCanonicalFullErrlSvg();
}

export function findRegionContainer(svg, key) {
  if (!svg || !key) return null;
  const selectors = [
    `#region-${key}`,
    `#g-${key}`,
    `[data-region="${key}"]`,
    `#${key}`,
  ];
  for (const sel of selectors) {
    const el = svg.querySelector(sel);
    if (el) return el;
  }
  return null;
}

function getPrimaryPath(node) {
  if (!node) return null;
  if (node.tagName && node.tagName.toLowerCase() === 'path') return node;
  return node.querySelector('path');
}

function detectFinishFromElement(container, pathEl) {
  const filterAttr =
    (pathEl && pathEl.getAttribute('filter')) ||
    (container && container.getAttribute('filter')) ||
    '';
  const fillAttr =
    (pathEl && pathEl.getAttribute('fill')) ||
    (container && container.getAttribute('fill')) ||
    '';
  if (/url\(#img-fill-/i.test(fillAttr)) return 'image';
  if (/glitter/i.test(filterAttr) || /glitter/i.test(fillAttr)) return 'glitter';
  if (/gitd|glow/i.test(filterAttr)) return 'glow';
  if (/static/i.test(filterAttr)) return 'static';
  if (/url\(#(rainbow|fire|ocean|toxic|chrome)-/i.test(fillAttr)) return 'gradient';
  return 'solid';
}

function detectStrokeFinishFromElement(container, pathEl) {
  const filterAttr = (pathEl && pathEl.getAttribute('filter')) || '';
  const strokeAttr = (pathEl && pathEl.getAttribute('stroke')) || '';
  if (/glitter/i.test(filterAttr)) return 'glitter';
  if (/gitd|glow/i.test(filterAttr)) return 'glow';
  if (/static/i.test(filterAttr)) return 'static';
  if (/url\(#(rainbow|fire|ocean|toxic|chrome)-/i.test(strokeAttr)) return 'gradient';
  return 'solid';
}

function extractImageHrefFromSvg(svg, regionId) {
  if (!svg || !regionId) return null;
  const img = svg.querySelector(`#img-fill-${regionId} image`);
  if (!img) return null;
  return img.getAttribute('href') || img.getAttribute('xlink:href') || null;
}

function extractGlowIntensityFromSvg(svg, regionId) {
  if (!svg || !regionId) return null;
  const blur = svg.querySelector(`#glow-fx-${regionId} feGaussianBlur`);
  const val = blur && parseFloat(blur.getAttribute('stdDeviation'));
  return Number.isFinite(val) ? Math.max(4, Math.min(48, Math.round(val))) : null;
}

function extractStaticRoughnessFromSvg(svg, regionId) {
  if (!svg || !regionId) return null;
  const turb = svg.querySelector(`#static-fx-${regionId} feTurbulence`);
  const bf = turb && parseFloat(turb.getAttribute('baseFrequency'));
  if (!Number.isFinite(bf)) return null;
  return Math.max(10, Math.min(80, Math.round(((bf - 0.03) / 0.25) * 100)));
}

function extractChromeReflectFromSvg(svg, regionId) {
  if (!svg || !regionId) return null;
  const flood = svg.querySelector(`#chrome-reflect-${regionId} feFlood`);
  const op = flood && parseFloat(flood.getAttribute('flood-opacity'));
  if (!Number.isFinite(op)) return null;
  return Math.max(10, Math.min(100, Math.round(((op - 0.1) / 0.45) * 100)));
}

function extractGradientMeta(fillAttr) {
  const m = String(fillAttr || '').match(/url\(#(rainbow|fire|ocean|toxic|chrome)-([a-z0-9]+)\)/i);
  if (!m) return null;
  return {
    gradientId: m[1].toLowerCase(),
    gradientDirection: m[2].toLowerCase(),
    gradientUrl: `url(#${m[1].toLowerCase()}-${m[2].toLowerCase()})`,
  };
}

function normalizeHexOrColor(raw, fallback) {
  if (!raw || raw === 'none' || raw === 'transparent') return fallback;
  if (raw.startsWith('url(')) return fallback;
  return raw;
}

function parseAvatarTransform(transformStr) {
  const def = { x: 0, y: 0, scale: 1, rotation: 0, flipX: 1, flipY: 1 };
  if (!transformStr || typeof transformStr !== 'string') return def;
  const txMatch = transformStr.match(/translate\(\s*([-\d.]+)[,\s]+([-\d.]+)\s*\)/);
  if (txMatch) {
    def.x = Number(txMatch[1]) || 0;
    def.y = Number(txMatch[2]) || 0;
  }
  const scMatch = transformStr.match(/scale\(\s*([-\d.]+)(?:[,\s]+([-\d.]+))?\s*\)/);
  if (scMatch) {
    const sx = Number(scMatch[1]);
    const sy = scMatch[2] !== undefined ? Number(scMatch[2]) : sx;
    if (Number.isFinite(sx) && sx !== 0) {
      def.flipX = sx < 0 ? -1 : 1;
      def.scale = Math.abs(sx);
    }
    if (Number.isFinite(sy) && sy !== 0) {
      def.flipY = sy < 0 ? -1 : 1;
      if (!Number.isFinite(def.scale) || def.scale <= 0) def.scale = Math.abs(sy);
    }
  }
  const rotMatch = transformStr.match(/rotate\(\s*([-\d.]+)/);
  if (rotMatch) {
    def.rotation = Number(rotMatch[1]) || 0;
  }
  return def;
}

function inferLayerTypeFromPath(d) {
  const trimmed = String(d || '').trim();
  if (/^M\s*467\s+932/i.test(trimmed)) return 'mouth';
  if (/^M\s*541\s+197/i.test(trimmed)) return 'face';
  return 'eye';
}

/**
 * Inspect a Full Errl SVG (or Face SVG) and extract structured face region styles.
 */
export function extractFaceStylesFromSvg(svgText) {
  const parsed = parseSvgMarkup(svgText);
  if (!parsed) return null;
  const { svg } = parsed;

  // Prefer embedded metadata if present
  const metaNode = svg.querySelector('metadata#errl-design-state');
  if (metaNode && metaNode.textContent) {
    try {
      const parsedMeta = JSON.parse(metaNode.textContent);
      if (parsedMeta && Array.isArray(parsedMeta.layers) && parsedMeta.layers.length >= 4) {
        return {
          layers: parsedMeta.layers,
          accessory: parsedMeta.accessory || 'none',
          defsSvg: svg.querySelector('defs') ? serializeSvg(svg.querySelector('defs')) : '',
        };
      }
    } catch (_) {}
  }

  const layers = [];
  for (const key of FACE_REGION_IDS) {
    const def = DEFAULT_FACE_DEFAULTS[key];
    const container = findRegionContainer(svg, key);
    const pathEl = getPrimaryPath(container);
    if (!pathEl) continue;

    const strokePath =
      (container && container.querySelector && container.querySelector('path[data-stroke-overlay="1"]')) || pathEl;
    const d = pathEl.getAttribute('d') || '';
    const fillAttr = pathEl.getAttribute('fill') || container?.getAttribute('fill') || def.color;
    const strokeAttr = strokePath.getAttribute('stroke') || pathEl.getAttribute('stroke') || container?.getAttribute('stroke') || def.stroke;
    const strokeWidthRaw =
      strokePath.getAttribute('stroke-width') || pathEl.getAttribute('stroke-width') || container?.getAttribute('stroke-width');
    const strokeWidth = Number.isFinite(parseFloat(strokeWidthRaw))
      ? Math.max(1, Math.min(60, Math.round(parseFloat(strokeWidthRaw))))
      : def.strokeWidth;
    const finish = detectFinishFromElement(container, pathEl);
    const grad = extractGradientMeta(fillAttr);
    const strokeFinish = detectStrokeFinishFromElement(container, strokePath);
    const strokeGrad = extractGradientMeta(strokeAttr);
    const imageUrl = finish === 'image' ? extractImageHrefFromSvg(svg, key) : null;
    const glowIntensity = extractGlowIntensityFromSvg(svg, key);
    const staticRoughness = extractStaticRoughnessFromSvg(svg, key);
    const chromeReflectiveness = extractChromeReflectFromSvg(svg, key);

    layers.push({
      id: key,
      type: def.type,
      d,
      color: normalizeHexOrColor(fillAttr, def.color),
      finish,
      stroke: normalizeHexOrColor(strokeAttr, def.stroke),
      strokeWidth,
      strokeFinish,
      glowIntensity: glowIntensity ?? 14,
      staticRoughness: staticRoughness ?? (key === 'face' ? 45 : key === 'mouth' ? 25 : 35),
      chromeReflectiveness: chromeReflectiveness ?? (key === 'face' ? 60 : key === 'mouth' ? 35 : 45),
      x: 0,
      y: 0,
      scale: 1,
      rotation: 0,
      ...(imageUrl ? { imageUrl } : {}),
      ...(grad || {}),
      ...(strokeGrad ? {
        strokeGradientId: strokeGrad.gradientId,
        strokeGradientDirection: strokeGrad.gradientDirection,
        strokeGradientUrl: strokeGrad.gradientUrl,
      } : {}),
    });
  }

  // Fallback for AvatarCustomizer SVGs (which use `<g>` wrappers containing fill + stroke `<path>` pairs without IDs)
  if (layers.length < 4) {
    const gNodes = Array.from(svg.children).filter(
      (n) => n.tagName && n.tagName.toLowerCase() === 'g' && !String(n.id || '').startsWith('errl-accessory'),
    );
    const fallbackLayers = [];
    for (let i = 0; i < gNodes.length; i++) {
      const g = gNodes[i];
      const paths = g.querySelectorAll('path');
      const fillPath = paths[0];
      const strokePath = paths[1] || paths[0];
      if (!fillPath) continue;
      const d = fillPath.getAttribute('d') || '';
      const isBase = i < 4;
      const key = isBase ? FACE_REGION_IDS[i] : null;
      const inferredType = isBase ? DEFAULT_FACE_DEFAULTS[key].type : inferLayerTypeFromPath(d);
      const id = isBase ? key : `${inferredType}-extra-${i - 3}`;
      const def = DEFAULT_FACE_DEFAULTS[key] || DEFAULT_FACE_DEFAULTS.eyeL;
      const fillAttr = fillPath.getAttribute('fill') || def.color;
      const strokeAttr = (strokePath && strokePath.getAttribute('stroke')) || def.stroke;
      const strokeWidthRaw = strokePath && strokePath.getAttribute('stroke-width');
      const finish = detectFinishFromElement(g, fillPath);
      const grad = extractGradientMeta(fillAttr);
      const strokeFinish = detectStrokeFinishFromElement(g, strokePath);
      const strokeGrad = extractGradientMeta((strokePath && strokePath.getAttribute('stroke')) || '');
      const imageUrl = finish === 'image' ? extractImageHrefFromSvg(svg, id) : null;
      const glowIntensity = extractGlowIntensityFromSvg(svg, id);
      const staticRoughness = extractStaticRoughnessFromSvg(svg, id);
      const chromeReflectiveness = extractChromeReflectFromSvg(svg, id);
      const parsedT = parseAvatarTransform(g.getAttribute('transform') || '');
      fallbackLayers.push({
        id,
        type: inferredType,
        d,
        color: normalizeHexOrColor(fillAttr, def.color),
        finish,
        stroke: normalizeHexOrColor(strokeAttr, def.stroke),
        strokeWidth: Number.isFinite(parseFloat(strokeWidthRaw))
          ? Math.max(1, Math.min(25, Math.round(parseFloat(strokeWidthRaw))))
          : def.strokeWidth,
        strokeFinish,
        glowIntensity: glowIntensity ?? 14,
        staticRoughness: staticRoughness ?? (id === 'face' ? 45 : inferredType === 'mouth' ? 25 : 35),
        chromeReflectiveness: chromeReflectiveness ?? (id === 'face' ? 60 : inferredType === 'mouth' ? 35 : 45),
        x: parsedT.x,
        y: parsedT.y,
        scale: parsedT.scale,
        rotation: parsedT.rotation,
        flipX: parsedT.flipX,
        flipY: parsedT.flipY,
        ...(imageUrl ? { imageUrl } : {}),
        ...(grad || {}),
        ...(strokeGrad ? {
          strokeGradientId: strokeGrad.gradientId,
          strokeGradientDirection: strokeGrad.gradientDirection,
          strokeGradientUrl: strokeGrad.gradientUrl,
        } : {}),
      });
    }
    if (fallbackLayers.length >= 4) {
      return {
        layers: fallbackLayers,
        accessory: detectAccessoryInSvg(svg),
        defsSvg: svg.querySelector('defs') ? serializeSvg(svg.querySelector('defs')) : '',
      };
    }
  }

  return layers.length
    ? {
        layers,
        accessory: detectAccessoryInSvg(svg),
        defsSvg: svg.querySelector('defs') ? serializeSvg(svg.querySelector('defs')) : '',
      }
    : null;
}

function detectAccessoryInSvg(svg) {
  if (!svg) return 'none';
  for (const id of Object.keys(ACCESSORY_MARKUP)) {
    if (svg.querySelector(`#errl-accessory-${id}`)) return id;
  }
  return 'none';
}

/**
 * Full Errl SVG -> Clean square Face-Only SVG + Forum AvatarCustomizer state.
 */
export function extractFaceFromFullSvg(fullSvgString, opts = {}) {
  const parsed = parseSvgMarkup(fullSvgString);
  if (!parsed) return null;

  const extracted = extractFaceStylesFromSvg(fullSvgString);
  if (!extracted || !extracted.layers || !extracted.layers.length) return null;

  const clone = parsed.svg.cloneNode(true);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('viewBox', FACE_VIEWBOX);
  clone.setAttribute('width', '1024');
  clone.setAttribute('height', '1024');
  clone.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  clone.removeAttribute('style');

  // Strip body, limbs, full-pin outline, and any body glitter <use> references
  [
    '#region-body',
    '#g-body',
    '[data-region="body"]',
    '#g-limbs',
    '#leftArm',
    '#leftLeg',
    '#rightLeg',
    '#rightArm',
    '#outline-plating',
    '#outline',
    '#glitter-region-body',
    '#glitter-g-body',
  ].forEach((sel) => {
    clone.querySelectorAll(sel).forEach((el) => el.remove());
  });

  // Also strip any glitter <use> targeting body
  clone.querySelectorAll('#glitter-layer use').forEach((u) => {
    const href = u.getAttribute('href') || u.getAttribute('xlink:href') || '';
    if (/body/i.test(href)) u.remove();
  });

  // Strip vector-effect="non-scaling-stroke" and convert to proportional user-space stroke-width
  // so small avatar previews (28px, 46px, corner orb) don't blow up and smash the face.
  const NON_SCALING_TO_USER_SCALE = 3.5;
  clone.querySelectorAll('[vector-effect="non-scaling-stroke"]').forEach((el) => {
    const rawW = parseFloat(el.getAttribute('stroke-width'));
    if (Number.isFinite(rawW) && rawW > 0) {
      el.setAttribute('stroke-width', String(Math.round(rawW * NON_SCALING_TO_USER_SCALE * 10) / 10));
    }
    el.removeAttribute('vector-effect');
  });

  // Ensure face has a visible fill (Pin Designer defaults face finish to 'none' / white)
  const faceContainer = findRegionContainer(clone, 'face');
  const facePath = getPrimaryPath(faceContainer);
  if (facePath && (!facePath.getAttribute('fill') || facePath.getAttribute('fill') === 'none')) {
    facePath.setAttribute('fill', '#ffffff');
  }

  const avatarState = {
    layers: extracted.layers.map((l) => ({
      ...l,
      color: l.id === 'face' && (!l.color || l.color === 'none') ? '#ffffff' : l.color,
    })),
    accessory: extracted.accessory || 'none',
    source: opts.source || 'errl-portal',
  };

  // Embed structured metadata so round-tripping works even without avatarState API
  const existingMeta = clone.querySelector('metadata#errl-design-state');
  if (existingMeta) existingMeta.remove();
  const meta = parsed.doc.createElementNS('http://www.w3.org/2000/svg', 'metadata');
  meta.setAttribute('id', 'errl-design-state');
  meta.textContent = JSON.stringify({
    version: 1,
    layers: avatarState.layers,
    accessory: avatarState.accessory,
  });
  clone.insertBefore(meta, clone.firstChild);

  return {
    svg: serializeSvg(clone),
    avatarState,
    faceStyles: avatarState.layers,
  };
}

/**
 * Forum Face Avatar (avatarState and/or avatarSvg) -> Merge ONLY face layers & accessory
 * onto a Full Errl SVG, preserving body, limbs, and outline-plating intact.
 */
export function mergeFaceIntoFullSvg(fullSvgString, { avatarSvg = null, avatarState = null } = {}) {
  const fullParsed = parseSvgMarkup(fullSvgString);
  if (!fullParsed) return null;

  let layers = null;
  let accessory = 'none';
  let avatarDefsEl = null;

  if (avatarState && Array.isArray(avatarState.layers) && avatarState.layers.length) {
    layers = avatarState.layers;
    accessory = avatarState.accessory || 'none';
  }
  if (avatarSvg) {
    const avParsed = parseSvgMarkup(avatarSvg);
    if (avParsed) {
      avatarDefsEl = avParsed.svg.querySelector('defs');
      if (!layers) {
        const extracted = extractFaceStylesFromSvg(avatarSvg);
        if (extracted) {
          layers = extracted.layers;
          if (!accessory || accessory === 'none') accessory = extracted.accessory || 'none';
        }
      }
      if (accessory === 'none') {
        accessory = detectAccessoryInSvg(avParsed.svg);
      }
    }
  }

  if (!layers || !layers.length) return null;

  const { doc, svg } = fullParsed;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  // Ensure <defs> exists and copy any referenced gradients/filters/patterns from avatarSvg
  let defs = svg.querySelector('defs');
  if (!defs) {
    defs = doc.createElementNS(SVG_NS, 'defs');
    svg.insertBefore(defs, svg.firstChild);
  }
  if (avatarDefsEl) {
    Array.from(avatarDefsEl.children).forEach((child) => {
      const id = child.getAttribute('id');
      if (!id) return;
      if (!svg.querySelector(`#${CSS.escape ? CSS.escape(id) : id}`)) {
        defs.appendChild(doc.importNode(child, true));
      }
    });
  }

  // Ensure glow / glitter filters exist in <defs> if needed
  if (!svg.querySelector('#gitd')) {
    const f = doc.createElementNS(SVG_NS, 'filter');
    f.setAttribute('id', 'gitd');
    f.innerHTML = '<feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>';
    defs.appendChild(f);
  }
  if (!svg.querySelector('#glitterSparkle')) {
    const f = doc.createElementNS(SVG_NS, 'filter');
    f.setAttribute('id', 'glitterSparkle');
    f.innerHTML = '<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="noise"/><feColorMatrix in="noise" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 5.5 -2.8" result="spark"/><feComposite in="spark" in2="SourceAlpha" operator="in" result="clipped"/><feBlend in="SourceGraphic" in2="clipped" mode="screen"/>';
    defs.appendChild(f);
  }

  const faceStyles = {};
  const extraLayers = [];

  const normalizeLayerStyle = (layer, fallbackDef) => {
    const def = fallbackDef || DEFAULT_FACE_DEFAULTS.eyeL;
    let fillVal = layer.color || def.color;
    if (layer.finish === 'image' && layer.imageUrl && svg.querySelector(`#img-fill-${layer.id}`)) {
      fillVal = `url(#img-fill-${layer.id})`;
    } else if (layer.finish === 'gradient') {
      const gradUrl =
        layer.gradientUrl ||
        (layer.gradientId ? `url(#${layer.gradientId}-${layer.gradientDirection || 'lr'})` : null);
      if (gradUrl && svg.querySelector(gradUrl.replace(/^url\(/, '').replace(/\)$/, ''))) {
        fillVal = gradUrl;
      }
    }

    let strokeVal = layer.stroke || def.stroke;
    if (layer.strokeFinish === 'gradient') {
      const sGrad =
        layer.strokeGradientUrl ||
        (layer.strokeGradientId
          ? `url(#${layer.strokeGradientId}-${layer.strokeGradientDirection || 'lr'})`
          : null);
      if (sGrad && svg.querySelector(sGrad.replace(/^url\(/, '').replace(/\)$/, ''))) {
        strokeVal = sGrad;
      }
    }

    const strokeW = Number.isFinite(Number(layer.strokeWidth))
      ? Math.max(1, Math.min(60, Number(layer.strokeWidth)))
      : def.strokeWidth;
    const tx = Number(layer.x) || 0;
    const ty = Number(layer.y) || 0;
    const sc = Number.isFinite(Number(layer.scale)) ? Number(layer.scale) : 1;
    const rot = Number(layer.rotation) || 0;
    const fx = Number(layer.flipX) === -1 ? -1 : 1;
    const fy = Number(layer.flipY) === -1 ? -1 : 1;
    const hasTransform = tx !== 0 || ty !== 0 || sc !== 1 || rot !== 0 || fx !== 1 || fy !== 1;
    const rawStrokeHex = normalizeHexOrColor(strokeVal, def.stroke);

    return {
      fillVal,
      strokeVal,
      strokeW,
      hasTransform,
      tx,
      ty,
      sc,
      rot,
      fx,
      fy,
      style: {
        id: layer.id,
        type: layer.type || def.type || inferLayerTypeFromPath(layer.d),
        d: layer.d || '',
        color: normalizeHexOrColor(layer.color, def.color),
        finish: layer.finish || 'solid',
        gradientId: layer.gradientId || extractGradientMeta(layer.gradientUrl)?.gradientId || null,
        gradientDirection: layer.gradientDirection || extractGradientMeta(layer.gradientUrl)?.gradientDirection || 'lr',
        glowIntensity: Number.isFinite(Number(layer.glowIntensity)) ? Number(layer.glowIntensity) : 14,
        staticRoughness: Number.isFinite(Number(layer.staticRoughness)) ? Number(layer.staticRoughness) : 45,
        chromeReflectiveness: Number.isFinite(Number(layer.chromeReflectiveness)) ? Number(layer.chromeReflectiveness) : 55,
        imageUrl: layer.finish === 'image' && layer.imageUrl ? layer.imageUrl : null,
        stroke: rawStrokeHex,
        strokeWidth: strokeW,
        strokeFinish: layer.strokeFinish || 'solid',
        strokeGradientId: layer.strokeGradientId || extractGradientMeta(layer.strokeGradientUrl)?.gradientId || null,
        strokeGradientDirection: layer.strokeGradientDirection || extractGradientMeta(layer.strokeGradientUrl)?.gradientDirection || 'lr',
        x: tx,
        y: ty,
        scale: sc,
        rotation: rot,
        flipX: fx,
        flipY: fy,
      },
    };
  };

  for (const layer of layers) {
    if (!layer || layer.type === 'import') continue;
    const isBase = FACE_REGION_IDS.includes(layer.id);
    if (!isBase) {
      const normalized = normalizeLayerStyle(layer, DEFAULT_FACE_DEFAULTS.eyeL);
      if (normalized.style.d) {
        extraLayers.push(normalized);
      }
      continue;
    }

    const container = findRegionContainer(svg, layer.id);
    const pathEl = getPrimaryPath(container);
    if (!pathEl) continue;

    const n = normalizeLayerStyle(layer, DEFAULT_FACE_DEFAULTS[layer.id]);
    pathEl.setAttribute('fill', n.fillVal);
    pathEl.setAttribute('stroke', n.strokeVal);
    pathEl.setAttribute('stroke-width', String(n.strokeW));
    pathEl.removeAttribute('vector-effect');
    pathEl.setAttribute('stroke-linejoin', 'round');
    pathEl.setAttribute('stroke-linecap', 'round');

    if (layer.finish === 'glow') {
      const customGlow = svg.querySelector(`#glow-fx-${layer.id}`);
      pathEl.setAttribute('filter', customGlow ? `url(#glow-fx-${layer.id})` : 'url(#gitd)');
    } else if (layer.finish === 'glitter') {
      const customGlitter = svg.querySelector('#glitter-fx');
      pathEl.setAttribute('filter', customGlitter ? 'url(#glitter-fx)' : 'url(#glitterSparkle)');
    } else if (layer.finish === 'static' && svg.querySelector(`#static-fx-${layer.id}`)) {
      pathEl.setAttribute('filter', `url(#static-fx-${layer.id})`);
    } else {
      pathEl.removeAttribute('filter');
    }

    if (container && container.tagName.toLowerCase() === 'g') {
      if (n.hasTransform) {
        container.setAttribute(
          'transform',
          `translate(${n.tx}, ${n.ty}) translate(${FACE_CENTER.cx}, ${FACE_CENTER.cy}) scale(${n.sc * n.fx}, ${n.sc * n.fy}) rotate(${n.rot}) translate(${-FACE_CENTER.cx}, ${-FACE_CENTER.cy})`,
        );
      } else {
        container.removeAttribute('transform');
      }
    }

    faceStyles[layer.id] = n.style;
  }

  // Render extra duplicated Forum layers (e.g. extra eyes/mouths) into #region-extras
  let extrasGroup = svg.querySelector('#region-extras');
  if (extraLayers.length > 0 && !extrasGroup) {
    extrasGroup = doc.createElementNS(SVG_NS, 'g');
    extrasGroup.setAttribute('id', 'region-extras');
    const mouthGroup = findRegionContainer(svg, 'mouth');
    if (mouthGroup && mouthGroup.parentNode) {
      mouthGroup.parentNode.insertBefore(extrasGroup, mouthGroup.nextSibling);
    } else {
      svg.appendChild(extrasGroup);
    }
  }
  if (extrasGroup) {
    extrasGroup.querySelectorAll('[data-forum-extra="1"]').forEach((el) => el.remove());
    extraLayers.forEach((n, idx) => {
      const g = doc.createElementNS(SVG_NS, 'g');
      g.setAttribute('data-forum-extra', '1');
      g.setAttribute('id', `forum-extra-${idx + 1}`);
      if (n.hasTransform) {
        g.setAttribute(
          'transform',
          `translate(${n.tx}, ${n.ty}) translate(${FACE_CENTER.cx}, ${FACE_CENTER.cy}) scale(${n.sc * n.fx}, ${n.sc * n.fy}) rotate(${n.rot}) translate(${-FACE_CENTER.cx}, ${-FACE_CENTER.cy})`,
        );
      }
      const p = doc.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', n.style.d);
      p.setAttribute('fill', n.fillVal);
      p.setAttribute('stroke', n.strokeVal);
      p.setAttribute('stroke-width', String(n.strokeW));
      p.setAttribute('stroke-linejoin', 'round');
      p.setAttribute('stroke-linecap', 'round');
      if (n.style.finish === 'glow') {
        const customGlow = svg.querySelector(`#glow-fx-${n.style.id}`);
        p.setAttribute('filter', customGlow ? `url(#glow-fx-${n.style.id})` : 'url(#gitd)');
      } else if (n.style.finish === 'glitter') {
        const customGlitter = svg.querySelector('#glitter-fx');
        p.setAttribute('filter', customGlitter ? 'url(#glitter-fx)' : 'url(#glitterSparkle)');
      } else if (n.style.finish === 'static' && svg.querySelector(`#static-fx-${n.style.id}`)) {
        p.setAttribute('filter', `url(#static-fx-${n.style.id})`);
      }
      g.appendChild(p);
      extrasGroup.appendChild(g);
    });
  }

  // Replace or inject Forum accessory overlay
  svg.querySelectorAll('[id^="errl-accessory-"], #errl-avatar-accessory').forEach((el) => el.remove());
  if (accessory && accessory !== 'none' && ACCESSORY_MARKUP[accessory]) {
    const accDoc = parseSvgMarkup(`<svg xmlns="${SVG_NS}">${ACCESSORY_MARKUP[accessory]}</svg>`);
    const accEl = accDoc && accDoc.svg.firstElementChild;
    if (accEl) {
      svg.appendChild(doc.importNode(accEl, true));
    }
  }

  return {
    svg: serializeSvg(svg),
    faceStyles,
    extraLayers: extraLayers.map((n) => n.style),
    accessory,
  };
}

/**
 * Save a Full Errl SVG to Portal Home storage, update homepage DOM if present,
 * and notify any open ErrlPin.Widget iframes.
 */
export function saveHomeErrlSvg(svgString) {
  if (!svgString || !svgString.includes('<svg')) return false;
  try {
    window.localStorage.setItem(CUSTOM_SVG_KEY, svgString);
  } catch (_) {}

  // Update homepage hero image + inline SVG if on `/`
  try {
    const errlImg = document.getElementById('errlCenter');
    if (errlImg) {
      errlImg.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
    }
    const inlineSvg = document.getElementById('errlInlineSVG');
    if (inlineSvg) {
      const parsed = parseSvgMarkup(svgString);
      if (parsed) {
        const vb = parsed.svg.getAttribute('viewBox');
        if (vb) inlineSvg.setAttribute('viewBox', vb);
        inlineSvg.innerHTML = parsed.svg.innerHTML;
      }
    }
    // Sync any open Pin Widget iframes
    ['pinWidgetFrame', 'colorizerFrame'].forEach((id) => {
      const frame = document.getElementById(id);
      if (frame && frame.contentWindow) {
        try {
          frame.contentWindow.postMessage({ type: 'pinWidgetLoadSVG', svg: svgString }, '*');
        } catch (_) {}
      }
    });
  } catch (_) {}

  return true;
}

const ErrlDesignSync = {
  FACE_REGION_IDS,
  FULL_REGION_IDS,
  CUSTOM_SVG_KEY,
  FACE_VIEWBOX,
  parseSvgMarkup,
  serializeSvg,
  hasFullBodyRegion,
  fetchCanonicalFullErrlSvg,
  getFullHomeErrlSvg,
  extractFaceStylesFromSvg,
  extractFaceFromFullSvg,
  mergeFaceIntoFullSvg,
  saveHomeErrlSvg,
};

if (typeof window !== 'undefined') {
  window.ErrlDesignSync = ErrlDesignSync;
}

export default ErrlDesignSync;
