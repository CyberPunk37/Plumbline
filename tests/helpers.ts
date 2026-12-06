// SPDX-License-Identifier: GPL-3.0-or-later
import type { Finding } from '../src/shared/types';

export function makeFinding(overrides: Partial<Finding> = {}): Finding {
  return {
    id: 'f-1',
    module: 'site',
    severity: 'medium',
    confidence: 'likely',
    location: { kind: 'url', value: 'https://example.com/' },
    evidence: ['<script src="https://tracker.invalid/t.js">'],
    dataExposed: ['page URL'],
    riskExplanation: 'A third-party script is loaded.',
    recommendation: 'Review whether the script is needed.',
    ruleId: 'third-party-script',
    ...overrides,
  };
}
