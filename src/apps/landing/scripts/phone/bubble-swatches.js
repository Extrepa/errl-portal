/**
 * Zero-dependency miniature SVG swatch renderers for Errl Phone controls.
 * Ported from Bubble Lab's FillSwatch.tsx and EffectSwatches.tsx.
 */

let nextUid = 1;
function uid(prefix) {
  return `${prefix}-${nextUid++}`;
}

function normColors(colors) {
  if (Array.isArray(colors) && colors.length >= 4) return colors;
  return ['#f6d4df', '#b8e8ff', '#d5b9f7', '#ffe2b8'];
}

export function renderFillSwatch(fillId, colors, size = 26) {
  const [c0, c1, c2] = normColors(colors);
  const clipId = uid('fc');
  const rimId = uid('fr');
  const washId = uid('fw');
  let inner = '';

  if (fillId === 'hollow') {
    inner = `<circle cx="20" cy="20" r="14" fill="${c0}" fill-opacity="0.06"/>`;
  } else if (fillId === 'gradient') {
    inner = `<circle cx="20" cy="20" r="16" fill="url(#${washId})"/>`;
  } else if (fillId === 'swirl') {
    inner =
      `<path d="M2 20 C10 6, 30 34, 38 20" stroke="${c0}" stroke-width="6.5" stroke-opacity="0.82" stroke-linecap="round"/>` +
      `<path d="M12 3 C6 18, 34 22, 28 37" stroke="${c1}" stroke-width="5.5" stroke-opacity="0.72" stroke-linecap="round"/>` +
      `<path d="M6 34 C16 24, 24 16, 34 6" stroke="${c2}" stroke-width="3.5" stroke-opacity="0.65" stroke-linecap="round"/>`;
  } else if (fillId === 'stipple') {
    inner =
      `<circle cx="13" cy="14" r="2.1" fill="#ffffff" fill-opacity="0.92"/>` +
      `<circle cx="25" cy="12" r="1.7" fill="${c0}" fill-opacity="0.95"/>` +
      `<circle cx="20" cy="21" r="2.4" fill="${c1}" fill-opacity="0.9"/>` +
      `<circle cx="11" cy="25" r="1.6" fill="${c2}" fill-opacity="0.88"/>` +
      `<circle cx="28" cy="24" r="2" fill="#ffffff" fill-opacity="0.85"/>` +
      `<circle cx="20" cy="30" r="1.5" fill="${c0}" fill-opacity="0.9"/>` +
      `<circle cx="29" cy="17" r="1.2" fill="${c2}" fill-opacity="0.85"/>` +
      `<circle cx="15" cy="19" r="1.1" fill="#ffffff" fill-opacity="0.75"/>`;
  } else if (fillId === 'stripe') {
    inner =
      `<g transform="rotate(-32 20 20)">` +
      `<rect x="-4" y="6" width="48" height="4.5" fill="${c0}" fill-opacity="0.78"/>` +
      `<rect x="-4" y="14.5" width="48" height="4.5" fill="${c1}" fill-opacity="0.76"/>` +
      `<rect x="-4" y="23" width="48" height="4.5" fill="${c2}" fill-opacity="0.74"/>` +
      `<rect x="-4" y="31.5" width="48" height="4" fill="${c0}" fill-opacity="0.58"/>` +
      `</g>`;
  } else if (fillId === 'rings-inside') {
    inner =
      `<circle cx="20" cy="20" r="12.5" stroke="${c0}" stroke-width="1.9" stroke-opacity="0.85"/>` +
      `<circle cx="20" cy="20" r="8.2" stroke="${c1}" stroke-width="1.9" stroke-opacity="0.9"/>` +
      `<circle cx="20" cy="20" r="4" stroke="${c2}" stroke-width="1.8" stroke-opacity="0.95"/>`;
  } else if (fillId === 'caustic') {
    inner =
      `<path d="M9 17 A10 10 0 0 1 26 9" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-opacity="0.85"/>` +
      `<path d="M11 29 A11 11 0 0 1 30 16" stroke="${c0}" stroke-width="2.6" stroke-linecap="round" stroke-opacity="0.85"/>` +
      `<path d="M14 14 A11 11 0 0 1 29 31" stroke="${c1}" stroke-width="2.4" stroke-linecap="round" stroke-opacity="0.82"/>`;
  } else if (fillId === 'errl-avatar') {
    inner =
      `<g transform="translate(8.5, 6.2) scale(0.104)">` +
      `<path d="M111 22 C74 22, 42 52, 40 97 C38 124, 43 139, 51 151 C56 158, 56 168, 54 185 C53 196, 56 202, 62 201 C68 200, 69 189, 71 177 C73 166, 78 164, 80 176 C83 192, 82 222, 82 238 C82 248, 88 252, 95 251 C103 250, 105 240, 106 226 C107 211, 111 200, 121 200 C131 200, 134 212, 135 228 C136 244, 141 255, 150 254 C159 253, 162 242, 161 225 C160 206, 159 191, 162 178 C164 169, 170 169, 173 180 C176 190, 178 197, 183 196 C188 195, 188 184, 187 170 C186 157, 189 148, 195 137 C205 117, 206 87, 194 63 C181 36, 148 22, 111 22 Z" fill="#030308" stroke="#ffffff" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M111 48 C83 47, 62 67, 61 98 C60 128, 78 153, 106 156 C136 159, 162 135, 163 102 C164 70, 141 49, 111 48 Z" fill="#030308" stroke="${c0}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M91 77 C83 78, 79 90, 81 101 C83 111, 90 113, 95 107 C100 100, 101 87, 97 80 C95 77, 93 77, 91 77 Z" fill="#030308" stroke="#ffffff" stroke-width="13"/>` +
      `<path d="M126 78 C119 79, 115 92, 118 103 C120 111, 128 112, 134 105 C140 97, 140 86, 135 80 C132 77, 129 77, 126 78 Z" fill="#030308" stroke="#ffffff" stroke-width="13"/>` +
      `<path d="M107 125 C98 125, 92 130, 93 135 C94 140, 102 142, 111 141 C120 140, 125 135, 123 130 C121 126, 115 125, 107 125 Z" fill="#030308" stroke="#ffffff" stroke-width="12"/>` +
      `</g>`;
  }

  return (
    `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none" aria-hidden="true" class="phone-swatch-svg">` +
    `<defs>` +
    `<clipPath id="${clipId}"><circle cx="20" cy="20" r="16"/></clipPath>` +
    `<linearGradient id="${rimId}" x1="0%" y1="0%" x2="100%" y2="100%">` +
    `<stop offset="0%" stop-color="${c0}"/><stop offset="50%" stop-color="#ffffff" stop-opacity="0.9"/><stop offset="100%" stop-color="${c1}"/>` +
    `</linearGradient>` +
    `<radialGradient id="${washId}" cx="35%" cy="32%" r="72%">` +
    `<stop offset="0%" stop-color="${c0}" stop-opacity="0.88"/><stop offset="55%" stop-color="${c1}" stop-opacity="0.56"/><stop offset="100%" stop-color="${c2}" stop-opacity="0.28"/>` +
    `</radialGradient>` +
    `</defs>` +
    `<circle cx="20" cy="20" r="16" fill="#070712" fill-opacity="0.88"/>` +
    `<g clip-path="url(#${clipId})">${inner}</g>` +
    `<ellipse cx="13.5" cy="12.5" rx="4.2" ry="2.2" fill="#ffffff" fill-opacity="0.62" transform="rotate(-32 13.5 12.5)"/>` +
    `<circle cx="20" cy="20" r="16" stroke="url(#${rimId})" stroke-width="1.7"/>` +
    `</svg>`
  );
}

