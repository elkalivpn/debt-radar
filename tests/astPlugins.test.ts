import { describe, expect, it } from "vitest";

import { analyze } from "../src/core/engine.js";
import { loadOptionalModule } from "../src/plugins/loader.js";
import { loadAstPlugins } from "../src/plugins/registry.js";
import { makeProject } from "./helpers.js";

const TS_BLOCK = (
  names: [string, string, string, string],
) => `export function ${names[0]}(items: number[]): { total: number; count: number } {
  let total = 0;
  let count = 0;
  for (const ${names[1]} of items) {
    if (${names[1]} <= 0) {
      continue;
    }
    total += ${names[1]} * 2;
    count += 1;
  }
  if (count === 0) {
    return { total: 0, count: 0 };
  }
  return { total: total / count, count };
}
`;

const PY_BLOCK = (names: [string, string]) => `def ${names[0]}(items):
    total = 0
    count = 0
    for ${names[1]} in items:
        if ${names[1]} <= 0:
            continue
        total += ${names[1]} * 2
        count += 1
    if count == 0:
        return {"total": 0, "count": 0}
    return {"total": total / count, "count": count}
`;

const astAvailable = (await loadAstPlugins()).length > 0;

describe("loader de plugins", () => {
  it("devuelve null cuando el modulo opcional no existe", async () => {
    expect(await loadOptionalModule("modulo-inexistente-xyz-9f2")).toBeNull();
  });

  it("analyze funciona con o sin gramaticas instaladas", async () => {
    const root = await makeProject({ "src/a.ts": "export const A = 1;\n" });
    const register = await analyze(root);
    expect(register.totals).toBeDefined();
    expect(Array.isArray(register.findings)).toBe(true);
  });
});

describe.skipIf(!astAvailable)("plugins AST (gramaticas instaladas)", () => {
  it("detecta duplicacion semantica en TypeScript con nombres distintos", async () => {
    const root = await makeProject({
      "src/statsA.ts": TS_BLOCK(["computeTotalsA", "item", "sumA", "numA"]),
      "src/statsB.ts": TS_BLOCK(["computeTotalsB", "entry", "sumB", "numB"]),
    });
    const register = await analyze(root);
    const finding = register.findings.find((f) => f.ruleId === "duplicacion/semantica-typescript");
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe("high");
    expect(finding?.category).toBe("duplicación");
  });

  it("no detecta duplicacion semantica cuando la estructura difiere", async () => {
    const root = await makeProject({
      "src/statsA.ts": TS_BLOCK(["computeTotalsA", "item", "sumA", "numA"]),
      "src/statsB.ts":
        "export function computeTotalsB(items: number[]): number {\n  return items.length;\n}\n",
    });
    const register = await analyze(root);
    expect(register.findings.some((f) => f.ruleId === "duplicacion/semantica-typescript")).toBe(
      false,
    );
  });

  it("detecta duplicacion semantica en Python", async () => {
    const root = await makeProject({
      "src/stats_a.py": PY_BLOCK(["compute_totals_a", "item"]),
      "src/stats_b.py": PY_BLOCK(["compute_totals_b", "entry"]),
    });
    const register = await analyze(root);
    const finding = register.findings.find((f) => f.ruleId === "duplicacion/semantica-python");
    expect(finding).toBeDefined();
    expect(finding?.severity).toBe("high");
  });

  it("detecta funciones gigantes en Python por conteo de nodos", async () => {
    const giantBody = Array.from({ length: 80 }, (_, i) => `    v${i} = v${i} + ${i}`).join("\n");
    const root = await makeProject({
      "src/giant.py": `def giant(v0):\n${giantBody}\n    return v0\n`,
    });
    const register = await analyze(root);
    const finding = register.findings.find((f) => f.ruleId === "tamano/funcion-gigante");
    expect(finding).toBeDefined();
    expect(["medium", "high"]).toContain(finding?.severity);
  });
});
