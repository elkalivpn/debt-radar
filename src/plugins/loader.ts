import type { AstParser } from "./ast/node.js";

export async function loadOptionalModule(
  moduleName: string,
): Promise<Record<string, unknown> | null> {
  try {
    const mod: unknown = await import(moduleName);
    if (typeof mod !== "object" || mod === null) return null;
    return mod as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function pickExport(mod: Record<string, unknown>, names: readonly string[]): unknown {
  const defaults = mod.default as Record<string, unknown> | undefined;
  for (const name of names) {
    const candidate = mod[name] ?? defaults?.[name];
    if (candidate !== undefined && candidate !== null) return candidate;
  }
  return defaults ?? null;
}

export async function loadGrammar(moduleName: string, exportName: string): Promise<unknown> {
  const mod = await loadOptionalModule(moduleName);
  if (!mod) throw new Error(`${moduleName} no está instalado`);
  const grammar = pickExport(mod, [exportName]);
  if (grammar === null) throw new Error(`${moduleName} no exporta ${exportName}`);
  return grammar;
}

export async function createParser(grammar: unknown): Promise<AstParser> {
  const mod = await loadOptionalModule("tree-sitter");
  if (!mod) throw new Error("tree-sitter no está instalado");
  const ctor = pickExport(mod, []);
  if (typeof ctor !== "function") throw new Error("tree-sitter no expone un Parser válido");
  const parser = new (ctor as new () => AstParser)();
  parser.setLanguage(grammar);
  return parser;
}
