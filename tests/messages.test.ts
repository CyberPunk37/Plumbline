// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import {
  isCheckPageResponse,
  isContentHello,
  isPingResponse,
  isPopupRequest,
} from '../src/shared/messages';

describe('isPopupRequest', () => {
  it('accepts the known requests', () => {
    expect(isPopupRequest({ type: 'popup/ping' })).toBe(true);
    expect(isPopupRequest({ type: 'popup/check-page', tabId: 7 })).toBe(true);
  });

  it.each([
    ['unknown type', { type: 'popup/export' }],
    ['content message', { type: 'content/hello' }],
    ['extra key', { type: 'popup/ping', tabId: 1 }],
    ['missing tab id', { type: 'popup/check-page' }],
    ['negative tab id', { type: 'popup/check-page', tabId: -1 }],
    ['fractional tab id', { type: 'popup/check-page', tabId: 1.5 }],
    ['string tab id', { type: 'popup/check-page', tabId: '1' }],
    ['extra key on check', { type: 'popup/check-page', tabId: 1, file: 'evil.js' }],
    ['null', null],
    ['array', [{ type: 'popup/ping' }]],
  ])('rejects %s', (_name, value) => {
    expect(isPopupRequest(value)).toBe(false);
  });
});

describe('isContentHello', () => {
  it('accepts only the bare hello', () => {
    expect(isContentHello({ type: 'content/hello' })).toBe(true);
    expect(isContentHello({ type: 'content/hello', tabId: 1 })).toBe(false);
    expect(isContentHello({ type: 'popup/ping' })).toBe(false);
    expect(isContentHello(undefined)).toBe(false);
  });
});

describe('response guards', () => {
  it('validates ping responses', () => {
    expect(isPingResponse({ ok: true, version: '0.1.0', ruleCount: 0 })).toBe(true);
    expect(isPingResponse({ ok: true })).toBe(false);
    expect(isPingResponse(undefined)).toBe(false);
  });

  it('validates check-page responses', () => {
    expect(isCheckPageResponse({ ok: true })).toBe(true);
    expect(isCheckPageResponse({ ok: false, reason: 'restricted' })).toBe(true);
    expect(isCheckPageResponse({ ok: false, reason: 'timeout' })).toBe(true);
    expect(isCheckPageResponse({ ok: false, reason: 'other' })).toBe(false);
    expect(isCheckPageResponse(undefined)).toBe(false);
  });
});
