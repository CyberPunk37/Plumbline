// SPDX-License-Identifier: GPL-3.0-or-later
// UI strings must come from _locales, never from the code.
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(import.meta.dirname, '..');
const localesDir = join(root, 'public/_locales');

interface Entry {
  message?: unknown;
  placeholders?: Record<string, unknown>;
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function catalogue(locale: string): Record<string, Entry> {
  return readJson(join(localesDir, locale, 'messages.json')) as Record<string, Entry>;
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && /\.(ts|html|css)$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name));
}

const locales = readdirSync(localesDir).sort();
const sources = sourceFiles(join(root, 'src')).map((path) => ({
  path,
  text: readFileSync(path, 'utf8'),
}));

describe('locales', () => {
  it('provides Traditional Chinese and English', () => {
    expect(locales).toEqual(['en', 'zh_TW']);
  });

  it('uses the manifest default locale that exists', () => {
    const manifest = readJson(join(root, 'public/manifest.json')) as { default_locale: string };
    expect(locales).toContain(manifest.default_locale);
  });

  it('has the same keys and placeholders in every locale', () => {
    const reference = catalogue('en');
    for (const locale of locales) {
      const messages = catalogue(locale);
      expect(Object.keys(messages).sort(), locale).toEqual(Object.keys(reference).sort());
      for (const [key, entry] of Object.entries(messages)) {
        expect(typeof entry.message, `${locale}:${key}`).toBe('string');
        expect(entry.message, `${locale}:${key}`).not.toBe('');
        expect(Object.keys(entry.placeholders ?? {}), `${locale}:${key}`).toEqual(
          Object.keys(reference[key]?.placeholders ?? {}),
        );
      }
    }
  });
});

describe('source code', () => {
  const keys = new Set(Object.keys(catalogue('en')));

  it('references only message keys that exist', () => {
    const used = new Set<string>();
    for (const { text } of sources) {
      for (const match of text.matchAll(/data-i18n="([^"]+)"/g)) used.add(match[1] ?? '');
      for (const match of text.matchAll(/\bt\(\s*'([^']+)'/g)) used.add(match[1] ?? '');
      for (const match of text.matchAll(/\bshow\(\s*\w+,\s*'([^']+)'/g)) used.add(match[1] ?? '');
    }
    expect(used.size).toBeGreaterThan(0);
    expect([...used].filter((key) => !keys.has(key))).toEqual([]);
  });

  it('uses every message key', () => {
    const manifest = readFileSync(join(root, 'public/manifest.json'), 'utf8');
    const haystack = sources.map(({ text }) => text).join('\n') + manifest;
    const unused = [...keys].filter(
      (key) =>
        !haystack.includes(`'${key}'`) &&
        !haystack.includes(`"${key}"`) &&
        !haystack.includes(`__MSG_${key}__`),
    );
    expect(unused).toEqual([]);
  });

  it('contains no hardcoded CJK text', () => {
    const cjk = /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]/;
    expect(sources.filter(({ text }) => cjk.test(text)).map(({ path }) => path)).toEqual([]);
  });

  it('gives every visible element in extension pages a data-i18n key instead of text', () => {
    for (const { path, text } of sources.filter(({ path }) => path.endsWith('.html'))) {
      const body = text.slice(text.indexOf('<body'));
      const visibleText = body
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<[^>]+>/g, '')
        .trim();
      expect(visibleText, path).toBe('');
    }
  });
});
