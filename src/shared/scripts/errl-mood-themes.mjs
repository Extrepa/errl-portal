/**
 * Ported 1:1 from errl-portal-forum-docs/src/lib/moodThemes.js & usernameColor.js
 * so usernames, roles, and mood badges share identical neon identity across errl.wtf & forum.errl.wtf.
 */

export const USERNAME_PALETTE = [
  '#34E1FF', // 0: Electric Cyan
  '#FF34F5', // 1: Neon Magenta
  '#FFFF00', // 2: Acid Yellow
  '#00FF41', // 3: Matrix Green
  '#FF6B00', // 4: Neon Orange
  '#B026FF', // 5: Neon Purple
  '#00D9FF', // 6: Sky Cyan
  '#CCFF00', // 7: Lime Volt
];

export const ROLE_COLORS = {
  admin: '#FF34F5',
  mod: '#34E1FF',
  drip_nomad: '#00F5A0',
  user: '#F5FFB7',
};

function fnv1a32(input) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = (hash + (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24)) >>> 0;
  }
  return hash >>> 0;
}

export function getUsernameColorIndex(username, preferredIndex = null) {
  if (
    typeof preferredIndex === 'number' &&
    preferredIndex >= 0 &&
    preferredIndex < USERNAME_PALETTE.length
  ) {
    return preferredIndex;
  }
  const norm = String(username || '').trim().toLowerCase();
  if (!norm) return 5;
  return fnv1a32(norm) % USERNAME_PALETTE.length;
}

export function getUsernameColorHex(username, preferredIndex = null) {
  return USERNAME_PALETTE[getUsernameColorIndex(username, preferredIndex)] || USERNAME_PALETTE[0];
}

export function getRoleMeta(role) {
  const r = String(role || 'user').toLowerCase();
  if (r === 'admin') return { label: 'Drip Warden', short: 'Warden', color: ROLE_COLORS.admin };
  if (r === 'mod') return { label: 'Drip Guardian', short: 'Guardian', color: ROLE_COLORS.mod };
  if (r === 'drip_nomad') return { label: 'Drip Nomad', short: 'Nomad', color: ROLE_COLORS.drip_nomad };
  return { label: 'Driplet', short: 'Driplet', color: ROLE_COLORS.user };
}

const MOOD_GRADIENTS = {
  chillin: 'linear-gradient(120deg, #4dd0ff, #34e1ff, #8ed5ff)',
  vibing: 'linear-gradient(120deg, #ff5bff, #d63dff)',
  drippy: 'linear-gradient(120deg, #4dd0ff, #ff34f5)',
  weird: 'linear-gradient(120deg, #fdff75, #ff75a8)',
  building: 'linear-gradient(120deg, #f5a623, #34ecff)',
  'lost-in-the-sauce': 'linear-gradient(120deg, #ff5c33, #ffbb4c)',
  'on-fire': 'linear-gradient(120deg, #ff8f00, #ff1744)',
  creative: 'linear-gradient(120deg, #b76ba3, #6d7df8)',
  flow: 'linear-gradient(120deg, #27c4ff, #1c1cff)',
  sparkly: 'linear-gradient(120deg, #ffd54f, #e040fb)',
  'night-mood': 'linear-gradient(120deg, #1f4bff, #6b1dd1)',
  rainbow: 'linear-gradient(120deg, #ff34f5, #34e1ff, #f5ffb7)',
  music: 'linear-gradient(120deg, #ff3d81, #6148ff)',
  coffee: 'linear-gradient(120deg, #8d6e63, #ffd89a)',
  blossom: 'linear-gradient(120deg, #ffc5d2, #ff8ed6)',
  butterfly: 'linear-gradient(120deg, #d500f9, #ff6cd6)',
  dizzy: 'linear-gradient(120deg, #ffd966, #ff66d8)',
  determined: 'linear-gradient(120deg, #ff3d00, #ff9100)',
  strong: 'linear-gradient(120deg, #ff6b00, #d400ff)',
  cosmic: 'linear-gradient(120deg, #2c2c54, #6b38ff, #0ff4f4)',
  lightning: 'linear-gradient(120deg, #fff176, #ffd600)',
  neon: 'linear-gradient(120deg, #ff00c8, #00f7ff)',
  liminal: 'linear-gradient(120deg, #5df9c5, #3d32ff)',
  glow: 'linear-gradient(120deg, #f5ffb7, #00f5a0)',
  alive: 'linear-gradient(120deg, #00e676, #1de9b6)',
  happy: 'linear-gradient(120deg, #ffd540, #ff6b24)',
  thinking: 'linear-gradient(120deg, #5b78ff, #29b6f6)',
  cool: 'linear-gradient(120deg, #4dd0e1, #1976d2)',
  moved: 'linear-gradient(120deg, #ff9f80, #ff5da5)',
  tired: 'linear-gradient(120deg, #b0bec5, #8e9eab)',
  soft: 'linear-gradient(120deg, #ff9ae5, #f5b7c2)',
  silly: 'linear-gradient(120deg, #ff5cf0, #ffab64)',
  dark: 'linear-gradient(120deg, #1f1b24, #4b0082)',
  grateful: 'linear-gradient(120deg, #ffb347, #ffcc33)',
  peaceful: 'linear-gradient(120deg, #80deea, #26c6da)',
  curious: 'linear-gradient(120deg, #ffa726, #42a5f5)',
  dreamy: 'linear-gradient(120deg, #c1b2ff, #f8bbd0)',
  cozy: 'linear-gradient(120deg, #795548, #ffab91)',
  grounded: 'linear-gradient(120deg, #4caf50, #2e7d32)',
  focused: 'linear-gradient(120deg, #2979ff, #3f48cc)',
  hyped: 'linear-gradient(120deg, #ff6f00, #f50057)',
  blessed: 'linear-gradient(120deg, #fbe38d, #c9ff8f)',
  chill: 'linear-gradient(120deg, #4fc3f7, #29b6f6)',
  shy: 'linear-gradient(120deg, #f8bbd0, #f06292)',
  excited: 'linear-gradient(120deg, #ffca28, #ff5252)',
  relaxed: 'linear-gradient(120deg, #9be7ff, #00b0ff)',
  hopeful: 'linear-gradient(120deg, #c9ff8f, #63e6be)',
  love: 'linear-gradient(120deg, #ff6f91, #ffdbac)',
};

