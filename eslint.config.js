// SPDX-License-Identifier: GPL-3.0-or-later
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// HTML sinks that can execute attacker-controlled markup (threat model R1).
const unsafeDomSinks = [
  {
    selector:
      "AssignmentExpression[left.type='MemberExpression'][left.property.name=/^(innerHTML|outerHTML|srcdoc)$/]",
    message: 'Do not assign HTML strings. Build nodes and set textContent (threat model R1).',
  },
  {
    selector:
      "CallExpression[callee.type='MemberExpression'][callee.property.name=/^(insertAdjacentHTML|write|writeln|setHTMLUnsafe|parseFromString|createContextualFragment)$/]",
    message: 'Do not parse or insert HTML strings (threat model R1).',
  },
];

// Chrome APIs that modify, block or open the extension to outside callers (threat model P3, C5).
const mutatingChromeApis = [
  {
    selector: 'MemberExpression[property.name=/^(onMessageExternal|onConnectExternal)$/]',
    message: 'Plumbline accepts no messages from other extensions or web pages (threat model C5).',
  },
  {
    selector: "MemberExpression[property.name='declarativeNetRequest']",
    message: 'Plumbline never blocks or modifies requests.',
  },
  {
    selector:
      "CallExpression[callee.object.property.name='cookies'][callee.property.name=/^(set|remove)$/]",
    message: 'Plumbline only reads cookies.',
  },
  {
    selector:
      "CallExpression[callee.object.property.name='management'][callee.property.name=/^(setEnabled|uninstall|uninstallSelf|launchApp)$/]",
    message: 'Plumbline only reads extension metadata.',
  },
];

// Form field values must never be read by the content script (threat model D6).
const formValueReads = [
  {
    selector:
      'MemberExpression[property.name=/^(value|valueAsNumber|valueAsDate|checked|selectedOptions|selectedIndex|files)$/]',
    message: 'Never read form field values (threat model 4.5.2).',
  },
  {
    selector: "NewExpression[callee.name='FormData']",
    message: 'Never read form field values (threat model 4.5.2).',
  },
];

export default tseslint.config(
  { ignores: ['dist/', 'node_modules/', 'coverage/'] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ['eslint.config.js', 'scripts/*.mjs'] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'off',
      '@typescript-eslint/no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-script-url': 'error',
      'no-proto': 'error',
      eqeqeq: 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  {
    files: ['src/**/*.ts'],
    languageOptions: { globals: globals.browser },
    rules: {
      'no-restricted-globals': [
        'error',
        {
          name: 'chrome',
          message: 'Use the wrapper in src/shared/browser so the code stays portable.',
        },
        {
          name: 'browser',
          message: 'Use the wrapper in src/shared/browser so the code stays portable.',
        },
        { name: 'fetch', message: 'Plumbline makes no network requests (threat model D1).' },
        { name: 'XMLHttpRequest', message: 'Plumbline makes no network requests.' },
        { name: 'WebSocket', message: 'Plumbline makes no network requests.' },
        { name: 'EventSource', message: 'Plumbline makes no network requests.' },
      ],
      'no-restricted-syntax': ['error', ...unsafeDomSinks, ...mutatingChromeApis],
    },
  },
  {
    files: ['src/content/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...unsafeDomSinks,
        ...mutatingChromeApis,
        ...formValueReads,
      ],
    },
  },
  {
    // The only place allowed to touch the extension API namespace.
    files: ['src/shared/browser/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Plumbline makes no network requests (threat model D1).' },
      ],
    },
  },
  {
    files: ['scripts/**/*.mjs', '*.config.ts', 'eslint.config.js', 'tests/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['scripts/**/*.mjs', 'eslint.config.js'],
    ...tseslint.configs.disableTypeChecked,
  },
);
