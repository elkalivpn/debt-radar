import type { TrendSummary } from "../core/trend.js";

const MAX_BAR = 20;

function bar(total: number, maxTotal: number): string {
  if (total <= 0 || maxTotal <= 0) return "";
  const width = Math.max(1, Math.round((total / maxTotal) * MAX_BAR));
  return "\u2588".repeat(width);
}

function arrow(direction: string): string {
  if (direction === "sube") return "\u25b2 sube";
  if (direction === "baja") return "\u25bc baja";
  return "\u25ac estable";
}

export function renderTrend(trend: TrendSummary): string {
  const lines: string[] = [];
  const last = trend.points.length - 1;
  lines.push(`## 📈 Tendencia de deuda técnica (últimos ${trend.points.length} reporte(s))`);
  lines.push("");
  lines.push("| Fecha | CR\u00cdTICO | ALTO | MEDIO | BAJO | Total | Evoluci\u00f3n |");
  lines.push("|---|---|---|---|---|---|---|");
  const maxTotal = Math.max(...trend.points.map((p) => p.total), 0);
  for (const point of trend.points) {
    const t = point.totals;
    lines.push(
      `| ${point.date} | ${t.critical} | ${t.high} | ${t.medium} | ${t.low} | ${point.total} | ${bar(point.total, maxTotal)} |`,
    );
  }
  lines.push("");
  lines.push(
    `- Tendencia de deuda cr\u00edtica (critical+high): ${arrow(trend.criticalTrend)} ` +
      `(${trend.criticalFirst} \u2192 ${trend.criticalLast})`,
  );
  const velocity =
    trend.velocityPerDay === 0
      ? "0 hallazgos/d\u00eda"
      : `${trend.velocityPerDay > 0 ? "+" : ""}${trend.velocityPerDay.toFixed(2)} hallazgos/d\u00eda`;
  lines.push(`- Velocidad de acumulaci\u00f3n: ${velocity}`);
  lines.push(
    trend.velocityPerDay > 0
      ? "- \u26a0\ufe0f La deuda total crece con el tiempo: reserva espacio del sprint para pagarla."
      : trend.velocityPerDay < 0
        ? "- \u2705 La deuda total disminuye: buen ritmo de pago."
        : "- La deuda total se mantiene constante en el periodo analizado.",
  );
  lines.push("");
  lines.push(`Reporte m\u00e1s reciente: ${last >= 0 ? trend.points[last]!.date : "n/d"}`);
  lines.push("");
  return lines.join("\n");
}