export function renderFormSwatch(formId, colors, size = 26) {
  const [c0, c1] = normColors(colors);
  const gradId = uid('fm');
  let body = '';

  if (formId === 'spheres') {
    body =
      `<circle cx="20" cy="20" r="13.5" fill="url(#${gradId})" fill-opacity="0.34" stroke="url(#${gradId})" stroke-width="1.8"/>` +
      `<ellipse cx="15" cy="14" rx="4" ry="2.1" fill="#fff" fill-opacity="0.72" transform="rotate(-30 15 14)"/>`;
  } else if (formId === 'rings') {
    body =
      `<circle cx="20" cy="20" r="13.5" stroke="url(#${gradId})" stroke-width="2.4"/>` +
      `<circle cx="20" cy="20" r="9.5" stroke="${c1}" stroke-opacity="0.35" stroke-width="1"/>`;
  } else if (formId === 'double-ring') {
    body =
      `<circle cx="20" cy="20" r="14" stroke="url(#${gradId})" stroke-width="2"/>` +
      `<circle cx="20" cy="20" r="8" stroke="${c1}" stroke-width="1.8"/>`;
  } else if (formId === 'blobs') {
    body = `<path d="M20 6 C28 6, 33 13, 32 21 C31 29, 25 34, 19 33 C11 32, 7 25, 9 17 C10 10, 14 6, 20 6 Z" fill="url(#${gradId})" fill-opacity="0.4" stroke="url(#${gradId})" stroke-width="1.7"/>`;
  } else if (formId === 'droplet') {
    body =
      `<path d="M20 6 C28 16, 30 25, 20 34 C10 25, 12 16, 20 6 Z" fill="url(#${gradId})" fill-opacity="0.4" stroke="url(#${gradId})" stroke-width="1.7"/>` +
      `<ellipse cx="16.2" cy="21" rx="2" ry="3.6" fill="#fff" fill-opacity="0.62" transform="rotate(14 16.2 21)"/>`;
  } else if (formId === 'hex') {
    body =
      `<polygon points="20,6 32,13 32,27 20,34 8,27 8,13" fill="url(#${gradId})" fill-opacity="0.28" stroke="url(#${gradId})" stroke-width="1.7"/>` +
      `<polygon points="20,12 26.5,15.8 26.5,24.2 20,28 13.5,24.2 13.5,15.8" stroke="#fff" stroke-opacity="0.45" stroke-width="1"/>`;
  } else if (formId === 'capsules') {
    body =
      `<rect x="13" y="6" width="14" height="22" rx="7" fill="url(#${gradId})" fill-opacity="0.38" stroke="url(#${gradId})" stroke-width="1.7"/>` +
      `<circle cx="20" cy="33.5" r="2.6" fill="${c1}" fill-opacity="0.78"/>`;
  } else if (formId === 'jelly') {
    body =
      `<path d="M8.5 21 C8.5 9, 31.5 9, 31.5 21 Q26 24.5 22.5 20.5 Q20 25 17.5 20.5 Q14 24.5 8.5 21 Z" fill="url(#${gradId})" fill-opacity="0.38" stroke="url(#${gradId})" stroke-width="1.6"/>` +
      `<path d="M13.5 22 Q11.5 28.5 14 34" stroke="${c0}" stroke-width="1.4" stroke-linecap="round"/>` +
      `<path d="M20 23 Q22 29.5 19.5 35" stroke="${c1}" stroke-width="1.4" stroke-linecap="round"/>` +
      `<path d="M26.5 22 Q28.5 28 26 33.5" stroke="${c0}" stroke-width="1.4" stroke-linecap="round"/>`;
  }

  return (
    `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none" aria-hidden="true" class="phone-swatch-svg">` +
    `<defs><linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${c0}"/><stop offset="100%" stop-color="${c1}"/></linearGradient></defs>` +
    body +
    `</svg>`
  );
}

