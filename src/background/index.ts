// SPDX-License-Identifier: GPL-3.0-or-later
// Service worker: message routing. It can be terminated when idle, so it keeps
// no long-lived state in memory and registers its listener at the top level.
import { loadRules } from '../rules/loader';
import { browserApi, type MessageSender } from '../shared/browser';
import {
  isContentHello,
  isPopupRequest,
  type CheckPageResponse,
  type PingResponse,
} from '../shared/messages';

const CONTENT_SCRIPT = 'content.js';
const HELLO_TIMEOUT_MS = 2000;

/** Tabs waiting for their content script to report in. Lives only for one check. */
const awaitingHello = new Map<number, () => void>();

function isFromThisExtension(sender: MessageSender): boolean {
  return sender.extensionId === browserApi.extensionId();
}

/**
 * True for our own pages (popup, report), false for content scripts: a content
 * script reports the URL of the web page it runs in, never a packaged page.
 */
function isFromExtensionPage(sender: MessageSender): boolean {
  return isFromThisExtension(sender) && sender.url?.startsWith(browserApi.packageUrl()) === true;
}

function ping(): PingResponse {
  return { ok: true, version: browserApi.version(), ruleCount: loadRules().rules.length };
}

async function checkPage(tabId: number): Promise<CheckPageResponse> {
  const hello = new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => {
      awaitingHello.delete(tabId);
      resolve(false);
    }, HELLO_TIMEOUT_MS);
    awaitingHello.set(tabId, () => {
      clearTimeout(timer);
      awaitingHello.delete(tabId);
      resolve(true);
    });
  });

  try {
    await browserApi.injectFile(tabId, CONTENT_SCRIPT);
  } catch {
    // No access: built-in pages, the Web Store, or activeTab not granted.
    awaitingHello.get(tabId)?.();
    return { ok: false, reason: 'restricted' };
  }
  return (await hello) ? { ok: true } : { ok: false, reason: 'timeout' };
}

browserApi.onMessage((message, sender) => {
  if (!isFromThisExtension(sender)) return undefined;

  if (isContentHello(message)) {
    // Only the main frame of a tab we just injected may report in.
    if (sender.tabId !== undefined && sender.frameId === 0) awaitingHello.get(sender.tabId)?.();
    return undefined;
  }

  // Everything else is a command and is accepted from our own pages only.
  if (!isFromExtensionPage(sender) || !isPopupRequest(message)) return undefined;

  switch (message.type) {
    case 'popup/ping':
      return Promise.resolve(ping());
    case 'popup/check-page':
      return checkPage(message.tabId);
  }
});
