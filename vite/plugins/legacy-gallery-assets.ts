import { resolve } from 'node:path';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname } from 'node:path';
import type { Plugin } from 'vite';

const LEGACY_ASSET_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

/** Serves gallery images under /assets/legacy/ from src/shared/assets/legacy in dev. */
export function legacyGalleryAssetsPlugin(): Plugin {
  return {
    name: 'legacy-gallery-assets',
    configureServer(server) {
      const legacyRoot = resolve(process.cwd(), 'src/shared/assets/legacy');
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0] ?? '';
        if (!url.startsWith('/assets/legacy/')) return next();
        const rel = decodeURIComponent(url.slice('/assets/legacy/'.length));
        const filePath = resolve(legacyRoot, rel);
        if (!filePath.startsWith(legacyRoot) || !existsSync(filePath) || !statSync(filePath).isFile()) {
          return next();
        }
        try {
          const ext = extname(filePath).toLowerCase();
          res.setHeader('Content-Type', LEGACY_ASSET_MIME[ext] ?? 'application/octet-stream');
          res.end(readFileSync(filePath));
        } catch {
          next();
        }
      });
    },
  };
}
