// SPDX-License-Identifier: GPL-3.0-or-later
// Scans the built extension for things the project forbids: dynamic code
// execution, remote URLs, and files or permissions that should not ship
// (threat model D1, S4). Run after `npm run build`.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
const REQUIRED = [
  'manifest.json',
  'background.js',
  'content.js',
  'ui/popup/index.html',
  '_locales/zh_TW/messages.json',
  '_locales/en/messages.json',
];
const FORBIDDEN_CODE = [
  [/\beval\s*\(/, 'eval()'],
  [/\bnew\s+Function\b/, 'new Function'],
  [/\bimportScripts\s*\(/, 'importScripts()'],
  [/\bimport\s*\(\s*["'`]https?:/, 'remote dynamic import'],
];
const URL_PATTERN = /\b(?:https?|wss?|ftp):\/\/[^\s"'`<>)]+/g;
// No remote URL is expected in the output. Add an entry only with a reason.
const ALLOWED_URLS = [];

if (!existsSync(DIST)) {
  console.error('dist/ not found. Run `npm run build` first.');
  process.exit(1);
}

const files = readdirSync(DIST, { withFileTypes: true, recursive: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name));
const errors = [];

for (const required of REQUIRED) {
  if (!existsSync(join(DIST, required))) errors.push(`missing ${required}`);
}

for (const file of files) {
  if (file.endsWith('.map')) errors.push(`${file}: source maps are not shipped`);
  if (!/\.(js|html|css|json)$/.test(file)) {
    errors.push(`${file}: unexpected file type in dist/`);
    continue;
  }
  const text = readFileSync(file, 'utf8');
  if (file.endsWith('.js') || file.endsWith('.html')) {
    for (const [pattern, label] of FORBIDDEN_CODE) {
      if (pattern.test(text)) errors.push(`${file}: contains ${label}`);
    }
  }
  for (const url of text.match(URL_PATTERN) ?? []) {
    if (!ALLOWED_URLS.includes(url)) errors.push(`${file}: remote URL ${url}`);
  }
}

const content = existsSync(join(DIST, 'content.js'))
  ? readFileSync(join(DIST, 'content.js'), 'utf8')
  : '';
if (/^\s*(import|export)\s/m.test(content)) {
  errors.push('content.js must be a self-contained classic script');
}

if (errors.length > 0) {
  console.error('dist check failed:\n' + errors.map((error) => `  - ${error}`).join('\n'));
  process.exit(1);
}
console.log(`dist check passed (${files.length} files).`);
