import type { Analyzer } from "../core/engine.js";
import type { Finding, Severity } from "../core/types.js";
import { CODE_EXTENSIONS } from "../utils/extensions.js";

export const THRESHOLDS: Array<{ min: number; severity: Severity }> = [
  { min: 1000, severity: "critical" },
  { min: 700, severity: "high" },
  { min: 400, severity: "medium" },
];

export const fileSizeAnalyzer: Analyzer = {
  id: "tamano/archivo-gigante",
  category: "tamaño",
  run(ctx) {
    const findings: Finding[] = [];
    for (const file of ctx.files) {
      const ext = file.path.split(".").pop()?.toLowerCase() ?? "";
      if (!CODE_EXTENSIONS.has(ext)) continue;
      const lineCount = file.lines.length;
      const threshold = THRESHOLDS.find((t) => lineCount >= t.min);
      if (!threshold) continue;
      findings.push({
        ruleId: "tamano/archivo-gigante",
        title: `Archivo de ${lineCount} líneas`,
        severity: threshold.severity,
        category: "tamaño",
        file: file.path,
        evidence: `${file.path} tiene ${lineCount} líneas`,
        whyDebt:
          "Los agentes de IA añaden lógica nueva al archivo que ya 'conocen' en lugar de crear módulos con una sola responsabilidad. Un archivo que crece sin límite es señal de que las responsabilidades nunca se separaron.",
        impact:
          "Cambios en ese archivo son nerviosos, los conflictos de merge se multiplican, las herramientas (tests, revisión, diffs) se vuelven lentas y nadie comprende el sistema completo.",
        remedy:
          "Identificar las responsabilidades del archivo, extraer cada una a su propio módulo empezando por la más autocontenida, y añadir tests que protejan el comportamiento antes de mover código.",
        effort: "Alto",
      });
    }
    return findings;
  },
};
