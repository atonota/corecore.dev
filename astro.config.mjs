// @ts-check
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import { SITE_URL, SITE_BASE } from './src/site.config.mjs';
import folderIndex from './src/integrations/folder-index.mjs';
import { assetFileNames } from './src/lib/asset-names.mjs';

// GitHub Pages project site today: https://atonota.github.io/corecore.dev
// A custom domain later: set SITE_URL and SITE_BASE="" (no code change).
// Addresses have no trailing slash: "/de/produkte" is built as "de/produkte.html".
// OUT_DIR lets the pseudo-localisation build (PSEUDO=1) write to its own folder.
// folderIndex() copies "de.html" to "de/index.html" (and so on) so both address forms work.
export default defineConfig({
  site: SITE_URL,
  base: SITE_BASE || '/',
  trailingSlash: 'never',
  outDir: process.env.OUT_DIR || './dist',
  build: {
    format: 'file',
    inlineStylesheets: 'auto',
  },
  integrations: [folderIndex()],
  vite: {
    build: {
      // Built asset names never contain "..": see src/lib/asset-names.mjs.
      rollupOptions: { output: { assetFileNames } },
    },
    resolve: {
      alias: {
        // Font files are referenced from CSS with these aliases; Vite fingerprints them.
        '@font-outfit': fileURLToPath(new URL('./node_modules/@fontsource-variable/outfit/files', import.meta.url)),
        '@font-mono': fileURLToPath(new URL('./node_modules/@fontsource/jetbrains-mono/files', import.meta.url)),
      },
    },
  },
});
