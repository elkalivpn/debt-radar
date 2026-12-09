import { describe, expect, it } from "vitest";

import {
  architectureRulesAnalyzer,
  CONFIG_FILE,
  globToRegExp,
} from "../src/analyzers/architectureRules.js";
import type { AnalysisContext } from "../src/core/engine.js";
import { makeProject } from "./helpers.js";
import { walk } from "../src/utils/fs.js";

const CONFIG = JSON.stringify({
  rules: [
    {
      id: "no-ui-in-core",
      description: "El núcleo de negocio no puede importar UI",
      source: "src/core/**",
      forbiddenImports: ["src/ui/**", "src/components/**"],
    },
    {
      id: "no-db-in-api",
      description: "La API no debe acceder a DB directamente",
      source: "src/api/**",
      forbiddenImports: ["src/db/**"],
    },
  ],
});

async function contextOf(files: Record<string, string>): Promise<AnalysisContext> {
  const root = await makeProject(files);
  return { root, project: "sample", files: await walk(root) };
}

describe("globToRegExp", () => {
  it("soporta ** y * sin depender de librerías externas", () => {
    expect(globToRegExp("src/db/**").test("src/db/index.ts")).toBe(true);
    expect(globToRegExp("src/db/**").test("src/db/client/pool.ts")).toBe(true);
    expect(globToRegExp("src/db/**").test("src/database/x.ts")).toBe(false);
    expect(globToRegExp("src/*/a.ts").test("src/one/a.ts")).toBe(true);
    expect(globToRegExp("src/*/a.ts").test("src/one/two/a.ts")).toBe(false);
    expect(globToRegExp("src/core/**").test("src/core-mock/x.ts")).toBe(false);
  });
});

describe("architectureRulesAnalyzer", () => {
  it("detecta violaciones de las dos reglas del config", async () => {
    const ctx = await contextOf({
      [CONFIG_FILE]: CONFIG,
      "src/core/app.ts": `import { Button } from "../ui/Button";\n`,
      "src/ui/Button.tsx": `export const Button = 1;\n`,
      "src/api/routes.ts": `import { pool } from "../db/client";\n`,
      "src/db/client.ts": `export const pool = 1;\n`,
    });
    const findings = architectureRulesAnalyzer.run(ctx);
    expect(findings).toHaveLength(2);
    expect(findings.every((f) => f.severity === "high")).toBe(true);
    expect(findings.every((f) => f.category === "arquitectura")).toBe(true);
    const ids = findings.map((f) => f.ruleId).sort();
    expect(ids).toEqual(["arquitectura/no-db-in-api", "arquitectura/no-ui-in-core"]);
  });

  it("no reporta imports permitidos", async () => {
    const ctx = await contextOf({
      [CONFIG_FILE]: CONFIG,
      "src/core/app.ts": `import { helper } from "./helper";\n`,
      "src/core/helper.ts": `export const helper = 1;\n`,
    });
    expect(architectureRulesAnalyzer.run(ctx)).toHaveLength(0);
  });

  it("no reporta nada si no existe el config", async () => {
    const ctx = await contextOf({
      "src/core/app.ts": `import { Button } from "../ui/Button";\n`,
      "src/ui/Button.tsx": `export const Button = 1;\n`,
    });
    expect(architectureRulesAnalyzer.run(ctx)).toHaveLength(0);
  });

  it("reporta un hallazgo bajo si el config es inválido", async () => {
    const ctx = await contextOf({
      [CONFIG_FILE]: "{ rules: roto",
      "src/core/app.ts": `export const app = 1;\n`,
    });
    const findings = architectureRulesAnalyzer.run(ctx);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.severity).toBe("low");
    expect(findings[0]?.ruleId).toBe("arquitectura/configuracion-invalida");
  });

  it("resuelve imports relativos de Python (from ..ui.widget import x)", async () => {
    const ctx = await contextOf({
      [CONFIG_FILE]: JSON.stringify({
        rules: [{ id: "no-ui-in-core", source: "src/core/**", forbiddenImports: ["src/ui/**"] }],
      }),
      "src/core/service.py": "from ..ui.widget import render\n",
      "src/ui/widget.py": "def render():\n    pass\n",
    });
    const findings = architectureRulesAnalyzer.run(ctx);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.evidence).toContain("src/ui/widget.py");
  });
});
