import type { AnalysisContext } from "../core/engine.js";
import type { Finding } from "../core/types.js";
import { createPythonPlugin } from "./ast/python.js";
import { createTsxPlugin, createTypescriptPlugin } from "./ast/typescript.js";
import type { AstNode } from "./ast/node.js";

export interface AstPlugin {
  id: string;
  language: string;
  extensions: readonly string[];
  grammar: unknown;
  parse(source: string): AstNode;
  analyze(ctx: AnalysisContext, ast: ReadonlyMap<string, AstNode>): Finding[];
}

type AstPluginFactory = () => Promise<AstPlugin>;

const FACTORIES: readonly AstPluginFactory[] = [
  createTypescriptPlugin,
  createTsxPlugin,
  createPythonPlugin,
];

export async function loadAstPlugins(): Promise<AstPlugin[]> {
  const loaded: AstPlugin[] = [];
  for (const factory of FACTORIES) {
    try {
      loaded.push(await factory());
    } catch {
      continue;
    }
  }
  return loaded;
}

export async function runAstPlugins(ctx: AnalysisContext): Promise<Finding[]> {
  const plugins = await loadAstPlugins();
  if (plugins.length === 0) return [];
  const findings: Finding[] = [];
  for (const plugin of plugins) {
    try {
      const trees = new Map<string, AstNode>();
      for (const file of ctx.files) {
        const ext = file.path.split(".").pop()?.toLowerCase() ?? "";
        if (!plugin.extensions.includes(ext)) continue;
        try {
          trees.set(file.path, plugin.parse(file.lines.join("\n")));
        } catch {
          continue;
        }
      }
      if (trees.size === 0) continue;
      findings.push(...plugin.analyze(ctx, trees));
    } catch {
      continue;
    }
  }
  return findings;
}
