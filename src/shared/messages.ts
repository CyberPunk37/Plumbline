// SPDX-License-Identifier: GPL-3.0-or-later
// Message contract between popup, service worker and content script.
// Every message is validated on receipt: content scripts run next to
// untrusted pages and their messages may be forged (threat model C4).
import { isRecord } from './finding';

export interface PingRequest {
  readonly type: 'popup/ping';
}

export interface CheckPageRequest {
  readonly type: 'popup/check-page';
  readonly tabId: number;
}

export interface ContentHello {
  readonly type: 'content/hello';
}

export type PopupRequest = PingRequest | CheckPageRequest;

export interface PingResponse {
  readonly ok: true;
  readonly version: string;
  readonly ruleCount: number;
}

export type CheckPageFailure = 'restricted' | 'timeout';

export type CheckPageResponse =
  { readonly ok: true } | { readonly ok: false; readonly reason: CheckPageFailure };

function hasOnlyKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

export function isPopupRequest(value: unknown): value is PopupRequest {
  if (!isRecord(value)) return false;
  if (value.type === 'popup/ping') return hasOnlyKeys(value, ['type']);
  if (value.type === 'popup/check-page') {
    return (
      hasOnlyKeys(value, ['type', 'tabId']) &&
      typeof value.tabId === 'number' &&
      Number.isInteger(value.tabId) &&
      value.tabId >= 0
    );
  }
  return false;
}

export function isContentHello(value: unknown): value is ContentHello {
  return isRecord(value) && value.type === 'content/hello' && hasOnlyKeys(value, ['type']);
}

export function isPingResponse(value: unknown): value is PingResponse {
  return (
    isRecord(value) &&
    value.ok === true &&
    typeof value.version === 'string' &&
    typeof value.ruleCount === 'number'
  );
}

export function isCheckPageResponse(value: unknown): value is CheckPageResponse {
  if (!isRecord(value)) return false;
  if (value.ok === true) return true;
  return value.ok === false && (value.reason === 'restricted' || value.reason === 'timeout');
}
