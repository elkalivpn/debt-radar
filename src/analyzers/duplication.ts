import { createHash } from "node:crypto";

import type { Analyzer } from "../core/engine.js";
import type { Finding } from "../core/types.js";

export const WINDOW = 6;
export const MAX_FINDINGS = 20;

function normalize(line: string): string {
  const trimmed = line.trim();
  if (trimmed.length < 4) return "";
  if (/^(\/\/|#|\*|\/\*|<!--|;)/.test(trimmed)) return "";
  if (!/[A-Za-z0-9_$]/.test(trimmed)) return "";
  return trimmed;
}

interface Occurrence {
  file: string;
  line: number;
}

export const duplicationAnalyzer: Analyzer = {
  id: "duplicacion/masiva",
  category: "duplicación",
  run(ctx) {
    const windows = new Map<string, Occurrence[]>();
    for (const file of ctx.files) {
      const substantive: Array<{ line: number; text: string }> = [];
      file.lines.forEach((raw, index) => {
        const normalized = normalize(raw);
        if (normalized !== "") substantive.push({ line: index + 1, text: normalized });
      });
      for (let i = 0; i + WINDOW <= substantive.length; i++) {
        const block = substantive.slice(i, i + WINDOW).map((entry) => entry.text);
        const key = createHash("sha1").update(block.join("\n")).digest("hex");
        const occurrences = windows.get(key);
        if (occurrences) {
          occurrences.push({ file: file.path, line: substantive[i]!.line });
        } else {
          windows.set(key, [{ file: file.path, line: substantive[i]!.line }]);
        }
      }
    }

    const accepted: Array<{ occurrences: Occurrence[]; sample: string[] }> = [];
    const lastAcceptedLine = new Map<string, number>();
    const candidates = [...windows.entries()].sort((a, b) => b[1].length - a[1].length);
    for (const [, occurrences] of candidates) {
      if (occurrences.length < 2) continue;
      const overlaps = occurrences.some((occ) => {
        const last = lastAcceptedLine.get(occ.file);
        return last !== undefined && Math.abs(occ.line - last) < WINDOW;
      });
      if (overlaps) continue;
      accepted.push({ occurrences, sample: [] });
      for (const occ of occurrences) {
        lastAcceptedLine.set(occ.file, occ.line);
      }
    }

    return accepted.slice(0, MAX_FINDINGS).map<Finding>(({ occurrences }) => {
      const first = occurrences[0]!;
      const copies = occurrences.length;
      const others = occurrences
        .slice(1, 4)
        .map((occ) => `${occ.file}:${occ.line}`)
        .join(", ");
      return {
        ruleId: "duplicacion/masiva",
        title: `Bloque de ${WINDOW} líneas duplicado en ${copies} ubicaciones`,
        severity: copies >= 4 ? "high" : "medium",
        category: "duplicación",
        file: first.file,
        lines: [first.line, first.line + WINDOW - 1],
        evidence:
          copies > 4
            ? `También en ${others} y ${copies - 4} ubicaciones más`
            : `También en: ${others}`,
        whyDebt:
          "La IA tiende a regenerar la misma lógica en varios archivos en lugar de reutilizarla. Cada copia es un punto donde un bugfix futuro debe aplicarse N veces: si se corrige una, las demás quedan inconsistentes.",
        impact:
          "Cada nueva feature debe tocar varias copias, los bugs reaparecen en módulos 'ya corregidos' y los refactors pequeños abren regresiones inesperadas.",
        remedy:
          "Extraer el bloque a un único módulo compartido y reemplazar las copias por importaciones. Un PR por bloque: extraer helper, migrar usos, correr tests.",
        effort: "Medio",
      };
    });
  },
};