export function renderFinishSwatch(finishId, colors, size = 26) {
  const [c0, c1, c2, c3] = normColors(colors);
  let style = '';
  if (finishId === 'thin-film') {
    style = `background:radial-gradient(circle at 30% 28%, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.03) 45%, ${c0}55 82%, ${c1}aa 100%);border:1.5px solid ${c0};box-shadow:inset 0 0 8px ${c1}66;`;
  } else if (finishId === 'chrome-mercury') {
    style = `background:linear-gradient(155deg, #f8fafc 0%, ${c0} 26%, #111420 50%, ${c1} 74%, #e2e8f0 100%);border:1px solid rgba(255,255,255,0.68);box-shadow:inset 0 2px 5px rgba(255,255,255,0.55);`;
  } else if (finishId === 'outline-ink') {
    style = `background:radial-gradient(circle at 32% 30%, ${c0}24 0%, #05050a 70%, ${c1}30 100%);border:2px solid ${c0};box-shadow:0 0 8px ${c1}44;`;
  } else {
    style = `background:radial-gradient(circle at 26% 24%, rgba(255,255,255,0.96) 0%, ${c0} 28%, ${c1} 56%, ${c2} 80%, ${c3} 100%);border:1px solid rgba(255,255,255,0.45);box-shadow:inset -4px -5px 8px rgba(10,12,28,0.22);`;
  }
  return `<span aria-hidden="true" class="phone-swatch-finish" style="width:${size}px;height:${size}px;${style}"></span>`;
}

