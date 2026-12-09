import type { AnalysisContext } from "../../core/engine.js";
import type { Finding } from "../../core/types.js";
import { loadGrammar, createParser } from "../loader.js";
import type { AstPlugin } from "../registry.js";
import { semanticDuplicationFindings, type NodeKinds } from "./fingerprint.js";
import type { AstNode, AstParser } from "./node.js";

const UNIT_TYPES = new Set([
  "function_declaration",
  "generator_function_declaration",
  "method_definition",
  "class_declaration",
  "abstract_class_declaration",
]);

const IDENTIFIER_TYPES = new Set([
  "identifier",
  "property_identifier",
  "shorthand_property_identifier",
  "shorthand_property_identifier_pattern",
  "type_identifier",
]);

const KINDS: NodeKinds = {
  units: UNIT_TYPES,
  identifiers: IDENTIFIER_TYPES,
  literals: new Set(["string", "template_string", "regex"]),
  numbers: new Set(["number"]),
  skipSubtree: new Set(["comment"]),
};

function makePlugin(
  id: string,
  extensions: readonly string[],
  grammar: unknown,
  parser: AstParser,
): AstPlugin {
  return {
    id,
    language: "typescript",
    extensions,
    grammar,
    parse: (source) => parser.parse(source).rootNode,
    analyze: (ctx: AnalysisContext, trees: ReadonlyMap<string, AstNode>): Finding[] =>
      semanticDuplicationFindings(ctx, trees, KINDS, "duplicacion/semantica-typescript"),
  };
}

export async function createTypescriptPlugin(): Promise<AstPlugin> {
  const grammar = await loadGrammar("tree-sitter-typescript", "typescript");
  const parser = await createParser(grammar);
  return makePlugin("ast/typescript", ["ts", "js", "mjs", "cjs", "jsx"], grammar, parser);
}

export async function createTsxPlugin(): Promise<AstPlugin> {
  const grammar = await loadGrammar("tree-sitter-typescript", "tsx");
  const parser = await createParser(grammar);
  return makePlugin("ast/tsx", ["tsx"], grammar, parser);
}
