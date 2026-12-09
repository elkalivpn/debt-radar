import { describe, expect, it } from "vitest";

import { duplicationAnalyzer } from "../src/analyzers/duplication.js";
import type { AnalysisContext } from "../src/core/engine.js";
import { makeProject } from "./helpers.js";
import { walk } from "../src/utils/fs.js";

const DUPLICATED_BLOCK = Array.from(
  { length: 8 },
  (_, i) => `const value${i} = compute(${i} * factor);`,
).join("\n");

async function contextOf(files: Record<string, string>): Promise<AnalysisContext> {
  const root = await makeProject(files);
  return { root, project: "sample", files: await walk(root) };
}

describe("duplicationAnalyzer", () => {
  it("detecta un bloque duplicado entre dos archivos", async () => {
    const ctx = await contextOf({
      "src/a.ts": `import x from "lib";\n\n${DUPLICATED_BLOCK}\n\nexport const A = 1;\n`,
      "src/b.ts": `import y from "lib";\n\n${DUPLICATED_BLOCK}\n\nexport const B = 2;\n`,
    });
    const findings = duplicationAnalyzer.run(ctx);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.evidence).toContain("src/b.ts");
  });

  it("no reporta código único", async () => {
    const ctx = await contextOf({
      "src/a.ts": DUPLICATED_BLOCK,
      "src/b.ts": Array.from({ length: 8 }, (_, i) => `const other${i} = other(${i});`).join("\n"),
    });
    const findings = duplicationAnalyzer.run(ctx);
    expect(findings).toHaveLength(0);
  });
});
