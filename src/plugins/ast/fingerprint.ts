import { createHash } from "node:crypto";

import type { AnalysisContext } from "../../core/engine.js";
import type { Finding } from "../../core/types.js";
import type { AstNode } from "./node.js";

export const MIN_UNIT_NODES = 30;
export const MIN_IDENTIFIERS = 4;
export const MAX_SEMANTIC_FINDINGS = 15;

export interface NodeKinds {
  units: ReadonlySet<string>;
  identifiers: ReadonlySet<string>;
  literals: ReadonlySet<string>;
  numbers: ReadonlySet<string>;
  skipSubtree: ReadonlySet<string>;
}

export interface Unit {
  type: string;
  node: AstNode;
  name: string;
}

export interface UnitFingerprint {
  hash: string;
  nodeCount: number;
  identifierCount: number;
  file: string;
  startLine: number;
  endLine: number;
  name: string;
}

export function declaredName(node: AstNode, kinds: NodeKinds): string {
  for (const child of node.children) {
    if (kinds.identifiers.has(child.type)) return child.text;
  }
  return "";
}

export function collectUnits(root: AstNode, kinds: NodeKinds): Unit[] {
  const units: Unit[] = [];
  const stack: AstNode[] = [root];
  while (stack.length > 0) {
    const node = stack.pop()!;
    if (kinds.units.has(node.type)) {
      units.push({ type: node.type, node, name: declaredName(node, kinds) });
      continue;
    }
    for (const child of node.children) {
      stack.push(child);
    }
  }
  return units;
}

export interface SubtreeFingerprint {
  hash: string;
  nodeCount: number;
  identifiers: Set<string>;
}

export function fingerprintSubtree(node: AstNode, kinds: NodeKinds): SubtreeFingerprint | null {
  const tokens: string[] = [];
  const identifiers = new Set<string>();
  let nodeCount = 0;
  const stack: Array<AstNode | null> = [node];
  while (stack.length > 0) {
    const current: AstNode | null = stack.pop() ?? null;
    if (current === null) {
      tokens.push(")");
      continue;
    }
    if (kinds.skipSubtree.has(current.type)) continue;
    if (current.hasError) return null;
    nodeCount += 1;
    if (kinds.identifiers.has(current.type)) {
      tokens.push("ID");
      identifiers.add(current.text);
      continue;
    }
    if (kinds.literals.has(current.type)) {
      tokens.push("STR");
      continue;
    }
    if (kinds.numbers.has(current.type)) {
      tokens.push("NUM");
      continue;
    }
    tokens.push(`${current.type}(`);
    stack.push(null);
    for (let i = current.children.length - 1; i >= 0; i--) {
      stack.push(current.children[i]!);
    }
  }
  return {
    hash: createHash("sha1").update(tokens.join(" ")).digest("hex"),
    nodeCount,
    identifiers,
  };
}

export function semanticDuplicationFindings(
  _ctx: AnalysisContext,
  trees: ReadonlyMap<string, AstNode>,
  kinds: NodeKinds,
  ruleId: string,
): Finding[] {
  const groups = new Map<string, UnitFingerprint[]>();
  for (const [file, tree] of trees) {
    for (const unit of collectUnits(tree, kinds)) {
      const fingerprint = fingerprintSubtree(unit.node, kinds);
      if (!fingerprint) continue;
      if (fingerprint.nodeCount < MIN_UNIT_NODES) continue;
      if (fingerprint.identifiers.size < MIN_IDENTIFIERS) continue;
      const entry: UnitFingerprint = {
        hash: fingerprint.hash,
        nodeCount: fingerprint.nodeCount,
        identifierCount: fingerprint.identifiers.size,
        file,
        startLine: unit.node.startPosition.row + 1,
        endLine: unit.node.endPosition.row + 1,
        name: unit.name,
      };
      const group = groups.get(fingerprint.hash);
      if (group) {
        group.push(entry);
      } else {
        groups.set(fingerprint.hash, [entry]);
      }
    }
  }

  const accepted: UnitFingerprint[][] = [];
  const takenRanges = new Map<string, Array<[number, number]>>();
  const candidates = [...groups.values()].sort((a, b) => b[0]!.nodeCount - a[0]!.nodeCount);
  for (const group of candidates) {
    if (group.length < 2) continue;
    const kept: UnitFingerprint[] = [];
    for (const occurrence of group) {
      const ranges = takenRanges.get(occurrence.file) ?? [];
      const overlaps = ranges.some(
        ([start, end]) => occurrence.startLine <= end && occurrence.endLine >= start,
      );
      if (overlaps) continue;
      kept.push(occurrence);
      ranges.push([occurrence.startLine, occurrence.endLine]);
      takenRanges.set(occurrence.file, ranges);
    }
    if (kept.length >= 2) {
      accepted.push(kept);
    }
  }

  return accepted.slice(0, MAX_SEMANTIC_FINDINGS).map<Finding>((kept) => {
    const first = kept[0]!;
    const copies = kept.length;
    const others = kept
      .slice(1, 4)
      .map((occurrence) => `${occurrence.file}:${occurrence.startLine}`)
      .join(", ");
    return {
      ruleId,
      title: `Lógica semánticamente idéntica en ${copies} ubicaciones (${first.nodeCount} nodos AST)`,
      severity: "high",
      category: "duplicación",
      file: first.file,
      lines: [first.startLine, first.endLine],
      evidence: `Estructura AST idéntica con nombres distintos${first.name ? ` (ej.: ${first.name})` : ""}. También en: ${others}${copies > 4 ? "…" : ""}`,
      whyDebt:
        "La IA reescribió la misma lógica con nombres distintos en vez de reutilizar el código existente. El árbol sintáctico demuestra que la estructura es idéntica aunque el texto difiera, así que los refactors y bugfixes aplicados a una copia no llegan a la otra.",
      impact:
        "El comportamiento diverge silenciosamente entre copias, los tests cubren una y las demás quedan indefensas, y cada refactor 'pequeño' se multiplica por el número de copias.",
      remedy:
        "Extraer la lógica a un único módulo compartido y delegar desde cada copia; si la divergencia es intencional por dominio, documentarla en un ADR y renombrar para reflejar la diferencia real. Un PR por bloque unificado.",
      effort: "Alto",
    };
  });
}