const MOOD_ACCENTS = {
  chillin: '#34e1ff',
  vibing: '#d63dff',
  drippy: '#ff34f5',
  weird: '#ff75a8',
  building: '#34ecff',
  'lost-in-the-sauce': '#ff5c33',
  'on-fire': '#ff1744',
  creative: '#6d7df8',
  flow: '#1c1cff',
  sparkly: '#ffd54f',
  'night-mood': '#6b1dd1',
  rainbow: '#ff34f5',
  music: '#6148ff',
  coffee: '#8d6e63',
  blossom: '#ff8ed6',
  butterfly: '#d500f9',
  dizzy: '#ffd966',
  determined: '#ff3d00',
  strong: '#ff6b00',
  cosmic: '#6b38ff',
  lightning: '#ffd600',
  neon: '#00f7ff',
  liminal: '#3d32ff',
  glow: '#f5ffb7',
  alive: '#00e676',
  happy: '#ffd540',
  thinking: '#29b6f6',
  cool: '#1976d2',
  moved: '#ff5da5',
  tired: '#8e9eab',
  soft: '#f5b7c2',
  silly: '#ffab64',
  dark: '#4b0082',
  grateful: '#ffb347',
  peaceful: '#26c6da',
  curious: '#ffa726',
  dreamy: '#f8bbd0',
  cozy: '#ffab91',
  grounded: '#4caf50',
  focused: '#3f48cc',
  hyped: '#f50057',
  blessed: '#c9ff8f',
  chill: '#29b6f6',
  shy: '#f06292',
  excited: '#ff5252',
  relaxed: '#00b0ff',
  hopeful: '#63e6be',
  love: '#ff6f91',
};

const DEFAULT_MOOD_GRADIENT = 'linear-gradient(120deg, rgba(52, 225, 255, 0.85), rgba(255, 52, 245, 0.85))';
const DEFAULT_MOOD_ACCENT = '#34e1ff';

function normalizeMoodKey(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-');
}

export function getMoodTheme(moodText) {
  const key = normalizeMoodKey(moodText);
  if (!key) {
    return { gradient: DEFAULT_MOOD_GRADIENT, accent: DEFAULT_MOOD_ACCENT };
  }
  const gradient = MOOD_GRADIENTS[key];
  const accent = MOOD_ACCENTS[key];
  if (gradient && accent) {
    return { gradient, accent };
  }
  const hueA = fnv1a32(key) % 360;
  const hueB = (hueA + 70) % 360;
  return {
    gradient: `linear-gradient(120deg, hsl(${hueA} 90% 70%), hsl(${hueB} 80% 65%))`,
    accent: `hsl(${hueA} 95% 68%)`,
  };
}
