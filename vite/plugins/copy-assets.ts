import { resolve, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { Plugin } from 'vite';

function copyDir(source: string, dest: string) {
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  cpSync(source, dest, { recursive: true });
}

/** Copies Element Vault manifest + component trees into dist/assets/. */
export function copyElementVaultContentPlugin(): Plugin {
  return {
    name: 'element-vault-content-copy',
    apply: 'build',
    closeBundle() {
      const srcAssetsDir = resolve(process.cwd(), 'src/apps/static/pages/assets');
      const distAssetsDir = resolve(process.cwd(), 'dist/assets');
      mkdirSync(distAssetsDir, { recursive: true });

      const manifestSrc = resolve(srcAssetsDir, 'manifest.json');
      if (existsSync(manifestSrc)) {
        cpSync(manifestSrc, resolve(distAssetsDir, 'manifest.json'));
      }

      for (const sub of ['errl-components', 'forum-elements', 'portal-elements']) {
        const srcSub = resolve(srcAssetsDir, sub);
        if (!existsSync(srcSub)) continue;
        copyDir(srcSub, resolve(distAssetsDir, sub));
      }
    },
  };
}

/** Copies the gallery manifest into dist/gallery/. */
export function copyGalleryManifestPlugin(): Plugin {
  return {
    name: 'gallery-manifest-copy',
    apply: 'build',
    closeBundle() {
      const source = resolve(process.cwd(), 'src/apps/static/pages/gallery/manifest.json');
      if (!existsSync(source)) return;
      const destDir = resolve(process.cwd(), 'dist/gallery');
      mkdirSync(destDir, { recursive: true });
      cpSync(source, resolve(destDir, 'manifest.json'));
    },
  };
}

/** Copies src/shared/assets to dist/shared/assets/ and legacy tree to dist/assets/legacy/. */
export function copySharedAssetsPlugin(): Plugin {
  return {
    name: 'shared-assets-copy',
    apply: 'build',
    closeBundle() {
      const sourceDir = resolve(process.cwd(), 'src/shared/assets');
      if (!existsSync(sourceDir)) return;

      // Copy to dist/shared/assets/ (main location for most asset references)
      copyDir(sourceDir, resolve(process.cwd(), 'dist/shared/assets'));

      // Also copy legacy/gallery to dist/assets/legacy/gallery/ for gallery manifest compatibility
      // The gallery manifest uses %BASE_URL%assets/legacy/gallery/recent/...
      const legacySourceDir = resolve(process.cwd(), 'src/shared/assets/legacy');
      if (existsSync(legacySourceDir)) {
        copyDir(legacySourceDir, resolve(process.cwd(), 'dist/assets/legacy'));
      }
    },
  };
}

/** Copies src/shared/styles into dist/shared/styles/. */
export function copySharedStylesPlugin(): Plugin {
  return {
    name: 'shared-styles-copy',
    apply: 'build',
    closeBundle() {
      const sourceDir = resolve(process.cwd(), 'src/shared/styles');
      if (!existsSync(sourceDir)) return;
      copyDir(sourceDir, resolve(process.cwd(), 'dist/shared/styles'));
    },
  };
}

/** Copies public/_redirects into dist/ (Cloudflare Pages routing). */
export function copyRedirectsPlugin(): Plugin {
  return {
    name: 'copy-redirects',
    apply: 'build',
    closeBundle() {
      const redirectsFile = resolve(process.cwd(), 'public/_redirects');
      if (existsSync(redirectsFile)) {
        cpSync(redirectsFile, resolve(process.cwd(), 'dist/_redirects'));
      }
    },
  };
}

/** Copies HTML files loaded in iframes to their final dist locations. */
export function copyIframeHtmlFilesPlugin(): Plugin {
  return {
    name: 'copy-iframe-html-files',
    apply: 'build',
    // Run after reorganizeBuildOutputPlugin by using a later hook
    writeBundle() {
      const distDir = resolve(process.cwd(), 'dist');
      const srcPagesDir = resolve(process.cwd(), 'src/apps/static/pages');

      // Copy HTML files that are loaded in iframes to their final locations
      // These files need to be in the same directories as their index.html files
      const iframeHtmlFiles = [
        { src: resolve(srcPagesDir, 'errl-designer/errl-designer.html'), dest: resolve(distDir, 'errl-designer/errl-designer.html') },
        { src: resolve(srcPagesDir, 'errl-designer/errl-designer.css'), dest: resolve(distDir, 'errl-designer/errl-designer.css') },
        { src: resolve(srcPagesDir, 'errl-designer/errl-designer.js'), dest: resolve(distDir, 'errl-designer/errl-designer.js') },
        { src: resolve(srcPagesDir, 'errl-designer/errl-designer-fx.js'), dest: resolve(distDir, 'errl-designer/errl-designer-fx.js') },
        { src: resolve(srcPagesDir, 'errl-designer/errl-designer-backdrop.js'), dest: resolve(distDir, 'errl-designer/errl-designer-backdrop.js') },
        { src: resolve(srcPagesDir, 'errl-designer/errl-designer-cloud.js'), dest: resolve(distDir, 'errl-designer/errl-designer-cloud.js') },
      ];

      for (const { src, dest } of iframeHtmlFiles) {
        if (existsSync(src)) {
          const destDir = dirname(dest);
          if (!existsSync(destDir)) {
            mkdirSync(destDir, { recursive: true });
          }
          cpSync(src, dest);
        }
      }

      // Stamp content hashes onto errl-designer assets & iframe src to prevent stale caches on deploy
      const hashFile = (filePath: string) =>
        createHash('sha256').update(readFileSync(filePath)).digest('hex').slice(0, 8);

      const designerDistDir = resolve(distDir, 'errl-designer');
      const designerHtmlPath = resolve(designerDistDir, 'errl-designer.html');
      if (existsSync(designerHtmlPath)) {
        let html = readFileSync(designerHtmlPath, 'utf8');
        const assetFiles = [
          'errl-designer.css',
          'errl-designer-fx.js',
          'errl-designer-backdrop.js',
          'errl-designer-cloud.js',
          'errl-designer.js',
        ];
        for (const name of assetFiles) {
          const assetPath = resolve(designerDistDir, name);
          if (!existsSync(assetPath)) continue;
          const v = hashFile(assetPath);
          const escaped = name.replace(/\./g, '\\.');
          html = html.replace(new RegExp(`\\./${escaped}(?:\\?v=[a-f0-9]+)?`, 'g'), `./${name}?v=${v}`);
        }
        writeFileSync(designerHtmlPath, html, 'utf8');

        const htmlHash = hashFile(designerHtmlPath);
        const indexCandidates = [
          resolve(designerDistDir, 'index.html'),
          resolve(distDir, 'apps/static/pages/errl-designer/index.html'),
        ];
        for (const idxPath of indexCandidates) {
          if (!existsSync(idxPath)) continue;
          const idxHtml = readFileSync(idxPath, 'utf8');
          const nextIdx = idxHtml.replace(
            /src="\.\/errl-designer\.html(?:\?v=[a-f0-9]+)?"/g,
            `src="./errl-designer.html?v=${htmlHash}"`,
          );
          if (nextIdx !== idxHtml) {
            writeFileSync(idxPath, nextIdx, 'utf8');
          }
        }
      }
    },
  };
}
