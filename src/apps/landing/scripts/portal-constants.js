/**
 * Canonical constants, storage keys, event names, and fallback defaults for Errl Portal.
 * Single source of truth so landing scripts, Phone modules, and tests never drift.
 */
import repoDefaults from '../config/errl-defaults.json';

/** Keep in sync with scene/portalVersion.ts and boot-shell.js */
export const PORTAL_LAYOUT_VERSION = 3;

export const DEFAULTS_URL = './apps/landing/config/errl-defaults.json';

export const PHONE_PANEL_SIZE_MIN = 1.1;
export const PHONE_PANEL_SIZE_MAX = 1.65;

export const FX_COOKIE_NAME = 'errl_fx_v1';

export const STORAGE_KEYS = Object.freeze({
  SETTINGS: 'errl_portal_settings_v1',
  DEV_UNLOCK: 'errl_dev_unlock_v1',
  KEEP_UNLOCK: 'errl_keep_phone_unlocked_v1',
  ENTERED: 'errl_entered_v1',
  A11Y_COMFORT: 'errl_a11y_comfort_v1',
  PHONE_CUSTOM_RECT: 'errl_phone_custom_rect_v1',
  PHONE_BORDER_FX: 'errl_phone_border_fx_v2',
  MOBILE_SLIDER_LOCK: 'errl_phone_mobile_slider_lock_v1',
  SHOW_DESIGN_NAV: 'errl_portal_show_design_nav',
  DEBUG_FLAGS: 'errl_debug_flags_v1',
  DEBUG_DPR: 'errl_debug_dpr',
  FX_INTENSITY: 'errl_fx_intensity_v1',
  WARP_HANDOFF: 'errl_warp_handoff',
});

export const EVENTS = Object.freeze({
  SCENE_CONTROLS_CHANGED: 'errl:scene-controls-changed',
  SCENE_PREWARM_READY: 'errl:scene-prewarm-ready',
  SCENE_READY: 'errl:scene-ready',
  SCROLL_NAV: 'errl:scroll-nav',
  DEV_PHONE_UNLOCKED: 'errl:dev-phone-unlocked',
  A11Y_CHANGED: 'errl:a11y-changed',
  UI_PREFS_CHANGED: 'errl:ui-prefs-changed',
  SESSION_CHANGED: 'errl:session-changed',
  DESIGN_NAV_VISIBILITY: 'errl-design-nav-visibility',
});

/** Canonical defaults loaded directly from errl-defaults.json (no inline duplication). */
export const BUILTIN_REPO_DEFAULTS = repoDefaults;
