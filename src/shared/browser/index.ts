// SPDX-License-Identifier: GPL-3.0-or-later
// Browser API abstraction layer. This is the only module allowed to touch the
// extension API namespace, so porting to another browser means changing this
// file only. It exposes just what Plumbline uses, and nothing that blocks or
// modifies requests, cookies or other extensions.

/** Keys of the bundled message catalogue; keeps UI strings out of the code. */
export type MessageKey = keyof typeof import('../../../public/_locales/en/messages.json');

export interface MessageSender {
  /** Id of the extension that sent the message. */
  readonly extensionId: string | undefined;
  /** Tab the message came from; undefined for extension pages. */
  readonly tabId: number | undefined;
  readonly frameId: number | undefined;
  readonly url: string | undefined;
}

/** Return a promise to answer the message, or undefined to ignore it. */
export type MessageHandler = (
  message: unknown,
  sender: MessageSender,
) => Promise<unknown> | undefined;

const api = chrome;

export const browserApi = {
  /** This extension's id. */
  extensionId(): string {
    return api.runtime.id;
  },

  /** Absolute URL of a file inside the extension package. */
  packageUrl(path = ''): string {
    return api.runtime.getURL(path);
  },

  version(): string {
    return api.runtime.getManifest().version;
  },

  /** Localised UI string. Falls back to the key so a missing string is visible. */
  t(key: MessageKey, substitutions?: string | string[]): string {
    return api.i18n.getMessage(key, substitutions) || key;
  },

  uiLanguage(): string {
    return api.i18n.getUILanguage();
  },

  sendMessage(message: unknown): Promise<unknown> {
    return api.runtime.sendMessage(message);
  },

  /** Must be called synchronously at the top level of the service worker. */
  onMessage(handler: MessageHandler): void {
    api.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
      const pending = handler(message, {
        extensionId: sender.id,
        tabId: sender.tab?.id,
        frameId: sender.frameId,
        url: sender.url,
      });
      if (pending === undefined) return false;
      pending.then(sendResponse, () => {
        sendResponse(undefined);
      });
      return true;
    });
  },

  /** Id of the active tab in the current window, if any. */
  async activeTabId(): Promise<number | undefined> {
    const [tab] = await api.tabs.query({ active: true, currentWindow: true });
    return tab?.id;
  },

  /**
   * Injects a packaged script into the main frame of a tab, in the isolated
   * world. Requires activeTab (granted when the user opens the popup).
   */
  async injectFile(tabId: number, file: string): Promise<void> {
    await api.scripting.executeScript({ target: { tabId }, files: [file], world: 'ISOLATED' });
  },
} as const;
