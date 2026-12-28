/**
 * Ongoing Errl Ecosystem Changelog (Portal + Forum).
 *
 * Maintenance convention:
 * - Prepend a short, GitHub-style 1-line entry at the top of `PORTAL_CHANGELOG`
 *   whenever notable Portal or Forum updates ship.
 * - Keep titles concise (commit-headline style, no long paragraphs).
 * - `scope`: 'Portal' | 'Forum' | 'Both'
 */
export const PORTAL_CHANGELOG = [
  { date: 'Dec 27', scope: 'Both', title: 'Add My Forum Photos & cloud Errl Designer library, colored Browse drawer reveals, Themes & UI live FX preview & swatches, centralized Default Profile Tab, Experimental Boombox, safer Google unlink, streamlined Phone Profile Tray & readable mobile/desktop typography' },
  { date: 'Dec 26', scope: 'Portal', title: 'Overhaul Errl Phone: Paint tab rename, Quick Play 5-mode Bubbles & Explore cards, Draft-until-Save revert, Profile tray alerts/updates/docs/admin defaults, full-scene presets, Scroll Orbit across all 5 modes, Dev panel fixes, gentle Avoid Errl toggle/strength & slower 0.45× default bubble rise speed' },
  { date: 'Dec 20', scope: 'Both', title: 'Overhaul signed-out Forum header, drawer & auth flow, add self-serve password reset + Google OAuth username picker, and move Errl\'s Bubble Blitz to Studio with live Forum avatar support' },
  { date: 'Dec 19', scope: 'Portal', title: 'Compact mobile Browse drawer, inline Studio & Forum folds, unified inline Alerts/Messages, theme-aware buttons & mobile Errl Designer layout' },
  { date: 'Dec 19', scope: 'Forum', title: 'Fix mobile header logo/alignment, hero avatar framing, viewport-clamped notifications, CORS alerts API & Portal-matched Browse drawer' },
  { date: 'Dec 19', scope: 'Portal', title: 'Modernize Browse drawer hierarchy: borderless fills, cleaner Forum quick-links & Changelog modal' },
  { date: 'Dec 19', scope: 'Portal', title: 'Forum username colors, mini profile popup & Studio shared-space takeover in Browse' },
  { date: 'Dec 19', scope: 'Portal', title: 'Frosted-glass Browse drawer, mini greeting, slow hover glow & rainbow border' },
  { date: 'Dec 19', scope: 'Forum', title: 'Clamp Notifications popover for zoom/mobile & remove forced scrollbars' },
  { date: 'Dec 19', scope: 'Forum', title: 'Widen Notifications panel & move Feed sort inline with header' },
  { date: 'Dec 19', scope: 'Portal', title: 'Browse scroll lock, left-edge RGB peek tab & Theme Lab access cleanup' },
  { date: 'Dec 19', scope: 'Portal', title: 'Rework Theme Lab UI/FX tabs, Designer contrast/outlines & full-bleed orb' },
  { date: 'Dec 19', scope: 'Forum', title: 'Mobile nav drawer, live Portal FX sync parity & Designer link cards' },
  { date: 'Dec 19', scope: 'Portal', title: 'Designer live preview, Library, Undo/Redo, Fullscreen & Vault role gate' },
  { date: 'Dec 19', scope: 'Portal', title: 'Unify subpage Phone FX backdrop, crisp Errl SVGs & Rising Bubbles cookie sync' },
  { date: 'Dec 19', scope: 'Forum', title: 'Cut Home stats from 29 queries to 1 & match Portal Fresnel Rising Bubbles' },
  { date: 'Dec 19', scope: 'Forum', title: 'Welcome Home hero, global New Post & AvatarCustomizer perf cap' },
  { date: 'Dec 10', scope: 'Portal', title: 'Compact Errl Phone account tray, borderless avatars & simplified header' },
  { date: 'Dec 10', scope: 'Portal', title: 'Two-way Errl/Forum face sync, idle Auto Zen & unified Account Hub' },
  { date: 'Dec 10', scope: 'Forum', title: 'Unified ecosystem auth, D1 query optimization & two-column Library menu' },
  { date: 'Dec 09', scope: 'Portal', title: 'Ecosystem bridge, Zen Mode, PixiJS v7 fixes & WebGL opt-in hardening' },
  { date: 'Dec 05', scope: 'Portal', title: 'Reorganize Studio tools vs reusable resources & modernize Pages CI' },
  { date: 'Apr 22', scope: 'Forum', title: 'Finalize forum wrap-up freeze package' },
  { date: 'Mar 20', scope: 'Forum', title: 'Admin user restore/delete fixes, Spotify embed height & D1 migrations' },
];
