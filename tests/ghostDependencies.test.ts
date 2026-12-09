import { describe, expect, it } from "vitest";

import { ghostDependenciesAnalyzer } from "../src/analyzers/ghostDependencies.js";
import { contextOf } from "./helpers.js";

describe("ghostDependenciesAnalyzer", () => {
  it("detecta dependencias declaradas sin uso y excluye tooling", async () => {
    const ctx = await contextOf({
      "package.json": JSON.stringify({
        dependencies: { lodash: "^4.17.21", "left-pad-unused": "^1.3.0" },
        devDependencies: { typescript: "^5.0.0" },
      }),
      "src/index.ts": `import { map } from "lodash";\n\nexport const run = map([1], (n) => n);\n`,
    });
    const findings = ghostDependenciesAnalyzer.run(ctx);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.evidence).toContain("left-pad-unused");
    expect(findings[0]?.evidence).not.toContain("typescript");
    expect(findings[0]?.evidence).not.toContain("lodash");
  });

  it("detecta versiones divergentes de la misma dependencia", async () => {
    const ctx = await contextOf({
      "package.json": JSON.stringify({ dependencies: { express: "^4.0.0" } }),
      "packages/sub/package.json": JSON.stringify({ dependencies: { express: "^5.0.0" } }),
      "packages/sub/src/index.ts": `import express from "express";\n`,
    });
    const findings = ghostDependenciesAnalyzer.run(ctx);
    const mismatch = findings.find((f) => f.ruleId === "dependencias/versiones-divergentes");
    expect(mismatch?.title).toContain("express");
  });

  it("ignora package.json inválido", async () => {
    const ctx = await contextOf({ "package.json": "{ no valido" });
    expect(ghostDependenciesAnalyzer.run(ctx)).toHaveLength(0);
  });
});
