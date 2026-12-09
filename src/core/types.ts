export type Severity = "critical" | "high" | "medium" | "low";

export type Effort = "Bajo" | "Medio" | "Alto";

export interface Finding {
  ruleId: string;
  title: string;
  severity: Severity;
  category: string;
  file?: string;
  lines?: [number, number];
  evidence: string;
  whyDebt: string;
  impact: string;
  remedy: string;
  effort: Effort;
}

export interface DebtRegister {
  project: string;
  analyzedAt: string;
  totals: Record<Severity, number>;
  findings: Finding[];
}

export const SEVERITY_ORDER: Record<Severity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export function emptyTotals(): Record<Severity, number> {
  return { critical: 0, high: 0, medium: 0, low: 0 };
}
