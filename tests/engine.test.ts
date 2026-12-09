import { describe, expect, it } from "vitest";

import { analyze } from "../src/core/engine.js";
import { renderJson } from "../src/render/json.js";
import { renderMarkdown, riskLevel } from "../src/render/markdown.js";
import { makeProject } from "./helpers.js";

const DUPLICATED_BLOCK = Array.from(
  { length: 8 },
  (_, i) => `const value${i} = compute(${i} * factor);`,
).join("\n");

const SAMPLE: Record<string, string> = {
  "package.json": JSON.stringify({
    dependencies: { lodash: "^4.17.21", "ghost-pkg": "^1.0.0" },
  }),
  "src/a.ts": `import _ from "lodash";\n\n${DUPLICATED_BLOCK}\n\nexport const A = 1;\n`,
  "src/b.ts": `import _ from "lodash";\n\n${DUPLICATED_BLOCK}\n\nexport const B = 2;\n`,
  "src/c.ts": `import _ from "lodash";\n\n${DUPLICATED_BLOCK}\n\nexport const C = 3;\n`,
  "src/d.ts": `import _ from "lodash";\n\n${DUPLICATED_BLOCK}\n\nexport const D = 4;\n`,
  "src/huge.ts": Array.from({ length: 720 }, (_, i) => `step${i}();`).join("\n"),
  "tests/weak.test.js": `test("fluye", () => { runner.run(); });`,
};

describe("analyze", () => {
  it("agrega hallazgos y mantiene consistencia de totales", async () => {
    const root = await makeProject(SAMPLE);
    const register = await analyze(root);
    const sum = Object.values(register.totals).reduce((acc, n) => acc + n, 0);
    expect(sum).toBe(register.findings.length);
    expect(register.totals.high).toBeGreaterThanOrEqual(3);
    expect(riskLevel(register)).toBe("ALTO");
  });

  it("el informe markdown contiene las secciones obligatorias", async () => {
    const root = await makeProject(SAMPLE);
    const markdown = renderMarkdown(await analyze(root));
    expect(markdown).toContain("Resumen Ejecutivo");
    expect(markdown).toContain("Hallazgos Críticos");
    expect(markdown).toContain("Deuda en la Calidad");
    expect(markdown).toContain("Roadmap de Remediación");
    expect(markdown).toContain("Esfuerzo estimado");
    expect(markdown).toContain("PR 1");
  });

  it("el json es serializable y fiel al registro", async () => {
    const root = await makeProject(SAMPLE);
    const register = await analyze(root);
    const parsed = JSON.parse(renderJson(register)) as typeof register;
    expect(parsed.findings).toHaveLength(register.findings.length);
  });

  it("un proyecto limpio produce riesgo bajo", async () => {
    const root = await makeProject({
      "src/only.ts": `export const add = (a: number, b: number): number => a + b;\n`,
      "src/only.test.ts": `test("add", () => { expect(add(1, 2)).toBe(3); });\n`,
    });
    const register = await analyze(root);
    expect(register.findings).toHaveLength(0);
    expect(riskLevel(register)).toBe("BAJO");
  });
});
