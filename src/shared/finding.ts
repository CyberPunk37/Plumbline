// SPDX-License-Identifier: GPL-3.0-or-later
import {
  CONFIDENCES,
  LOCATION_KINDS,
  MODULES,
  SEVERITIES,
  type Confidence,
  type Finding,
  type Severity,
} from './types';

/** Upper bounds that keep a hostile page from flooding the report (threat model R2). */
export const LIMITS = {
  idLength: 128,
  textLength: 2048,
  listLength: 50,
} as const;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isBoundedString(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= max;
}

function isBoundedStringList(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= LIMITS.listLength &&
    value.every((item) => typeof item === 'string' && item.length <= LIMITS.textLength)
  );
}

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}

/** Runtime check for data that crossed a trust boundary (messages, storage, imports). */
export function isFinding(value: unknown): value is Finding {
  if (!isRecord(value)) return false;
  const location = value.location;
  return (
    isBoundedString(value.id, LIMITS.idLength) &&
    isOneOf(value.module, MODULES) &&
    isOneOf(value.severity, SEVERITIES) &&
    isOneOf(value.confidence, CONFIDENCES) &&
    isRecord(location) &&
    isOneOf(location.kind, LOCATION_KINDS) &&
    isBoundedString(location.value, LIMITS.textLength) &&
    isBoundedStringList(value.evidence) &&
    isBoundedStringList(value.dataExposed) &&
    isBoundedString(value.riskExplanation, LIMITS.textLength) &&
    isBoundedString(value.recommendation, LIMITS.textLength) &&
    isBoundedString(value.ruleId, LIMITS.idLength)
  );
}

const SEVERITY_RANK: Record<Severity, number> = { high: 0, medium: 1, low: 2, info: 3 };
const CONFIDENCE_RANK: Record<Confidence, number> = { confirmed: 0, likely: 1, suspected: 2 };

/** Orders findings by severity, then confidence, then id (stable and deterministic). */
export function compareFindings(a: Finding, b: Finding): number {
  return (
    SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
    CONFIDENCE_RANK[a.confidence] - CONFIDENCE_RANK[b.confidence] ||
    a.id.localeCompare(b.id)
  );
}

/** Anything short of direct observation must be presented as "suspected" in the UI. */
export function isSpeculative(finding: Pick<Finding, 'confidence'>): boolean {
  return finding.confidence !== 'confirmed';
}
