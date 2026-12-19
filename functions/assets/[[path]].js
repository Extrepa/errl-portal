/**
 * Cloudflare Pages Function — Protects Errl Element Vault files under /assets/
 * so only signed-in Admin or Drip Nomad accounts can access manifest.json and
 * protected Errl mark/component HTML files directly.
 *
 * Non-Vault Vite static bundles (/assets/*.js, *.css, *.svg, *.ttf, etc.) pass straight through.
 */

const PROTECTED_PREFIXES = [
  'manifest.json',
  'forum-elements/',
  'errl-components/',
  'errl-head-coin-v4/',
  'errl-face-popout/',
  'errl-shatter-loader/',
  'walking-errl/',
];

function isProtectedVaultAsset(relPath, searchParams) {
  if (!relPath) return false;
  // Allow portal warp transition iframe embed for walking-errl
  if (relPath === 'walking-errl/index.html' && searchParams.get('embed') === '1') {
    return false;
  }
  return PROTECTED_PREFIXES.some((prefix) => relPath === prefix || relPath.startsWith(prefix));
}

export async function onRequest(context) {
  const { request, next } = context;
  const url = new URL(request.url);
  const relPath = url.pathname.replace(/^\/assets\/?/, '');

  // Let Vite JS/CSS/image bundles and /assets/ landing shell pass through
  if (!isProtectedVaultAsset(relPath, url.searchParams)) {
    return next();
  }

  const cookie = request.headers.get('cookie') || '';
  if (!cookie) {
    return new Response('Forbidden: Admin or Drip Nomad access required.', {
      status: 403,
      headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  try {
    const authRes = await fetch('https://forum.errl.wtf/api/auth/me', {
      method: 'GET',
      headers: {
        cookie,
        accept: 'application/json',
      },
    });
    if (!authRes.ok) {
      return new Response('Forbidden: Admin or Drip Nomad access required.', {
        status: 403,
        headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
    const payload = await authRes.json();
    const role = payload?.user?.role;
    if (role !== 'admin' && role !== 'drip_nomad') {
      return new Response('Forbidden: Admin or Drip Nomad access required.', {
        status: 403,
        headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' },
      });
    }
  } catch {
    return new Response('Forbidden: Unable to verify Vault session.', {
      status: 403,
      headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  const res = await next();
  const headers = new Headers(res.headers);
  headers.set('Cache-Control', 'private, no-store');
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}
