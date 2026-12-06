// SPDX-License-Identifier: GPL-3.0-or-later
// Every source file must carry the SPDX licence identifier near the top.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const IDENTIFIER = 'SPDX-License-Identifier: GPL-3.0-or-later';
const ROOTS = ['src', 'tests', 'scripts'];
const ROOT_FILES = [
  'eslint.config.js',
  'vite.config.ts',
  'vite.content.config.ts',
  'vitest.config.ts',
];
const EXTENSIONS = /\.(ts|js|mjs|css|html)$/;

const files = [
  ...ROOT_FILES,
  ...ROOTS.flatMap((root) =>
    readdirSync(root, { withFileTypes: true, recursive: true })
      .filter((entry) => entry.isFile() && EXTENSIONS.test(entry.name))
      .map((entry) => join(entry.parentPath, entry.name)),
  ),
];

const missing = files.filter(
  (file) => !readFileSync(file, 'utf8').split('\n').slice(0, 3).join('\n').includes(IDENTIFIER),
);

if (missing.length > 0) {
  console.error('Missing SPDX header:\n' + missing.map((file) => `  - ${file}`).join('\n'));
  process.exit(1);
}
console.log(`SPDX check passed (${files.length} files).`);
