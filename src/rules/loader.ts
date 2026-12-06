// SPDX-License-Identifier: GPL-3.0-or-later
// Rules ship inside the extension package and are never fetched at runtime
// (threat model G3). This loader validates the bundled rule set and fails
// loudly: a broken rule file must not silently disable detection (G4).
import { isRecord } from '../shared/finding';
import {
  CONFIDENCES,
  MODULES,
  SEVERITIES,
  type Confidence,
  type FindingModule,
  type Severity,
} from '../shared/types';
import bundledRuleSet from './ruleset.json';

export const RULESET_SCHEMA_VERSION = 1;
export const MAX_RULES = 500;
const RULE_ID_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const RULE_KEYS = ['id', 'module', 'severity', 'confidence', 'enabled'];

/** Metadata common to every rule. Matchers are added with the first rules in M2. */
export interface Rule {
  readonly id: string;
  readonly module: FindingModule;
  readonly severity: Severity;
  readonly confidence: Confidence;
  readonly enabled: boolean;
}

export interface RuleSet {
  readonly schemaVersion: typeof RULESET_SCHEMA_VERSION;
  readonly rules: readonly Rule[];
}

export class RuleSetError extends Error {
  override readonly name = 'RuleSetError';
}

function includes(allowed: readonly string[], value: unknown): boolean {
  return typeof value === 'string' && allowed.includes(value);
}

function parseRule(value: unknown, index: number): Rule {
  if (!isRecord(value)) throw new RuleSetError(`rules[${index}] is not an object`);
  const unknownKey = Object.keys(value).find((key) => !RULE_KEYS.includes(key));
  if (unknownKey !== undefined) {
    throw new RuleSetError(`rules[${index}] has unknown key "${unknownKey}"`);
  }
  const { id, module, severity, confidence, enabled } = value;
  if (typeof id !== 'string' || id.length > 64 || !RULE_ID_PATTERN.test(id)) {
    throw new RuleSetError(`rules[${index}].id is invalid`);
  }
  if (!includes(MODULES, module)) throw new RuleSetError(`rule "${id}" has invalid module`);
  if (!includes(SEVERITIES, severity)) throw new RuleSetError(`rule "${id}" has invalid severity`);
  if (!includes(CONFIDENCES, confidence)) {
    throw new RuleSetError(`rule "${id}" has invalid confidence`);
  }
  if (typeof enabled !== 'boolean') throw new RuleSetError(`rule "${id}" has invalid enabled`);
  return {
    id,
    module: module as FindingModule,
    severity: severity as Severity,
    confidence: confidence as Confidence,
    enabled,
  };
}

/** Validates an untrusted value as a rule set. Throws RuleSetError on any problem. */
export function parseRuleSet(value: unknown): RuleSet {
  if (!isRecord(value)) throw new RuleSetError('rule set is not an object');
  if (value.schemaVersion !== RULESET_SCHEMA_VERSION) {
    throw new RuleSetError('unsupported rule set schemaVersion');
  }
  const { rules } = value;
  if (!Array.isArray(rules)) throw new RuleSetError('rules is not an array');
  if (rules.length > MAX_RULES) throw new RuleSetError('too many rules');

  const parsed = rules.map(parseRule);
  const seen = new Set<string>();
  for (const rule of parsed) {
    if (seen.has(rule.id)) throw new RuleSetError(`duplicate rule id "${rule.id}"`);
    seen.add(rule.id);
  }
  return { schemaVersion: RULESET_SCHEMA_VERSION, rules: parsed };
}

/** Loads the rule set bundled with the extension. */
export function loadRules(): RuleSet {
  return parseRuleSet(bundledRuleSet);
}

export function enabledRules(ruleSet: RuleSet, module: FindingModule): Rule[] {
  return ruleSet.rules.filter((rule) => rule.enabled && rule.module === module);
}
