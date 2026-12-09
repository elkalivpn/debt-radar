import type { Analyzer } from "../core/engine.js";
import type { Finding, Severity } from "../core/types.js";

export const MEDIUM_THRESHOLD = 5;
export const HIGH_THRESHOLD = 15;

const TODO_RE = /\b(TODO|FIXME|HACK|XXX)\b/;

export const todoDensityAnalyzer: Analyzer = {
  id: "mantenimiento/todo-acumulado",
  category: "mantenimiento",
  run(ctx) {
    const findings: Finding[] = [];
    for (const file of ctx.files) {
      const matches = file.lines
        .map((line, index) => (TODO_RE.test(line) ? index + 1 : 0))
        .filter((lineNumber) => lineNumber > 0);
      if (matches.length < MEDIUM_THRESHOLD) continue;
      const severity: Severity = matches.length >= HIGH_THRESHOLD ? "high" : "medium";
      findings.push({
        ruleId: "mantenimiento/todo-acumulado",
        title: `${matches.length} marcadores TODO/FIXME en un archivo`,
        severity,
        category: "mantenimiento",
        file: file.path,
        evidence: `Primeras líneas: ${matches.slice(0, 5).join(", ")}`,
        whyDebt:
          "Los agentes de IA dejan TODO/FIXME como promesas de trabajo futuro que nadie registra en un backlog. Cada marcador es una decisión pendiente que hoy vive solo en el código.",
        impact:
          "La intención original se pierde, los marcadores caducan y se convierten en código muerto o en bugs latentes que nadie planifica resolver.",
        remedy:
          "Convertir cada marcador en un issue con contexto, eliminar los obsoletos y añadir una regla de CI que falle si se introduce un TODO sin issue asociado.",
        effort: "Bajo",
      });
    }
    return findings;
  },
};