export function renderBlendSwatch(blendModeId, colors, size = 24) {
  const [c0, c1] = normColors(colors);
  const cssMode = blendModeId === 'lighter' ? 'plus-lighter' : blendModeId === 'source-over' ? 'normal' : blendModeId;
  const d = (size * 0.56).toFixed(1);
  const inset = (size * 0.14).toFixed(1);
  const top = (size * 0.22).toFixed(1);
  return (
    `<span aria-hidden="true" class="phone-swatch-blend" style="width:${size}px;height:${size}px;">` +
    `<span style="position:absolute;border-radius:999px;width:${d}px;height:${d}px;left:${inset}px;top:${top}px;background:${c0};opacity:0.88;"></span>` +
    `<span style="position:absolute;border-radius:999px;width:${d}px;height:${d}px;right:${inset}px;top:${top}px;background:${c1};opacity:0.88;mix-blend-mode:${cssMode};"></span>` +
    `</span>`
  );
}

export function renderInteractionSwatch(modeId, colors, size = 28) {
  const [c0, c1] = normColors(colors);
  let body = '';
  if (modeId === 'ambient') {
    body =
      `<circle cx="13" cy="22" r="4" fill="${c0}" fill-opacity="0.55" stroke="${c0}" stroke-width="1.2"/>` +
      `<circle cx="22" cy="14" r="5" fill="${c1}" fill-opacity="0.45" stroke="${c1}" stroke-width="1.2"/>` +
      `<path d="M13 15 V10 M22 26 V22" stroke="#fff" stroke-opacity="0.65" stroke-width="1.2" stroke-linecap="round"/>`;
  } else if (modeId === 'fling') {
    body =
      `<circle cx="23" cy="14" r="4.5" fill="${c0}" fill-opacity="0.7" stroke="#fff" stroke-width="1.2"/>` +
      `<path d="M9 26 L18 18" stroke="${c1}" stroke-width="1.6" stroke-linecap="round"/>` +
      `<path d="M10 20 L14 16 M16 26 L19 23" stroke="#fff" stroke-opacity="0.6" stroke-width="1.2" stroke-linecap="round"/>`;
  } else if (modeId === 'repel') {
    body =
      `<circle cx="18" cy="18" r="2.6" fill="#fff"/>` +
      `<path d="M11 11 L14 14 M25 11 L22 14 M11 25 L14 22 M25 25 L22 22" stroke="${c0}" stroke-width="1.5" stroke-linecap="round"/>` +
      `<circle cx="9.5" cy="9.5" r="2" fill="${c1}"/><circle cx="26.5" cy="26.5" r="2" fill="${c0}"/>`;
  } else if (modeId === 'zero-g') {
    body =
      `<circle cx="18" cy="18" r="8" stroke="${c1}" stroke-opacity="0.35" stroke-dasharray="3 3" stroke-width="1.2"/>` +
      `<circle cx="14" cy="14" r="3.5" fill="${c0}" fill-opacity="0.8"/>` +
      `<circle cx="23" cy="21" r="2.8" fill="${c1}" fill-opacity="0.8"/>`;
  } else if (modeId === 'rain') {
    body =
      `<path d="M12 10 V19 M18 13 V25 M24 9 V21" stroke="${c0}" stroke-width="1.6" stroke-linecap="round"/>` +
      `<circle cx="12" cy="22" r="2" fill="${c1}"/><circle cx="18" cy="27" r="2" fill="#fff" fill-opacity="0.85"/><circle cx="24" cy="24" r="2" fill="${c1}"/>`;
  }
  return (
    `<svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none" aria-hidden="true" class="phone-swatch-svg">` +
    `<rect x="2" y="2" width="32" height="32" rx="9" fill="#080814" stroke="rgba(255,255,255,0.12)"/>${body}</svg>`
  );
}

