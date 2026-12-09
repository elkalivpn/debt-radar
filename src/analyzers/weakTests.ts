import type { Analyzer } from "../core/engine.js";
import type { Finding } from "../core/types.js";

const TEST_DIR_NAMES = new Set(["__tests__", "tests", "test", "spec", "e2e"]);

const TEST_DECLARATION_RE = /\b(it|test)\s*\(|\bdef\s+test_|\bfunc\s+Test|@Test\b/;

const ASSERTION_RE =
  /(\bassert\b|\bexpect\(|\bexpect\.|\bshould\b|\bverify\(|\brequire\.\w+\(|\bAssert\.|self\.assert|\bt\.(equal|true|false|error|pass|no)|\.toEqual\(|\.toBe\(|\.toThrow\(|assertions?\s*\()/i;

function isTestFile(path: string): boolean {
  const segments = path.split("/");
  const fileName = segments[segments.length - 1] ?? "";
  if (/\.(test|spec)\.[a-z]+$/i.test(fileName)) return true;
  const dir = segments[segments.length - 2] ?? "";
  return TEST_DIR_NAMES.has(dir);
}

export const weakTestsAnalyzer: Analyzer = {
  id: "tests/sin-asserts",
  category: "tests",
  run(ctx) {
    const findings: Finding[] = [];
    for (const file of ctx.files) {
      if (!isTestFile(file.path)) continue;
      const content = file.lines.join("\n");
      if (!TEST_DECLARATION_RE.test(content)) continue;
      if (ASSERTION_RE.test(content)) continue;
      findings.push({
        ruleId: "tests/sin-asserts",
        title: "Suite de tests sin ninguna aserción",
        severity: "high",
        category: "tests",
        file: file.path,
        evidence: `${file.path} declara tests pero no contiene assert/expect/should en ninguna línea`,
        whyDebt:
          "Los agentes generan tests 'para calmar al verificador': ejecutan código y dan por bueno que no lance excepción. Un test sin aserciones valida nada y da falsa confianza al equipo.",
        impact:
          "Los tests pasan siempre, los bugs de negocio llegan a producción sin ser detectados y el equipo pierde la confianza en la suite y la desactiva.",
        remedy:
          "Para cada test, definir el resultado esperado explícito y añadir la aserción correspondiente; incluir al menos un caso de error o límite por regla de negocio.",
        effort: "Medio",
      });
    }
    return findings;
  },
};
