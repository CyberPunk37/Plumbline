// SPDX-License-Identifier: GPL-3.0-or-later
// Content script, injected on demand into the isolated world. It observes
// only: it never changes the page and never reads form field values.
// Stage 1 does no scanning yet; it reports in so the pipeline can be verified.
import { browserApi } from '../shared/browser';
import type { ContentHello } from '../shared/messages';

const hello: ContentHello = { type: 'content/hello' };

browserApi.sendMessage(hello).catch(() => {
  // The service worker may be restarting; the popup reports the timeout.
});
