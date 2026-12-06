// SPDX-License-Identifier: GPL-3.0-or-later
// Builds the extension into dist/: main bundle first (it empties dist/),
// then the content script. With --watch, both rebuild on change.
import { build } from 'vite';

const watch = process.argv.includes('--watch') ? {} : null;

await build({ configFile: 'vite.config.ts', build: { watch } });
await build({ configFile: 'vite.content.config.ts', build: { watch } });
