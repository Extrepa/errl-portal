/**
 * Screenshot-style Errl Phone App Icons (all 11 tabs).
 * Each icon renders a miniature 64x64 viewport preview of the actual Errl Portal
 * effect controlled by that tab, using Errl's signature silhouette and face geometry.
 */

export const PHONE_APP_META = {
  home: {
    key: 'home',
    label: 'Home',
    shortLabel: 'Home',
    subtitle: 'Quick play & all portal apps',
    accent: '#34e1ff',
  },
  errl: {
    key: 'errl',
    label: 'Errl & Goo',
    shortLabel: 'Errl',
    subtitle: 'Size, outlines & melty goo FX',
    accent: '#34e1ff',
  },
  rb: {
    key: 'rb',
    label: 'Bubbles',
    shortLabel: 'Bubbles',
    subtitle: 'Foreground 3D bubbles & pop/fling',
    accent: '#ff4fd8',
  },
  scene: {
    key: 'scene',
    label: 'Scene',
    shortLabel: 'Scene',
    subtitle: 'Portal vibes, intro & scroll orbit',
    accent: '#f5ffb7',
  },
  pin: {
    key: 'pin',
    label: 'Paint Errl',
    shortLabel: 'Paint',
    subtitle: 'Mini Errl Designer & live inject',
    accent: '#00f5a0',
  },
  hue: {
    key: 'hue',
    label: 'Colors',
    shortLabel: 'Colors',
    subtitle: 'Per-layer hue, saturation & timeline',
    accent: '#b066ff',
  },
  bg: {
    key: 'bg',
    label: 'Backdrop',
    shortLabel: 'BG',
    subtitle: 'Stars, shimmer, vignette & custom image',
    accent: '#38bdf8',
  },
  nav: {
    key: 'nav',
    label: 'Orbit',
    shortLabel: 'Nav',
    subtitle: 'Menu bubble ring, GL orbs & skins',
    accent: '#fb7185',
  },
  glb: {
    key: 'glb',
    label: 'Particles',
    shortLabel: 'GL',
    subtitle: 'Deep-space GPU particles & burst',
    accent: '#22d3ee',
  },
  hud: {
    key: 'hud',
    label: 'Comfort',
    shortLabel: 'HUD',
    subtitle: 'Zen, motion, audio, theme & presets',
    accent: '#c084fc',
  },
  dev: {
    key: 'dev',
    label: 'Lab',
    shortLabel: 'Dev',
    subtitle: 'Snapshots, defaults, export & logs',
    accent: '#4ade80',
  },
};

/**
 * Compact Errl silhouette (dome head + arms + legs) centered around (32, 32)
 * scaled to fit inside a 64x64 miniature portal screenshot.
 */
const MINI_ERRL_SILHOUETTE = (stroke = '#34e1ff', fill = '#040812', eyeFill = '#ecf9ff', opacity = '1') => `
  <g opacity="${opacity}">
    <path d="M32 13c7.2 0 12.2 5.2 12.2 12.4 0 4.3-1.4 7.4-1.4 11.4 0 3.2 2.4 5.8 1.2 8.4-.9 1.9-3.1 2-4.2.3-1-1.6-1.3-4.6-2.4-4.6-1.2 0-1.3 5.2-1.3 8.2 0 2.5-1.5 3.9-3.3 3.9-1.9 0-2.7-1.6-2.8-4.1-.1-2.5-.5-4.4-1.6-4.4-1.2 0-1.5 2-1.7 4.4-.2 2.4-1 4-2.8 4-1.9 0-3.3-1.4-3.3-3.9 0-3-.2-8.2-1.3-8.2-1.1 0-1.5 3-2.5 4.6-1.1 1.7-3.3 1.6-4.2-.3-1.2-2.6 1.2-5.2 1.2-8.4 0-4-1.4-7.1-1.4-11.4C19.8 18.2 24.8 13 32 13Z" fill="${fill}" stroke="${stroke}" stroke-width="1.7" stroke-linejoin="round"/>
    <ellipse cx="27.6" cy="24.2" rx="2.3" ry="3.7" fill="${eyeFill}"/>
    <ellipse cx="36.4" cy="24.2" rx="2.3" ry="3.7" fill="${eyeFill}"/>
    <ellipse cx="32" cy="31.5" rx="4.2" ry="1.8" fill="${eyeFill}"/>
  </g>
`;

