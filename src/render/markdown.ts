import { SEVERITY_ORDER, type DebtRegister, type Finding, type Severity } from "../core/types.js";

const SEVERITY_LABEL: Record<Severity, string> = {
  critical: "CRÍTICO",
  high: "ALTO",
  medium: "MEDIO",
  low: "BAJO",
};

export type RiskLevel = "ALTO" | "MEDIO" | "BAJO";

export function riskLevel(register: DebtRegister): RiskLevel {
  const { critical, high, medium } = register.totals;
  if (critical > 0 || high >= 3) return "ALTO";
  if (high > 0 || medium >= 5) return "MEDIO";
  return "BAJO";
}

function dominantCategory(findings: Finding[]): string {
  const counts = new Map<string, number>();
  for (const finding of findings) {
    counts.set(finding.category, (counts.get(finding.category) ?? 0) + 1);
  }
  let best = "";
  let bestCount = 0;
  for (const [category, count] of counts) {
    if (count > bestCount) {
      best = category;
      bestCount = count;
    }
  }
  return best;
}

function location(finding: Finding): string {
  if (!finding.file) return "—";
  const base = `\`${finding.file}\``;
  return finding.lines ? `${base}:${finding.lines[0]}-${finding.lines[1]}` : base;
}

function renderFinding(finding: Finding, index: number): string[] {
  return [
    `#### ${index + 1}. [${SEVERITY_LABEL[finding.severity]}] ${finding.title}`,
    "",
    `- **Archivo/Ubicación:** ${location(finding)}`,
    `- **Problema:** ${finding.whyDebt}`,
    `- **Evidencia:** ${finding.evidence}`,
    `- **Impacto:** ${finding.impact}`,
    `- **Solución propuesta:** ${finding.remedy}`,
    `- **Esfuerzo estimado:** ${finding.effort}`,
    "",
  ];
}

function renderRoadmap(register: DebtRegister): string[] {
  const lines = ["## 🗺️ Roadmap de Remediación", ""];
  if (register.findings.length === 0) {
    lines.push(
      "Sin deuda detectada por las reglas actuales: mantén el presupuesto de refactor.",
      "",
    );
    return lines;
  }
  const batches = new Map<string, Finding[]>();
  for (const finding of register.findings) {
    const batch = batches.get(finding.category) ?? [];
    batch.push(finding);
    batches.set(finding.category, batch);
  }
  let prNumber = 1;
  for (const [category, batch] of batches) {
    const effort = batch.some((f) => f.effort === "Alto")
      ? "Alto"
      : batch.some((f) => f.effort === "Medio")
        ? "Medio"
        : "Bajo";
    lines.push(`**PR ${prNumber} — ${category}** (${batch.length} hallazgos, esfuerzo ${effort})`);
    lines.push("");
    for (const finding of batch) {
      const where = finding.file ? ` en \`${finding.file}\`` : "";
      lines.push(`- [${SEVERITY_LABEL[finding.severity]}] ${finding.title}${where}`);
    }
    lines.push("");
    prNumber += 1;
  }
  lines.push(
    "Ejecuta los PR en orden de prioridad: cada uno con un objetivo micro, tests que protejan el comportamiento antes de mover código, y sin mezclar refactor con features.",
    "",
  );
  return lines;
}

export function renderMarkdown(register: DebtRegister): string {
  const lines: string[] = [];
  const risk = riskLevel(register);
  const { critical, high, medium, low } = register.totals;
  const total = register.findings.length;
  const dominant = total > 0 ? dominantCategory(register.findings) : "";

  lines.push(`# 📊 Informe de Deuda Técnica — ${register.project}`, "");
  lines.push(`Generado: ${register.analyzedAt}`, "");
  lines.push("## 📊 Resumen Ejecutivo", "");
  lines.push(
    `- Salud general: **riesgo ${risk}** con ${total} hallazgos (críticos: ${critical}, altos: ${high}, medios: ${medium}, bajos: ${low}).`,
  );
  lines.push(
    total > 0
      ? `- La categoría dominante es **${dominant}**: la IA acumuló atajos del mismo tipo y conviene atacarla como lote, no caso por caso.`
      : "- No se detectó deuda con las reglas actuales: buena salud estructural.",
  );
  lines.push(
    total > 0
      ? "- Recomendación inmediata: resolver primero los hallazgos CRÍTICOS/ALTOS del roadmap con refactors quirúrgicos en PRs pequeños."
      : "- Mantén los checks de arquitectura y el presupuesto de deuda en cada sprint.",
  );
  lines.push("");

  lines.push("## 🔍 Hallazgos Críticos", "");
  if (total === 0) {
    lines.push("Sin hallazgos.", "");
  } else {
    const ordered = [...register.findings].sort(
      (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
    );
    for (const finding of ordered) {
      lines.push(...renderFinding(finding, ordered.indexOf(finding)));
    }
  }

  lines.push("## 🧪 Deuda en la Calidad (Tests y Docs)", "");
  const quality = register.findings.filter(
    (finding) => finding.category === "tests" || finding.category === "docs",
  );
  if (quality.length === 0) {
    lines.push(
      "Sin hallazgos de calidad. Aún así, revisa manualmente que cada regla de negocio tenga un test que falle si alguien la rompe.",
      "",
    );
  } else {
    for (const finding of quality) {
      lines.push(...renderFinding(finding, quality.indexOf(finding)));
    }
  }

  lines.push(...renderRoadmap(register));
  return lines.join("\n");
}
