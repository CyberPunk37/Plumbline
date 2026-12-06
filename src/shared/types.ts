// SPDX-License-Identifier: GPL-3.0-or-later
// Report data model shared by every module (see CLAUDE.md).

export const MODULES = ['site', 'extension'] as const;
export type FindingModule = (typeof MODULES)[number];

export const SEVERITIES = ['high', 'medium', 'low', 'info'] as const;
export type Severity = (typeof SEVERITIES)[number];

export const CONFIDENCES = ['confirmed', 'likely', 'suspected'] as const;
export type Confidence = (typeof CONFIDENCES)[number];

export const LOCATION_KINDS = ['url', 'scriptSrc', 'extensionId'] as const;
export type LocationKind = (typeof LOCATION_KINDS)[number];

/** Where the finding was observed: a page URL, a script source, or an extension id. */
export interface FindingLocation {
  readonly kind: LocationKind;
  readonly value: string;
}

export interface Finding {
  readonly id: string;
  readonly module: FindingModule;
  readonly severity: Severity;
  readonly confidence: Confidence;
  readonly location: FindingLocation;
  /** Observed evidence. Must already be masked at the collection side (threat model 4.5.1). */
  readonly evidence: readonly string[];
  /** Kinds of data that may leave the page or browser. */
  readonly dataExposed: readonly string[];
  readonly riskExplanation: string;
  readonly recommendation: string;
  readonly ruleId: string;
}
