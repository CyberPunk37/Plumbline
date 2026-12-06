// SPDX-License-Identifier: GPL-3.0-or-later
import { browserApi, type MessageKey } from '../../shared/browser';
import {
  isCheckPageResponse,
  isPingResponse,
  type CheckPageRequest,
  type PingRequest,
} from '../../shared/messages';
import { localizeDocument } from '../i18n';

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (found === null) throw new Error(`missing element #${id}`);
  return found;
}

function button(id: string): HTMLButtonElement {
  const found = element(id);
  if (!(found instanceof HTMLButtonElement)) throw new Error(`#${id} is not a button`);
  return found;
}

function show(target: HTMLElement, key: MessageKey, state: 'active' | 'ok' | 'error'): void {
  target.textContent = browserApi.t(key);
  target.dataset.state = state;
}

async function start(): Promise<void> {
  const status = element('status');
  const checkButton = button('check-page');
  const request: PingRequest = { type: 'popup/ping' };
  try {
    const response = await browserApi.sendMessage(request);
    if (!isPingResponse(response)) throw new Error('unexpected ping response');
    show(status, 'statusActive', 'active');
    element('version').textContent = browserApi.t('versionLabel', response.version);
    checkButton.disabled = false;
  } catch {
    show(status, 'statusError', 'error');
  }
}

async function checkPage(): Promise<void> {
  const checkButton = button('check-page');
  const result = element('check-result');
  checkButton.disabled = true;
  show(result, 'checkPageRunning', 'ok');
  try {
    const tabId = await browserApi.activeTabId();
    if (tabId === undefined) {
      show(result, 'checkPageNoTab', 'error');
      return;
    }
    const request: CheckPageRequest = { type: 'popup/check-page', tabId };
    const response = await browserApi.sendMessage(request);
    if (!isCheckPageResponse(response)) throw new Error('unexpected check response');
    if (response.ok) show(result, 'checkPageOk', 'ok');
    else if (response.reason === 'restricted') show(result, 'checkPageRestricted', 'error');
    else show(result, 'checkPageTimeout', 'error');
  } catch {
    show(result, 'statusError', 'error');
  } finally {
    checkButton.disabled = false;
  }
}

localizeDocument(document);
element('check-page').addEventListener('click', () => void checkPage());
void start();
