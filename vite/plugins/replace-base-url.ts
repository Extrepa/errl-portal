import { resolve } from 'node:path';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/** Replaces %BASE_URL% with / in built HTML files. */
export function replaceBaseUrlPlugin(): Plugin {
  return {
    name: 'replace-base-url',
    apply: 'build',
    generateBundle(_options, bundle) {
      // Replace %BASE_URL% with / in all HTML files during bundle generation
      for (const fileName in bundle) {
        const chunk = bundle[fileName];
        if (chunk.type === 'asset' && fileName.endsWith('.html') && typeof chunk.source === 'string') {
          chunk.source = chunk.source.replace(/%BASE_URL%/g, '/');
        }
      }
    },
    writeBundle() {
      // Replace %BASE_URL% in all HTML files after write
      const distDir = resolve(process.cwd(), 'dist');
      const replaceInFile = (filePath: string) => {
        if (!existsSync(filePath)) return;
        let content = readFileSync(filePath, 'utf-8');
        if (content.includes('%BASE_URL%')) {
          content = content.replace(/%BASE_URL%/g, '/');
          writeFileSync(filePath, content, 'utf-8');
        }
      };

      // Replace in all HTML files in dist recursively
      const findHtmlFiles = (dir: string) => {
        try {
          const entries = readdirSync(dir);
          for (const entry of entries) {
            const fullPath = resolve(dir, entry);
            try {
              const stats = statSync(fullPath);
              if (stats.isDirectory()) {
                findHtmlFiles(fullPath);
              } else if (entry.endsWith('.html')) {
                replaceInFile(fullPath);
              }
            } catch {
              // Skip files we can't access
            }
          }
        } catch {
          // Skip directories we can't access
        }
      };
      if (existsSync(distDir)) {
        findHtmlFiles(distDir);
      }
    },
  };
}
