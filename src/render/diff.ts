import type { BudgetBreach, DiffResult } from "../core/diff.js";
import { SEVERITY_ORDER, type DebtRegister, type Finding, type Severity } from "../core/types.js";

const SEVERITY_LABEL: Record<Severity, string> = {
  critical: "CRÍTICO",
  high: "ALTO",
  medium: "MEDIO",
  low: "BAJO",
};

function location(finding: Finding): string {
  if (!finding.file) return "—";
  const base = `\`${finding.file}\``;
  return finding.lines ? `${base}:${finding.lines[0]}` : base;
}

export function renderDiffMarkdown(
  current: DebtRegister,
  result: DiffResult,
  breaches: BudgetBreach[],
): string {
  const lines: string[] = [];
  const totals = current.totals;
  lines.push(`## 📊 Debt Gate — ${current.project}`, "");
  lines.push(
    `**Deuda nueva:** ${result.newFindings.length} hallazgo(s) · **Deuda resuelta:** ${result.resolvedCount} · **Total en el PR:** ${current.findings.length}`,
    "",
  );

  lines.push("| Severidad | Total | Presupuesto | Estado |", "|---|---|---|---|");
  for (const severity of ["critical", "high", "medium", "low"] as const) {
    const breach = breaches.find((entry) => entry.severity === severity);
    lines.push(
      `| ${SEVERITY_LABEL[severity]} | ${totals[severity]} | ${breach ? breach.max : "—"} | ${breach ? "❌ excedido" : "✅"} |`,
    );
  }
  lines.push("");

  if (result.newFindings.length === 0) {
    lines.push("✅ Sin deuda nueva respecto a la rama base.", "");
  } else {
    lines.push(`### 🔍 Hallazgos nuevos (${result.newFindings.length})`, "");
    const ordered = [...result.newFindings].sort(
      (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
    );
    for (const finding of ordered) {
      lines.push(
        `- **[${SEVERITY_LABEL[finding.severity]}]** ${finding.title} — ${location(finding)}`,
        `  - Impacto: ${finding.impact}`,
        `  - Solución: ${finding.remedy}`,
      );
    }
    lines.push("");
  }

  if (breaches.length > 0) {
    lines.push(
      "### 🚫 Presupuesto de deuda excedido",
      "",
      ...breaches.map(
        (breach) =>
          `- ${SEVERITY_LABEL[breach.severity]}: ${breach.count} hallazgos (presupuesto: ${breach.max})`,
      ),
      "",
      "El gate falla hasta que se pague la deuda o se ajuste el presupuesto en `debt-radar.config.json`.",
      "",
    );
  }

  return lines.join("\n");
}
