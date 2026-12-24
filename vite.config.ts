import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { legacyGalleryAssetsPlugin } from './vite/plugins/legacy-gallery-assets';
import { portalPagesRewritePlugin } from './vite/plugins/portal-pages-rewrite';
import {
  copyElementVaultContentPlugin,
  copyGalleryManifestPlugin,
  copyIframeHtmlFilesPlugin,
  copyRedirectsPlugin,
  copySharedAssetsPlugin,
  copySharedStylesPlugin,
} from './vite/plugins/copy-assets';
import { replaceBaseUrlPlugin } from './vite/plugins/replace-base-url';
import { reorganizeBuildOutputPlugin } from './vite/plugins/reorganize-build-output';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Vite multi-page build rooted at src/
export default defineConfig(({ command }) => ({
  root: 'src',
  // Repo-root `public/` (legacy bootstrap, config JSON). Default with root: 'src' would be src/public.
  publicDir: resolve(__dirname, 'public'),
  plugins: [
    react(),
    legacyGalleryAssetsPlugin(),
    portalPagesRewritePlugin(),
    copySharedAssetsPlugin(),
    copyGalleryManifestPlugin(),
    copySharedStylesPlugin(),
    copyRedirectsPlugin(),
    replaceBaseUrlPlugin(),
    reorganizeBuildOutputPlugin(),
    copyElementVaultContentPlugin(),
    copyIframeHtmlFilesPlugin(),
  ],
  // Use root base path for custom domain (errl.wtf)
  base: '/',
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      '@assets': resolve(__dirname, 'src/shared/assets'),
      '@shared': resolve(__dirname, 'src/shared'),
    },
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: ['react', 'react-dom'],
  },
  build: {
    outDir: resolve(process.cwd(), 'dist'),
    emptyOutDir: true,
    // Transpile optional chaining / nullish coalescing for Safari < 13 (iOS 10.3–12 still use type=module).
    target: 'safari12',
    rollupOptions: {
      input: {
        main: resolve(process.cwd(), 'src/index.html'),
        // Portal pages at root level - remove portal/pages/ prefix
        'index': resolve(process.cwd(), 'src/apps/static/pages/index.html'),
        'about/index': resolve(process.cwd(), 'src/apps/static/pages/about/index.html'),
        'about/between-the-glow/index': resolve(process.cwd(), 'src/apps/static/pages/about/between-the-glow/index.html'),
        'about/meaningful-object/index': resolve(process.cwd(), 'src/apps/static/pages/about/meaningful-object/index.html'),
        'forum/index': resolve(process.cwd(), 'src/apps/static/pages/forum/index.html'),
        'gallery/index': resolve(process.cwd(), 'src/apps/static/pages/gallery/index.html'),
        'assets/index': resolve(process.cwd(), 'src/apps/static/pages/assets/index.html'),
        'assets/errl-head-coin-v4/index': resolve(process.cwd(), 'src/apps/static/pages/assets/errl-head-coin-v4/index.html'),
        'assets/errl-face-popout/index': resolve(process.cwd(), 'src/apps/static/pages/assets/errl-face-popout/index.html'),
        'assets/walking-errl/index': resolve(process.cwd(), 'src/apps/static/pages/assets/walking-errl/index.html'),
        'assets/errl-shatter-loader/index': resolve(process.cwd(), 'src/apps/static/pages/assets/errl-shatter-loader/index.html'),
        'design/index': resolve(process.cwd(), 'src/apps/static/pages/design/index.html'),
        'studio/index': resolve(process.cwd(), 'src/apps/static/pages/studio/index.html'),
        'studio/pin-widget/ErrlPin.Widget/designer': resolve(process.cwd(), 'src/apps/static/pages/studio/pin-widget/ErrlPin.Widget/designer.html'),
        'studio/limewire-simulator/index': resolve(process.cwd(), 'src/apps/static/pages/studio/limewire-simulator/index.html'),
        'studio/bubble-blitz/index': resolve(process.cwd(), 'src/apps/static/pages/studio/bubble-blitz/index.html'),
        'errl-designer/index': resolve(process.cwd(), 'src/apps/static/pages/errl-designer/index.html'),
        'fx/hue-examples': resolve(process.cwd(), 'src/apps/landing/fx/hue-examples.html'),
      },
    },
  },
}));
