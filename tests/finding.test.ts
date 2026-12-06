// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { LIMITS, compareFindings, isFinding, isSpeculative } from '../src/shared/finding';
import { makeFinding } from './helpers';

describe('isFinding', () => {
  it('accepts a well-formed finding', () => {
    expect(isFinding(makeFinding())).toBe(true);
  });

  it.each([
    ['null', null],
    ['an array', []],
    ['a string', 'finding'],
    ['unknown module', { ...makeFinding(), module: 'network' }],
    ['unknown severity', { ...makeFinding(), severity: 'critical' }],
    ['unknown confidence', { ...makeFinding(), confidence: 'certain' }],
    ['unknown location kind', { ...makeFinding(), location: { kind: 'path', value: '/x' } }],
    ['missing location', { ...makeFinding(), location: undefined }],
    ['empty id', { ...makeFinding(), id: '' }],
    ['non-string evidence', { ...makeFinding(), evidence: [1] }],
    ['evidence that is not a list', { ...makeFinding(), evidence: 'x' }],
    ['missing recommendation', { ...makeFinding(), recommendation: undefined }],
  ])('rejects %s', (_name, value) => {
    expect(isFinding(value)).toBe(false);
  });

  it('rejects oversized fields so a hostile page cannot flood the report', () => {
    const long = 'x'.repeat(LIMITS.textLength + 1);
    expect(isFinding(makeFinding({ riskExplanation: long }))).toBe(false);
    expect(isFinding(makeFinding({ evidence: [long] }))).toBe(false);
    expect(
      isFinding(makeFinding({ evidence: Array<string>(LIMITS.listLength + 1).fill('e') })),
    ).toBe(false);
    expect(isFinding(makeFinding({ id: 'i'.repeat(LIMITS.idLength + 1) }))).toBe(false);
  });
});

describe('compareFindings', () => {
  it('orders by severity, then confidence, then id', () => {
    const findings = [
      makeFinding({ id: 'c', severity: 'low', confidence: 'confirmed' }),
      makeFinding({ id: 'b', severity: 'high', confidence: 'suspected' }),
      makeFinding({ id: 'a', severity: 'high', confidence: 'confirmed' }),
      makeFinding({ id: 'e', severity: 'info', confidence: 'confirmed' }),
      makeFinding({ id: 'd', severity: 'high', confidence: 'confirmed' }),
    ];
    expect(findings.sort(compareFindings).map((finding) => finding.id)).toEqual([
      'a',
      'd',
      'b',
      'c',
      'e',
    ]);
  });
});

describe('isSpeculative', () => {
  it('is true for anything short of confirmed', () => {
    expect(isSpeculative({ confidence: 'confirmed' })).toBe(false);
    expect(isSpeculative({ confidence: 'likely' })).toBe(true);
    expect(isSpeculative({ confidence: 'suspected' })).toBe(true);
  });
});
