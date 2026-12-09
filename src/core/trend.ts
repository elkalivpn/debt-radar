import type { DebtRegister, Severity } from "./types.js";

export interface TrendPoint {
  date: string;
  totals: Record<Severity, number>;
  total: number;
}

export type TrendDirection = "sube" | "baja" | "estable";

export interface TrendSummary {
  points: TrendPoint[];
  criticalFirst: number;
  criticalLast: number;
  criticalTrend: TrendDirection;
  velocityPerDay: number;
}

export function computeTrend(registers: DebtRegister[]): TrendSummary {
  const points = registers.map((register) => ({
    date: register.analyzedAt.slice(0, 10),
    totals: register.totals,
    total: Object.values(register.totals).reduce((acc, n) => acc + n, 0),
  }));
  const first = points[0];
  const last = points[points.length - 1] ?? first;
  const criticalOf = (point: TrendPoint | undefined): number =>
    point ? point.totals.critical + point.totals.high : 0;
  const criticalFirst = criticalOf(first);
  const criticalLast = criticalOf(last);
  const criticalTrend: TrendDirection =
    criticalLast > criticalFirst ? "sube" : criticalLast < criticalFirst ? "baja" : "estable";
  const firstMs = first ? Date.parse(registers[0]!.analyzedAt) : Number.NaN;
  const lastMs = Date.parse(registers[registers.length - 1]!.analyzedAt);
  const days = Number.isFinite(firstMs) ? Math.max((lastMs - firstMs) / 86_400_000, 0) : 0;
  const delta = last && first ? last.total - first.total : 0;
  const velocityPerDay = days > 0 ? delta / days : 0;
  return { points, criticalFirst, criticalLast, criticalTrend, velocityPerDay };
}
