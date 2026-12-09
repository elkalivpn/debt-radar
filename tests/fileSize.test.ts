import { describe, expect, it } from "vitest";

import { fileSizeAnalyzer, THRESHOLDS } from "../src/analyzers/fileSize.js";
import type { AnalysisContext } from "../src/core/engine.js";
import { makeProject } from "./helpers.js";
import { walk } from "../src/utils/fs.js";

async function contextOf(files: Record<string, string>): Promise<AnalysisContext> {
  const root = await makeProject(files);
  return { root, project: "sample", files: await walk(root) };
}

describe("fileSizeAnalyzer", () => {
  it("marca como crítico un archivo por encima de 1000 líneas", async () => {
    const big = Array.from({ length: 1050 }, (_, i) => `line${i}();`).join("\n");
    const ctx = await contextOf({ "src/big.ts": big });
    const findings = fileSizeAnalyzer.run(ctx);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.severity).toBe("critical");
    expect(findings[0]?.effort).toBe("Alto");
  });

  it("marca como medio un archivo entre 400 y 699 líneas", async () => {
    const medium = Array.from({ length: 450 }, (_, i) => `line${i}();`).join("\n");
    const ctx = await contextOf({ "src/medium.py": medium });
    const findings = fileSizeAnalyzer.run(ctx);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.severity).toBe("medium");
  });

  it("ignora archivos por debajo del umbral y archivos de datos", async () => {
    const small = Array.from({ length: 100 }, (_, i) => `line${i}();`).join("\n");
    const bigJson = JSON.stringify({ data: Array.from({ length: 1200 }, (_, i) => i) });
    const ctx = await contextOf({ "src/small.ts": small, "data.json": bigJson });
    expect(fileSizeAnalyzer.run(ctx)).toHaveLength(0);
  });

  it("los umbrales están ordenados de mayor a menor", () => {
    for (let i = 1; i < THRESHOLDS.length; i++) {
      expect(THRESHOLDS[i - 1]!.min).toBeGreaterThan(THRESHOLDS[i]!.min);
    }
  });
});
