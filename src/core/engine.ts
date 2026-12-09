import path from "node:path";

import { ghostDependenciesAnalyzer } from "../analyzers/ghostDependencies.js";
import { architectureRulesAnalyzer } from "../analyzers/architectureRules.js";
import { duplicationAnalyzer } from "../analyzers/duplication.js";
import { docsConsistencyAnalyzer } from "../analyzers/docsConsistency.js";
import { fileSizeAnalyzer } from "../analyzers/fileSize.js";
import { todoDensityAnalyzer } from "../analyzers/todoDensity.js";
import { weakTestsAnalyzer } from "../analyzers/weakTests.js";
import { walk, type ScannedFile } from "../utils/fs.js";
import { emptyTotals, SEVERITY_ORDER, type DebtRegister, type Finding } from "./types.js";

export interface AnalysisContext {
  root: string;
  project: string;
  files: ScannedFile[];
}

export interface Analyzer {
  id: string;
  category: string;
  run(ctx: AnalysisContext): Finding[];
}

export const ANALYZERS: Analyzer[] = [
  architectureRulesAnalyzer,
  duplicationAnalyzer,
  docsConsistencyAnalyzer,
  fileSizeAnalyzer,
  todoDensityAnalyzer,
  ghostDependenciesAnalyzer,
  weakTestsAnalyzer,
];

export async function analyze(root: string): Promise<DebtRegister> {
  const absRoot = path.resolve(root);
  const files = await walk(absRoot);
  const ctx: AnalysisContext = { root: absRoot, project: path.basename(absRoot), files };
  const findings = ANALYZERS.flatMap((analyzer) => analyzer.run(ctx)).sort(
    (a, b) =>
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      a.category.localeCompare(b.category) ||
      (a.file ?? "").localeCompare(b.file ?? ""),
  );
  const totals = emptyTotals();
  for (const finding of findings) {
    totals[finding.severity] += 1;
  }
  return { project: ctx.project, analyzedAt: new Date().toISOString(), totals, findings };
}
