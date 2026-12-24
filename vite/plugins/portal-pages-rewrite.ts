import type { Plugin } from 'vite';

function redirectRetiredCustomizers(req: { url?: string; method?: string }, res: { statusCode: number; setHeader: (k: string, v: string) => void; end: () => void }): boolean {
  if (!req.url || req.method !== 'GET') return false;
  const pathOnly = req.url.split('?')[0] ?? '';
  if (pathOnly === '/studio/svg-colorer' || pathOnly.startsWith('/studio/svg-colorer/') || pathOnly === '/pin-designer' || pathOnly.startsWith('/pin-designer/')) {
    res.statusCode = 301;
    res.setHeader('Location', '/errl-designer/');
    res.end();
    return true;
  }
  if (pathOnly === '/pin-designer-face-only' || pathOnly.startsWith('/pin-designer-face-only/')) {
    res.statusCode = 301;
    res.setHeader('Location', '/errl-designer/?mode=face');
    res.end();
    return true;
  }
  return false;
}

/** Dev rewrites: root-level portal pages -> src/apps/static/pages/, retired customizers -> /errl-designer/. */
export function portalPagesRewritePlugin(): Plugin {
  return {
    name: 'errl-portal-pages-rewrite',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url && req.method === 'GET') {
          const pathOnly = req.url.split('?')[0] ?? '';
          // Gallery images live under src/shared/assets/legacy (handled by legacyGalleryAssetsPlugin)
          if (pathOnly.startsWith('/assets/legacy/')) {
            return next();
          }
          // Rewrite /fx/hue-examples.html to landing fx location in dev mode
          if (pathOnly === '/fx/hue-examples.html') {
            req.url = `/apps/landing${req.url}`;
            return next();
          }
          // Retired customizers -> unified Errl Designer
          if (redirectRetiredCustomizers(req, res)) return;
          // Rewrite root-level portal pages to source location
          // Match paths like /about/, /gallery/, /assets/errl-head-coin/, etc.
          if (req.url.match(/^\/(about|forum|gallery|assets|studio|design|errl-designer|fx)(\/|$)/)) {
            req.url = `/apps/static/pages${req.url}`;
          }
        }
        next();
      });
    },
    configurePreviewServer(server) {
      // Mirror Cloudflare Pages _redirects for retired customizers in local preview
      server.middlewares.use((req, res, next) => {
        if (redirectRetiredCustomizers(req, res)) return;
        next();
      });
    },
  };
}
