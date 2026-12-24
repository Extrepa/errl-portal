import { resolve, dirname } from 'node:path';
import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import type { Plugin } from 'vite';

/**
 * Moves built pages from dist/apps/static/pages (and legacy dist/portal/pages)
 * to root-level dist/ routes, and re-copies landing scripts/styles/config/fx
 * from source so non-bundled files ship verbatim.
 */
export function reorganizeBuildOutputPlugin(): Plugin {
  return {
    name: 'reorganize-build-output',
    apply: 'build',
    closeBundle() {
      const distDir = resolve(process.cwd(), 'dist');
      const appsDir = resolve(distDir, 'apps');

      if (!existsSync(appsDir)) return;

      const moveRecursive = (source: string, dest: string) => {
        if (!existsSync(source)) return;

        const stats = statSync(source);
        if (stats.isDirectory()) {
          if (!existsSync(dest)) {
            mkdirSync(dest, { recursive: true });
          }
          const entries = readdirSync(source);
          for (const entry of entries) {
            moveRecursive(resolve(source, entry), resolve(dest, entry));
          }
          try {
            rmSync(source, { recursive: true, force: true });
          } catch {
            // Ignore errors if directory not empty or already removed
          }
        } else {
          const destParent = dirname(dest);
          if (!existsSync(destParent)) {
            mkdirSync(destParent, { recursive: true });
          }
          if (existsSync(dest)) {
            rmSync(dest, { force: true });
          }
          renameSync(source, dest);
        }
      };

      const pagesSourceDirs = [
        resolve(appsDir, 'static/pages'),
        resolve(distDir, 'portal/pages'),
      ];

      for (const pagesSourceDir of pagesSourceDirs) {
        if (!existsSync(pagesSourceDir)) continue;
        const entries = readdirSync(pagesSourceDir);
        for (const entry of entries) {
          if (entry === 'index.html' && existsSync(resolve(distDir, 'index.html'))) {
            continue;
          }
          moveRecursive(resolve(pagesSourceDir, entry), resolve(distDir, entry));
        }
      }

      // Clean up empty directories
      try {
        rmSync(resolve(appsDir, 'static'), { recursive: true, force: true });
      } catch {
        // Ignore errors
      }
      try {
        rmSync(resolve(distDir, 'portal'), { recursive: true, force: true });
      } catch {
        // Ignore errors
      }

      const srcLandingDir = resolve(process.cwd(), 'src/apps/landing');
      const landingDest = resolve(distDir, 'apps/landing');
      const viteLandingDir = resolve(appsDir, 'landing');
      const viteFxSnapshot = existsSync(resolve(viteLandingDir, 'fx'))
        ? resolve(distDir, '__tmp_vite_fx')
        : null;
      if (viteFxSnapshot) {
        rmSync(viteFxSnapshot, { recursive: true, force: true });
        cpSync(resolve(viteLandingDir, 'fx'), viteFxSnapshot, { recursive: true });
      }

      mkdirSync(landingDest, { recursive: true });
      for (const sub of ['scripts', 'styles', 'config', 'fx'] as const) {
        const source = resolve(srcLandingDir, sub);
        if (!existsSync(source)) continue;
        const dest = resolve(landingDest, sub);
        rmSync(dest, { recursive: true, force: true });
        cpSync(source, dest, {
          recursive: true,
          filter: (srcPath) => {
            if (sub === 'fx' && (srcPath.endsWith('.html') || srcPath.endsWith('.ts'))) return false;
            return true;
          },
        });
      }

      if (viteFxSnapshot && existsSync(viteFxSnapshot)) {
        cpSync(viteFxSnapshot, resolve(landingDest, 'fx'), { recursive: true });
        rmSync(viteFxSnapshot, { recursive: true, force: true });
      }

      const fxMerged = resolve(landingDest, 'fx');
      if (existsSync(fxMerged)) {
        const fxDest = resolve(distDir, 'fx');
        if (!existsSync(fxDest)) {
          mkdirSync(fxDest, { recursive: true });
        }
        cpSync(fxMerged, fxDest, { recursive: true });
      }

      if (existsSync(viteLandingDir) && resolve(viteLandingDir) !== resolve(landingDest)) {
        try {
          rmSync(viteLandingDir, { recursive: true, force: true });
        } catch {
          // Ignore errors
        }
      }

      // Clean up empty apps directory
      try {
        const appsEntries = readdirSync(appsDir);
        if (appsEntries.length === 0) {
          rmSync(appsDir, { recursive: true, force: true });
        }
      } catch {
        // Ignore errors
      }
    },
  };
}
