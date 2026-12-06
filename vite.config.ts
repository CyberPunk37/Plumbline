// SPDX-License-Identifier: GPL-3.0-or-later
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Main build: service worker (ES module) and extension pages.
// The content script is built separately (vite.content.config.ts) because
// scripting.executeScript({ files }) runs classic scripts, which cannot import.
export default defineConfig({
  root: resolve(import.meta.dirname, 'src'),
  publicDir: resolve(import.meta.dirname, 'public'),
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    // Project rule: never obfuscate. Output stays readable for review.
    minify: false,
    sourcemap: false,
    modulePreload: { polyfill: false },
    target: 'chrome120',
    rolldownOptions: {
      input: {
        background: resolve(import.meta.dirname, 'src/background/index.ts'),
        popup: resolve(import.meta.dirname, 'src/ui/popup/index.html'),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
});
