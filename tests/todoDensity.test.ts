import { describe, expect, it } from "vitest";

import { todoDensityAnalyzer } from "../src/analyzers/todoDensity.js";
import type { AnalysisContext } from "../src/core/engine.js";
import { makeProject } from "./helpers.js";
import { walk } from "../src/utils/fs.js";

async function contextOf(files: Record<string, string>): Promise<AnalysisContext> {
  const root = await makeProject(files);
  return { root, project: "sample", files: await walk(root) };
}

describe("todoDensityAnalyzer", () => {
  it("reporta severidad media con 5-14 marcadores", async () => {
    const content = Array.from({ length: 6 }, (_, i) => `// TODO: pendiente ${i}`).join("\n");
    const ctx = await contextOf({ "src/a.ts": content });
    const findings = todoDensityAnalyzer.run(ctx);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.severity).toBe("medium");
  });

  it("reporta severidad alta con 15 o más marcadores", async () => {
    const content = Array.from({ length: 16 }, (_, i) => `# FIXME: pendiente ${i}`).join("\n");
    const ctx = await contextOf({ "src/a.py": content });
    const findings = todoDensityAnalyzer.run(ctx);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.severity).toBe("high");
  });

  it("ignora archivos con pocos marcadores", async () => {
    const ctx = await contextOf({ "src/a.ts": "// TODO: uno\n// TODO: dos\n" });
    expect(todoDensityAnalyzer.run(ctx)).toHaveLength(0);
  });

  it("ignora la palabra espanola 'todo' en minuscula", async () => {
    const content = Array.from(
      { length: 10 },
      (_, i) => `// esto aplica a todo caso ${i}, revisar despues`,
    ).join("\n");
    const ctx = await contextOf({ "src/a.ts": content });
    expect(todoDensityAnalyzer.run(ctx)).toHaveLength(0);
  });
});
