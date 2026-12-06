// SPDX-License-Identifier: GPL-3.0-or-later
import { compareFindings, isFinding } from '../shared/finding';
import { SEVERITIES, type Finding, type FindingModule, type Severity } from '../shared/types';

export const REPORT_SCHEMA_VERSION = 1;

/**
 * How the page was analysed (threat model 4.7.1).
 * - restricted: DOM and Performance API only, under activeTab.
 * - full: the user granted webRequest and host permissions.
 */
export type AnalysisMode = 'restricted' | 'full';

/** Things this scan could not see. Rendered in the "scope and limits" section. */
export type LimitationCode =
  | 'resource-timing-buffer-full'
  | 'frames-not-scanned'
  | 'no-network-observation'
  | 'no-httponly-cookies'
  | 'rule-time-budget-exceeded';

export interface Limitation {
  readonly code: LimitationCode;
  /** Masked, human-readable details, for example hosts of frames that were not scanned. */
  readonly details: readonly string[];
}

export interface ReportScope {
  readonly mode: AnalysisMode;
  readonly permissionsUsed: readonly string[];
  readonly limitations: readonly Limitation[];
}

export interface Report {
  readonly schemaVersion: typeof REPORT_SCHEMA_VERSION;
  readonly module: FindingModule;
  /** ISO 8601 timestamp. */
  readonly generatedAt: string;
  /** Page URL (masked) or a label for the extension audit. */
  readonly target: string;
  readonly scope: ReportScope;
  readonly findings: readonly Finding[];
}

export interface ReportInput {
  readonly module: FindingModule;
  readonly target: string;
  readonly scope: ReportScope;
  readonly findings: readonly unknown[];
  readonly now?: Date;
}

export interface CreateReportResult {
  readonly report: Report;
  /** Number of entries dropped because they did not match the Finding shape. */
  readonly rejected: number;
}

/** Builds a report from untrusted findings: invalid entries are dropped and counted. */
export function createReport(input: ReportInput): CreateReportResult {
  const findings = input.findings.filter(isFinding).sort(compareFindings);
  return {
    report: {
      schemaVersion: REPORT_SCHEMA_VERSION,
      module: input.module,
      generatedAt: (input.now ?? new Date()).toISOString(),
      target: input.target,
      scope: input.scope,
      findings,
    },
    rejected: input.findings.length - findings.length,
  };
}

export type SeverityCounts = Readonly<Record<Severity, number>>;

export function countBySeverity(findings: readonly Finding[]): SeverityCounts {
  const counts: Record<Severity, number> = { high: 0, medium: 0, low: 0, info: 0 };
  for (const finding of findings) counts[finding.severity] += 1;
  return counts;
}

export function groupBySeverity(findings: readonly Finding[]): ReadonlyMap<Severity, Finding[]> {
  const groups = new Map<Severity, Finding[]>(SEVERITIES.map((severity) => [severity, []]));
  for (const finding of findings) groups.get(finding.severity)?.push(finding);
  return groups;
}