export function renderNavModeSwatch(modeId, colors, size = 32) {
  const [c0, c1, c2, c3] = normColors(colors);
  let body = '';
  if (modeId === 'orbital') {
    body =
      `<ellipse cx="20" cy="20" rx="12" ry="8.5" stroke="${c1}" stroke-opacity="0.45" stroke-width="1"/>` +
      `<circle cx="20" cy="20" r="3.2" stroke="#fff" stroke-width="1.3"/>` +
      `<circle cx="10" cy="15" r="2.7" fill="${c0}"/><circle cx="30" cy="16" r="2.7" fill="${c1}"/>` +
      `<circle cx="14" cy="28" r="2.9" fill="${c2}"/><circle cx="27" cy="27" r="2.6" fill="${c3}"/>`;
  } else if (modeId === 'lava') {
    body =
      `<circle cx="20" cy="20" r="3.2" stroke="#fff" stroke-width="1.3"/>` +
      `<ellipse cx="10.5" cy="13" rx="3" ry="4.2" fill="${c0}"/><ellipse cx="14.5" cy="27" rx="3.2" ry="4" fill="${c1}"/>` +
      `<ellipse cx="26.5" cy="15" rx="3.1" ry="4.4" fill="${c2}"/><ellipse cx="30" cy="26.5" rx="2.9" ry="3.8" fill="${c3}"/>`;
  } else if (modeId === 'mercury') {
    body =
      `<path d="M12 15 Q20 18 27 14 Q24 22 28 27 Q19 24 12 27 Q15 21 12 15 Z" fill="${c1}" fill-opacity="0.35"/>` +
      `<circle cx="12.5" cy="14" r="3.6" fill="${c0}"/><circle cx="27.5" cy="14" r="3.6" fill="${c1}"/>` +
      `<circle cx="13" cy="26.5" r="3.4" fill="${c2}"/><circle cx="27" cy="26.5" r="3.4" fill="${c3}"/>` +
      `<circle cx="20" cy="20" r="2.6" fill="#05050a" stroke="#fff" stroke-width="1.1"/>`;
  } else if (modeId === 'constellation') {
    body =
      `<path d="M20 20 L11 12 M20 20 L29 12 M20 20 L11 28 M20 20 L29 28" stroke="${c1}" stroke-width="1.2" stroke-opacity="0.8"/>` +
      `<circle cx="20" cy="20" r="3.2" fill="#05050a" stroke="#fff" stroke-width="1.2"/>` +
      `<circle cx="11" cy="12" r="2.8" fill="${c0}"/><circle cx="29" cy="12" r="2.8" fill="${c1}"/>` +
      `<circle cx="11" cy="28" r="2.8" fill="${c2}"/><circle cx="29" cy="28" r="2.8" fill="${c3}"/>`;
  } else if (modeId === 'vortex') {
    body =
      `<ellipse cx="20" cy="20" rx="13" ry="9" stroke="${c0}" stroke-opacity="0.45" stroke-dasharray="4 4" stroke-width="1.1"/>` +
      `<ellipse cx="20" cy="20" rx="8.5" ry="5.5" stroke="${c1}" stroke-opacity="0.55" stroke-width="1"/>` +
      `<circle cx="20" cy="20" r="2.8" stroke="#fff" stroke-width="1.2"/>` +
      `<circle cx="9.5" cy="20" r="2.6" fill="${c0}"/><circle cx="29.5" cy="17" r="2.6" fill="${c1}"/><circle cx="19" cy="28.5" r="2.5" fill="${c2}"/>`;
  }
  return (
    `<svg width="${size}" height="${size}" viewBox="0 0 40 40" fill="none" aria-hidden="true" class="phone-swatch-svg">` +
    `<rect x="2" y="2" width="36" height="36" rx="10" fill="#070712" stroke="rgba(255,255,255,0.12)"/>${body}</svg>`
  );
}
