// SPDX-License-Identifier: GPL-3.0-or-later
import { browserApi, type MessageKey } from '../shared/browser';

/**
 * Fills every element that has a data-i18n attribute with its localised text.
 * Text is set with textContent, never parsed as HTML.
 */
export function localizeDocument(root: Document): void {
  root.documentElement.lang = browserApi.uiLanguage();
  for (const element of root.querySelectorAll<HTMLElement>('[data-i18n]')) {
    const key = element.dataset.i18n;
    if (key !== undefined) element.textContent = browserApi.t(key as MessageKey);
  }
}