const PHONE_APP_SVGS = {
  // Mini screenshot of the full Errl Portal (Errl center + 4 nav orbs + pool + rising bubbles)
  home: `
    <svg viewBox="0 0 64 64" class="phone-app-icon__svg" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="errl-ic-home-bg" cx="50%" cy="45%" r="65%">
          <stop offset="0%" stop-color="#0d2b44"/>
          <stop offset="100%" stop-color="#030812"/>
        </radialGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#errl-ic-home-bg)"/>
      <circle cx="13" cy="14" r="1.1" fill="#ecf9ff" opacity="0.7"/>
      <circle cx="52" cy="13" r="1" fill="#34e1ff" opacity="0.8"/>
      <circle cx="48" cy="51" r="1.2" fill="#ff34f5" opacity="0.6"/>
      <ellipse cx="32" cy="53" rx="15" ry="3.5" fill="#34e1ff" opacity="0.22"/>
      <ellipse cx="32" cy="32" rx="24" ry="12" fill="none" stroke="#34e1ff" stroke-width="0.9" stroke-dasharray="2.5 3" opacity="0.45" transform="rotate(-14 32 32)"/>
      <circle cx="12" cy="28" r="4.2" fill="#071b25" stroke="#34e1ff" stroke-width="1.2"/>
      <circle cx="51" cy="22" r="4.2" fill="#071b25" stroke="#ff34f5" stroke-width="1.2"/>
      <circle cx="16" cy="46" r="3.6" fill="#071b25" stroke="#00f5a0" stroke-width="1.2"/>
      <circle cx="50" cy="43" r="3.8" fill="#071b25" stroke="#f5ffb7" stroke-width="1.2"/>
      <g transform="translate(8,8) scale(0.75)">
        ${MINI_ERRL_SILHOUETTE('#ecf9ff', '#030711', '#34e1ff')}
      </g>
    </svg>
  `,

  // Close-up Errl screenshot with melty SVG/WebGL goo waves & resize corner brackets
  errl: `
    <svg viewBox="0 0 64 64" class="phone-app-icon__svg" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="errl-ic-goo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#34e1ff"/>
          <stop offset="65%" stop-color="#a855f7"/>
          <stop offset="100%" stop-color="#ff34f5"/>
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="#04101b"/>
      <path d="M10 17v-6h6M54 17v-6h-6M10 47v6h6M54 47v6h-6" stroke="#34e1ff" stroke-width="1.6" stroke-linecap="round" fill="none" opacity="0.55"/>
      <path d="M16 48c3-3 6 2 9-1s5-5 8-1 6 3 9-1 4 2 6 0v8H16Z" fill="url(#errl-ic-goo)" opacity="0.28"/>
      <g transform="translate(2,1) scale(0.94)">
        ${MINI_ERRL_SILHOUETTE('url(#errl-ic-goo)', '#040812', '#ecf9ff')}
      </g>
      <path d="M19 42c2 1.8 4-1.8 6 0s4 2 6 0 4-2 6 0 4 1.8 6 0" stroke="#34e1ff" stroke-width="1.2" stroke-linecap="round" fill="none" opacity="0.75"/>
    </svg>
  `,

  // Mini portal screenshot with Errl softly behind iridescent 3D foreground bubbles & tap ripple
  rb: `
    <svg viewBox="0 0 64 64" class="phone-app-icon__svg" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="errl-ic-b1" cx="32%" cy="28%" r="68%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.88"/>
          <stop offset="45%" stop-color="#ff4fd8" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#34e1ff" stop-opacity="0.88"/>
        </radialGradient>
        <radialGradient id="errl-ic-b2" cx="32%" cy="28%" r="68%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.8"/>
          <stop offset="50%" stop-color="#34e1ff" stop-opacity="0.24"/>
          <stop offset="100%" stop-color="#a855f7" stop-opacity="0.88"/>
        </radialGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="#080c1d"/>
      <g transform="translate(10,11) scale(0.7)" opacity="0.35">
        ${MINI_ERRL_SILHOUETTE('#34e1ff', '#040812', '#34e1ff')}
      </g>
      <circle cx="24" cy="36" r="14" fill="url(#errl-ic-b1)" stroke="#ff8ae5" stroke-width="1.3"/>
      <path d="M17 30a8.5 8.5 0 0 1 7.5-5" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.85"/>
      <circle cx="44" cy="21" r="10" fill="url(#errl-ic-b2)" stroke="#7ceeff" stroke-width="1.2"/>
      <path d="M39.5 17a5.5 5.5 0 0 1 5-2.8" stroke="#fff" stroke-width="1.7" stroke-linecap="round" fill="none" opacity="0.85"/>
      <circle cx="46" cy="45" r="6.5" fill="url(#errl-ic-b1)" stroke="#f5ffb7" stroke-width="1.1"/>
      <circle cx="17" cy="17" r="4" fill="none" stroke="#34e1ff" stroke-width="1" stroke-dasharray="2 2" opacity="0.7"/>
    </svg>
  `,

  // Split-screen portal preview: dark Atmospheric left vs vibrant Portal Classic right
  scene: `
    <svg viewBox="0 0 64 64" class="phone-app-icon__svg" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="errl-ic-sc-r"><rect x="32" y="0" width="32" height="64" rx="0"/></clipPath>
        <linearGradient id="errl-ic-sc-bright" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#193b5c"/>
          <stop offset="55%" stop-color="#3b1654"/>
          <stop offset="100%" stop-color="#0d2a3d"/>
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="#030914"/>
      <rect width="64" height="64" rx="14" fill="url(#errl-ic-sc-bright)" clip-path="url(#errl-ic-sc-r)"/>
      <circle cx="14" cy="16" r="1.2" fill="#8eb7c7" opacity="0.6"/>
      <circle cx="48" cy="16" r="6" fill="#f5ffb7" opacity="0.22"/>
      <circle cx="48" cy="16" r="2.8" fill="#f5ffb7" opacity="0.9"/>
      <circle cx="51" cy="42" r="4.5" fill="#ff34f5" opacity="0.45"/>
      <line x1="32" y1="6" x2="32" y2="58" stroke="#ecf9ff" stroke-width="1" stroke-dasharray="2 2" opacity="0.5"/>
      <g transform="translate(9,9) scale(0.72)">
        ${MINI_ERRL_SILHOUETTE('#f5ffb7', '#040812', '#ecf9ff')}
      </g>
    </svg>
  `,

  // Mini Errl Pin Designer screenshot: color-blocked enamel zones + palette swatches
  pin: `
    <svg viewBox="0 0 64 64" class="phone-app-icon__svg" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="14" fill="#051419"/>
      <circle cx="32" cy="27" r="17" fill="#040812" stroke="#ecf9ff" stroke-width="2"/>
      <path d="M32 10a17 17 0 0 0-17 17h17Z" fill="#34e1ff"/>
      <path d="M32 10a17 17 0 0 1 17 17H32Z" fill="#ff34f5"/>
      <path d="M15 27a17 17 0 0 0 17 17V27Z" fill="#00f5a0"/>
      <path d="M49 27a17 17 0 0 1-17 17V27Z" fill="#f5ffb7"/>
      <circle cx="32" cy="27" r="17" fill="none" stroke="#040812" stroke-width="2.4"/>
      <ellipse cx="26" cy="24.5" rx="3" ry="4.8" fill="#040812"/>
      <ellipse cx="38" cy="24.5" rx="3" ry="4.8" fill="#040812"/>
      <ellipse cx="32" cy="34.2" rx="5.2" ry="2.3" fill="#040812"/>
      <rect x="12" y="49" width="40" height="8" rx="4" fill="#081f2b" stroke="#163a4a" stroke-width="1"/>
      <circle cx="20" cy="53" r="2.4" fill="#34e1ff"/>
      <circle cx="28" cy="53" r="2.4" fill="#ff34f5"/>
      <circle cx="36" cy="53" r="2.4" fill="#f5ffb7"/>
      <circle cx="44" cy="53" r="2.4" fill="#00f5a0"/>
    </svg>
  `,

  // Mini portal screenshot with prismatic hue-shift sweep across Errl
  hue: `
    <svg viewBox="0 0 64 64" class="phone-app-icon__svg" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="errl-ic-hue-band" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#34e1ff" stop-opacity="0.5"/>
          <stop offset="35%" stop-color="#b066ff" stop-opacity="0.55"/>
          <stop offset="70%" stop-color="#ff34f5" stop-opacity="0.55"/>
          <stop offset="100%" stop-color="#00f5a0" stop-opacity="0.5"/>
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="#09081a"/>
      <polygon points="0,38 38,0 64,0 64,24 24,64 0,64" fill="url(#errl-ic-hue-band)"/>
      <g transform="translate(8,8) scale(0.75)">
        ${MINI_ERRL_SILHOUETTE('#ecf9ff', '#050814', '#f5ffb7')}
      </g>
      <circle cx="51" cy="51" r="7" fill="#071324" stroke="#ecf9ff" stroke-width="1.2"/>
      <circle cx="51" cy="51" r="4.2" fill="none" stroke="#34e1ff" stroke-width="2" stroke-dasharray="6.5 20"/>
      <circle cx="51" cy="51" r="4.2" fill="none" stroke="#ff34f5" stroke-width="2" stroke-dasharray="6.5 20" stroke-dashoffset="-7"/>
      <circle cx="51" cy="51" r="4.2" fill="none" stroke="#00f5a0" stroke-width="2" stroke-dasharray="6.5 20" stroke-dashoffset="-14"/>
    </svg>
  `,

  // Mini backdrop-only screenshot: deep stars + aurora shimmer beams + vignette corners
  bg: `
    <svg viewBox="0 0 64 64" class="phone-app-icon__svg" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="errl-ic-shimmer" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#34e1ff" stop-opacity="0.55"/>
          <stop offset="55%" stop-color="#a855f7" stop-opacity="0.25"/>
          <stop offset="100%" stop-color="#00f5a0" stop-opacity="0"/>
        </linearGradient>
        <radialGradient id="errl-ic-vig" cx="50%" cy="50%" r="55%">
          <stop offset="55%" stop-color="#000000" stop-opacity="0"/>
          <stop offset="100%" stop-color="#000000" stop-opacity="0.78"/>
        </radialGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="#030b16"/>
      <polygon points="6,4 30,4 56,60 28,60" fill="url(#errl-ic-shimmer)"/>
      <polygon points="32,4 46,4 62,42 50,48" fill="url(#errl-ic-shimmer)" opacity="0.6"/>
      <circle cx="15" cy="18" r="1.6" fill="#ecf9ff"/>
      <circle cx="47" cy="15" r="1.4" fill="#34e1ff"/>
      <circle cx="18" cy="46" r="1.3" fill="#ff34f5"/>
      <circle cx="49" cy="45" r="1.7" fill="#f5ffb7"/>
      <path d="M32 22l1.6 4.2 4.2 1.6-4.2 1.6-1.6 4.2-1.6-4.2-4.2-1.6 4.2-1.6Z" fill="#ecf9ff"/>
      <rect width="64" height="64" rx="14" fill="url(#errl-ic-vig)"/>
    </svg>
  `,

  // Mini portal screenshot highlighting the 4 orbiting menu bubbles around Errl
  nav: `
    <svg viewBox="0 0 64 64" class="phone-app-icon__svg" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="14" fill="#0b091c"/>
      <circle cx="32" cy="32" r="20" fill="none" stroke="#fb7185" stroke-width="1.4" stroke-dasharray="3.5 3" opacity="0.7"/>
      <g transform="translate(16,16) scale(0.5)" opacity="0.8">
        ${MINI_ERRL_SILHOUETTE('#34e1ff', '#040812', '#ecf9ff')}
      </g>
      <circle cx="32" cy="12" r="6" fill="#071b25" stroke="#34e1ff" stroke-width="1.6"/>
      <circle cx="32" cy="12" r="2.2" fill="#34e1ff"/>
      <circle cx="52" cy="32" r="6" fill="#071b25" stroke="#ff34f5" stroke-width="1.6"/>
      <circle cx="52" cy="32" r="2.2" fill="#ff34f5"/>
      <circle cx="32" cy="52" r="6" fill="#071b25" stroke="#f5ffb7" stroke-width="1.6"/>
      <circle cx="32" cy="52" r="2.2" fill="#f5ffb7"/>
      <circle cx="12" cy="32" r="6" fill="#071b25" stroke="#00f5a0" stroke-width="1.6"/>
      <circle cx="12" cy="32" r="2.2" fill="#00f5a0"/>
    </svg>
  `,

  // Deep-space GPU particle burst behind a ghosted Errl silhouette
  glb: `
    <svg viewBox="0 0 64 64" class="phone-app-icon__svg" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="14" fill="#030d19"/>
      <circle cx="32" cy="32" r="14" fill="#22d3ee" opacity="0.14"/>
      <g stroke-linecap="round" stroke-width="2">
        <line x1="32" y1="18" x2="32" y2="9" stroke="#34e1ff"/>
        <line x1="32" y1="46" x2="32" y2="55" stroke="#00f5a0"/>
        <line x1="18" y1="32" x2="9" y2="32" stroke="#ff34f5"/>
        <line x1="46" y1="32" x2="55" y2="32" stroke="#f5ffb7"/>
        <line x1="22" y1="22" x2="14" y2="14" stroke="#a855f7"/>
        <line x1="42" y1="42" x2="50" y2="50" stroke="#34e1ff"/>
        <line x1="42" y1="22" x2="50" y2="14" stroke="#ff34f5"/>
        <line x1="22" y1="42" x2="14" y2="50" stroke="#f5ffb7"/>
      </g>
      <circle cx="19" cy="19" r="2.1" fill="#34e1ff"/>
      <circle cx="46" cy="18" r="2" fill="#ff34f5"/>
      <circle cx="17" cy="45" r="1.8" fill="#00f5a0"/>
      <circle cx="47" cy="46" r="2.2" fill="#f5ffb7"/>
      <g transform="translate(15,15) scale(0.53)" opacity="0.45">
        ${MINI_ERRL_SILHOUETTE('#ecf9ff', '#030812', '#34e1ff')}
      </g>
    </svg>
  `,

  // Calm Zen / Comfort portal screenshot: peaceful Errl, moon, and mini slider bar
  hud: `
    <svg viewBox="0 0 64 64" class="phone-app-icon__svg" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="14" fill="#0a0a1a"/>
      <path d="M47 11a8 8 0 1 0 7.5 11.2A6.3 6.3 0 1 1 47 11Z" fill="#c084fc"/>
      <g transform="translate(9,6) scale(0.72)" opacity="0.85">
        ${MINI_ERRL_SILHOUETTE('#8eb7c7', '#040812', '#c084fc')}
      </g>
      <rect x="11" y="48" width="42" height="5" rx="2.5" fill="#16293a"/>
      <rect x="11" y="48" width="25" height="5" rx="2.5" fill="#34e1ff"/>
      <circle cx="36" cy="50.5" r="3.6" fill="#ecf9ff"/>
    </svg>
  `,

  // Dev Lab screenshot: portal frame with green/cyan snapshot brackets + terminal overlay
  dev: `
    <svg viewBox="0 0 64 64" class="phone-app-icon__svg" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="14" fill="#05110e"/>
      <path d="M9 17v-7h7M55 17v-7h-7M9 47v7h7M55 47v7h-7" stroke="#4ade80" stroke-width="1.5" stroke-linecap="round" fill="none" opacity="0.7"/>
      <g transform="translate(16,8) scale(0.5)" opacity="0.5">
        ${MINI_ERRL_SILHOUETTE('#4ade80', '#030808', '#4ade80')}
      </g>
      <rect x="11" y="34" width="42" height="19" rx="5" fill="#030a08" stroke="#163a4a" stroke-width="1.2"/>
      <path d="M17 40l4.2 3.5-4.2 3.5" fill="none" stroke="#4ade80" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
      <line x1="25" y1="47" x2="38" y2="47" stroke="#34e1ff" stroke-width="1.9" stroke-linecap="round"/>
      <circle cx="46" cy="40" r="2.2" fill="#4ade80"/>
    </svg>
  `,
};

export function getPhoneAppIconSvg(key) {
  return PHONE_APP_SVGS[key] || PHONE_APP_SVGS.home;
}

export function getPhoneAppMeta(key) {
  return PHONE_APP_META[key] || PHONE_APP_META.home;
}
