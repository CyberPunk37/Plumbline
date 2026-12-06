// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import {
  REPORT_SCHEMA_VERSION,
  countBySeverity,
  createReport,
  groupBySeverity,
  type ReportScope,
} from '../src/report/model';
import { makeFinding } from './helpers';

const scope: ReportScope = {
  mode: 'restricted',
  permissionsUsed: ['activeTab', 'scripting'],
  limitations: [{ code: 'no-network-observation', details: [] }],
};

describe('createReport', () => {
  it('keeps the scope, stamps the time and sorts findings', () => {
    const { report, rejected } = createReport({
      module: 'site',
      target: 'https://example.com/',
      scope,
      findings: [
        makeFinding({ id: 'low', severity: 'low' }),
        makeFinding({ id: 'high', severity: 'high' }),
      ],
      now: new Date('2026-12-06T00:00:00Z'),
    });
    expect(rejected).toBe(0);
    expect(report.schemaVersion).toBe(REPORT_SCHEMA_VERSION);
    expect(report.generatedAt).toBe('2026-12-06T00:00:00.000Z');
    expect(report.scope).toEqual(scope);
    expect(report.findings.map((finding) => finding.id)).toEqual(['high', 'low']);
  });

  it('drops and counts entries that are not valid findings', () => {
    const { report, rejected } = createReport({
      module: 'site',
      target: 'https://example.com/',
      scope,
      findings: [makeFinding(), { id: 'forged' }, null, { ...makeFinding(), severity: 'safe' }],
    });
    expect(report.findings).toHaveLength(1);
    expect(rejected).toBe(3);
  });

  it('produces a report with no findings without claiming anything else', () => {
    const { report } = createReport({ module: 'extension', target: 'audit', scope, findings: [] });
    expect(report.findings).toEqual([]);
    expect(Object.keys(report).sort()).toEqual(
      ['findings', 'generatedAt', 'module', 'schemaVersion', 'scope', 'target'].sort(),
    );
  });
});

describe('severity summaries', () => {
  const findings = [
    makeFinding({ id: '1', severity: 'high' }),
    makeFinding({ id: '2', severity: 'high' }),
    makeFinding({ id: '3', severity: 'info' }),
  ];

  it('counts every severity, including zero', () => {
    expect(countBySeverity(findings)).toEqual({ high: 2, medium: 0, low: 0, info: 1 });
  });

  it('groups in severity order', () => {
    const groups = groupBySeverity(findings);
    expect([...groups.keys()]).toEqual(['high', 'medium', 'low', 'info']);
    expect(groups.get('high')?.map((finding) => finding.id)).toEqual(['1', '2']);
    expect(groups.get('medium')).toEqual([]);
  });
});
