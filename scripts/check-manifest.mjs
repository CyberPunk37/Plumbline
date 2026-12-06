// SPDX-License-Identifier: GPL-3.0-or-later
// Fails when the manifest asks for anything beyond what docs/permissions.md
// allows for the current milestone (threat model P2). To add a permission,
// document it in docs/permissions.md first, then update the lists below in
// the same pull request.
import { readFileSync } from 'node:fs';

const ALLOWED = {
  permissions: ['activeTab', 'scripting', 'storage'],
  optional_permissions: [],
  host_permissions: [],
  optional_host_permissions: [],
};

// Keys that widen access or exposure and must not appear at all.
const FORBIDDEN_KEYS = [
  'content_scripts',
  'web_accessible_resources',
  'declarative_net_request',
  'update_url',
  'sandbox',
];

const manifest = JSON.parse(readFileSync('public/manifest.json', 'utf8'));
const docs = readFileSync('docs/permissions.md', 'utf8');
const errors = [];

for (const [key, allowed] of Object.entries(ALLOWED)) {
  const actual = manifest[key] ?? [];
  for (const permission of actual) {
    if (!allowed.includes(permission)) errors.push(`${key}: "${permission}" is not allowed`);
    if (!docs.includes(`\`${permission}\``)) {
      errors.push(`${key}: "${permission}" is not documented in docs/permissions.md`);
    }
  }
  for (const permission of allowed) {
    if (!actual.includes(permission)) errors.push(`${key}: "${permission}" is missing`);
  }
}

for (const key of FORBIDDEN_KEYS) {
  if (key in manifest) errors.push(`manifest key "${key}" is not allowed`);
}

if (manifest.manifest_version !== 3) errors.push('manifest_version must be 3');
if (manifest.minimum_chrome_version !== '120') errors.push('minimum_chrome_version must be "120"');

const csp = manifest.content_security_policy?.extension_pages ?? '';
const REQUIRED_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "connect-src 'self'",
  "require-trusted-types-for 'script'",
  "trusted-types 'none'",
];
for (const directive of REQUIRED_CSP) {
  if (!csp.includes(directive)) errors.push(`CSP must contain: ${directive}`);
}
if (/unsafe-eval|unsafe-inline|https?:|\*/.test(csp)) {
  errors.push('CSP must not allow eval, inline script or remote sources');
}

// Verified in stage 1: an empty id list closes the external message channel
// to other extensions, and omitting "matches" keeps web pages out.
if (JSON.stringify(manifest.externally_connectable) !== JSON.stringify({ ids: [] })) {
  errors.push('externally_connectable must be exactly { "ids": [] }');
}

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
if (pkg.version !== manifest.version) errors.push('package.json and manifest versions differ');
if (pkg.license !== 'GPL-3.0-or-later')
  errors.push('package.json license must be GPL-3.0-or-later');
if (Object.keys(pkg.dependencies ?? {}).length > 0) {
  errors.push('runtime dependencies are not allowed without review (threat model S1)');
}

if (errors.length > 0) {
  console.error('Manifest check failed:\n' + errors.map((error) => `  - ${error}`).join('\n'));
  process.exit(1);
}
console.log('Manifest check passed.');
