// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import {
  MAX_RULES,
  RuleSetError,
  enabledRules,
  loadRules,
  parseRuleSet,
} from '../src/rules/loader';
import schema from '../src/rules/rules.schema.json';
import { CONFIDENCES, MODULES, SEVERITIES } from '../src/shared/types';

const rule = {
  id: 'hidden-iframe',
  module: 'site',
  severity: 'medium',
  confidence: 'suspected',
  enabled: true,
};

describe('loadRules', () => {
  it('loads the bundled rule set, which is empty in stage 1', () => {
    expect(loadRules()).toEqual({ schemaVersion: 1, rules: [] });
  });
});

describe('parseRuleSet', () => {
  it('accepts a valid rule set', () => {
    expect(parseRuleSet({ schemaVersion: 1, rules: [rule] }).rules).toEqual([rule]);
  });

  it.each([
    ['not an object', 'rules'],
    ['wrong schema version', { schemaVersion: 2, rules: [] }],
    ['rules not an array', { schemaVersion: 1, rules: {} }],
    ['rule not an object', { schemaVersion: 1, rules: ['x'] }],
    ['invalid id', { schemaVersion: 1, rules: [{ ...rule, id: 'Hidden Iframe' }] }],
    ['invalid module', { schemaVersion: 1, rules: [{ ...rule, module: 'network' }] }],
    ['invalid severity', { schemaVersion: 1, rules: [{ ...rule, severity: 'critical' }] }],
    ['invalid confidence', { schemaVersion: 1, rules: [{ ...rule, confidence: 'sure' }] }],
    ['invalid enabled', { schemaVersion: 1, rules: [{ ...rule, enabled: 'yes' }] }],
    ['unknown key', { schemaVersion: 1, rules: [{ ...rule, remoteUrl: 'https://x.invalid' }] }],
    ['duplicate ids', { schemaVersion: 1, rules: [rule, rule] }],
    [
      'too many rules',
      {
        schemaVersion: 1,
        rules: Array.from({ length: MAX_RULES + 1 }, (_, i) => ({ ...rule, id: `r${i}` })),
      },
    ],
  ])('rejects %s', (_name, value) => {
    expect(() => parseRuleSet(value)).toThrow(RuleSetError);
  });
});

describe('enabledRules', () => {
  it('returns only enabled rules of the requested module', () => {
    const ruleSet = parseRuleSet({
      schemaVersion: 1,
      rules: [
        rule,
        { ...rule, id: 'disabled', enabled: false },
        { ...rule, id: 'broad-host-access', module: 'extension' },
      ],
    });
    expect(enabledRules(ruleSet, 'site').map((r) => r.id)).toEqual(['hidden-iframe']);
    expect(enabledRules(ruleSet, 'extension').map((r) => r.id)).toEqual(['broad-host-access']);
  });
});

describe('rules.schema.json', () => {
  it('lists the same enum values as the code', () => {
    const properties = schema.$defs.rule.properties;
    expect(properties.module.enum).toEqual([...MODULES]);
    expect(properties.severity.enum).toEqual([...SEVERITIES]);
    expect(properties.confidence.enum).toEqual([...CONFIDENCES]);
    expect(schema.properties.rules.maxItems).toBe(MAX_RULES);
  });
});
