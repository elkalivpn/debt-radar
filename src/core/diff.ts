import { SEVERITY_ORDER, type DebtRegister, type Finding, type Severity } from "./types.js";

export function findingKey(finding: Finding): string {
  return `${finding.ruleId}|${finding.file ?? ""}|${finding.title}`;
}

export interface DiffResult {
  newFindings: Finding[];
  resolvedCount: number;
}

export function diffRegisters(baseline: DebtRegister, current: DebtRegister): DiffResult {
  const baselineKeys = new Set(baseline.findings.map(findingKey));
  const currentKeys = new Set(current.findings.map(findingKey));
  return {
    newFindings: current.findings.filter((finding) => !baselineKeys.has(findingKey(finding))),
    resolvedCount: baseline.findings.filter((finding) => !currentKeys.has(findingKey(finding)))
      .length,
  };
}

export interface Budget {
  critical: number;
  high: number;
  medium: number;
  low: number;
}

const SEVERITIES: readonly Severity[] = ["critical", "high", "medium", "low"];

export function parseBudget(config: unknown): Budget | null {
  if (typeof config !== "object" || config === null) return null;
  const budget = (config as { budget?: unknown }).budget;
  if (typeof budget !== "object" || budget === null) return null;
  const parsed = {} as Record<Severity, number>;
  for (const severity of SEVERITIES) {
    const value = (budget as Record<string, unknown>)[severity];
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) return null;
    parsed[severity] = value;
  }
  return parsed;
}

export interface BudgetBreach {
  severity: Severity;
  count: number;
  max: number;
}

export function budgetBreaches(totals: Record<Severity, number>, budget: Budget): BudgetBreach[] {
  return SEVERITIES.filter((severity) => totals[severity] > budget[severity]).map((severity) => ({
    severity,
    count: totals[severity],
    max: budget[severity],
  }));
}

export function hasFindingAtLeast(findings: Finding[], severity: Severity): boolean {
  const limit = SEVERITY_ORDER[severity];
  return findings.some((finding) => SEVERITY_ORDER[finding.severity] <= limit);
}
