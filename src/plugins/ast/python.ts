import type { AnalysisContext } from "../../core/engine.js";
import type { Finding, Severity } from "../../core/types.js";
import { loadGrammar, createParser } from "../loader.js";
import type { AstPlugin } from "../registry.js";
import {
  collectUnits,
  fingerprintSubtree,
  semanticDuplicationFindings,
  type NodeKinds,
} from "./fingerprint.js";
import type { AstNode } from "./node.js";

const UNIT_TYPES = new Set(["function_definition", "class_definition"]);
const IDENTIFIER_TYPES = new Set(["identifier"]);

const KINDS: NodeKinds = {
  units: UNIT_TYPES,
  identifiers: IDENTIFIER_TYPES,
  literals: new Set(["string"]),
  numbers: new Set(["integer", "float"]),
  skipSubtree: new Set(["comment"]),
};

const GIANT_FUNCTION_NODES_MEDIUM = 150;
const GIANT_FUNCTION_NODES_HIGH = 300;

function giantFunctionFindings(trees: ReadonlyMap<string, AstNode>): Finding[] {
  const findings: Finding[] = [];
  for (const [file, tree] of trees) {
    for (const unit of collectUnits(tree, KINDS)) {
      if (unit.type !== "function_definition") continue;
      const fingerprint = fingerprintSubtree(unit.node, KINDS);
      if (!fingerprint) continue;
      const severity: Severity | null =
        fingerprint.nodeCount >= GIANT_FUNCTION_NODES_HIGH
          ? "high"
          : fingerprint.nodeCount >= GIANT_FUNCTION_NODES_MEDIUM
            ? "medium"
            : null;
      if (!severity) continue;
      findings.push({
        ruleId: "tamano/funcion-gigante",
        title: `Función gigante: ${unit.name || "sin nombre"} (${fingerprint.nodeCount} nodos AST)`,
        severity,
        category: "tamaño",
        file,
        lines: [unit.node.startPosition.row + 1, unit.node.endPosition.row + 1],
        evidence: `${file}: ${unit.name || "función"} acumula ${fingerprint.nodeCount} nodos del AST`,
        whyDebt:
          "Una función con cientos de nodos acumula múltiples responsabilidades y caminos de ejecución. La IA añade ramas nuevas a la función existente en lugar de extraer funciones de un solo propósito.",
        impact:
          "Los tests necesitan cubrir una explosión de combinaciones, cualquier cambio exige comprender toda la función y el riesgo de regresión crece con cada línea añadida.",
        remedy:
          "Identificar las etapas de la función y extraer cada una a funciones nombradas de un solo propósito, empezando por los bloques más autocontenidos, con tests que protejan el comportamiento antes de mover código.",
        effort: "Alto",
      });
    }
  }
  return findings;
}

export async function createPythonPlugin(): Promise<AstPlugin> {
  const grammar = await loadGrammar("tree-sitter-python", "python");
  const parser = await createParser(grammar);
  return {
    id: "ast/python",
    language: "python",
    extensions: ["py"],
    grammar,
    parse: (source) => parser.parse(source).rootNode,
    analyze: (ctx: AnalysisContext, trees: ReadonlyMap<string, AstNode>): Finding[] => {
      const duplication = semanticDuplicationFindings(
        ctx,
        trees,
        KINDS,
        "duplicacion/semantica-python",
      );
      return [...duplication, ...giantFunctionFindings(trees)];
    },
  };
}
