import { describe, expect, it } from "vitest";

import { docsConsistencyAnalyzer } from "../src/analyzers/docsConsistency.js";
import type { AnalysisContext } from "../src/core/engine.js";
import { makeProject } from "./helpers.js";
import { walk } from "../src/utils/fs.js";

async function contextOf(files: Record<string, string>): Promise<AnalysisContext> {
  const root = await makeProject(files);
  return { root, project: "sample", files: await walk(root) };
}

const CODE = `export function calcSum(a: number, b: number): number {
  return a + b;
}

export const VERSION = "1.0.0";
`;

describe("docsConsistencyAnalyzer", () => {
  it("detecta rutas de archivos inexistentes mencionadas en markdown", async () => {
    const ctx = await contextOf({
      "src/real.ts": CODE,
      "README.md": "Mira ./src/inexistente.ts y tambien docs/guia.md para mas detalle.\n",
    });
    const findings = docsConsistencyAnalyzer.run(ctx);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.severity).toBe("medium");
    expect(findings[0]?.ruleId).toBe("documentacion/archivo-inexistente");
    expect(findings[0]?.evidence).toContain("src/inexistente.ts");
    expect(findings[0]?.evidence).toContain("docs/guia.md");
  });

  it("detecta funciones mencionadas que no existen en el codigo", async () => {
    const ctx = await contextOf({
      "src/real.ts": CODE,
      "README.md": "Usa `calcTotal()` para el calculo.\n",
    });
    const findings = docsConsistencyAnalyzer.run(ctx);
    expect(findings).toHaveLength(1);
    expect(findings[0]?.severity).toBe("low");
    expect(findings[0]?.ruleId).toBe("documentacion/referencia-fantasma");
    expect(findings[0]?.evidence).toContain("calcTotal");
  });

  it("no reporta referencias a archivos y funciones existentes", async () => {
    const ctx = await contextOf({
      "src/real.ts": CODE,
      "README.md": "Usa `calcSum()` y revisa ./src/real.ts y [docs](docs/adr/x.md).\n",
      "docs/adr/x.md": "ok\n",
    });
    expect(docsConsistencyAnalyzer.run(ctx)).toHaveLength(0);
  });

  it("ignora URLs y rutas de directorios generados", async () => {
    const ctx = await contextOf({
      "src/real.ts": CODE,
      "README.md":
        "Ejecuta `node dist/index.js` o mira https://example.com/src/fake.ts en el navegador.\n",
    });
    expect(docsConsistencyAnalyzer.run(ctx)).toHaveLength(0);
  });

  it("ignora llamadas dentro de fences de codigo (comandos shell)", async () => {
    const ctx = await contextOf({
      "src/real.ts": CODE,
      "README.md": "```bash\nnpm run typecheck   # tsc --noEmit (strict)\n```\n",
    });
    expect(docsConsistencyAnalyzer.run(ctx)).toHaveLength(0);
  });

  it("ignora enfasis markdown pegado a prosa con parentesis", async () => {
    const ctx = await contextOf({
      "src/real.ts": CODE,
      "README.md": "Las heuristicas son _language-agnostic_ (funcionan en cualquier lenguaje).\n",
    });
    expect(docsConsistencyAnalyzer.run(ctx)).toHaveLength(0);
  });

  it("ignora el punto inicial de rutas ocultas existentes como .github", async () => {
    const ctx = await contextOf({
      "src/real.ts": CODE,
      ".github/workflows/ci.yml": "name: CI\n",
      "README.md": "El CI (`.github/workflows/ci.yml`) ejecuta los checks.\n",
    });
    expect(docsConsistencyAnalyzer.run(ctx)).toHaveLength(0);
  });

  it("respeta docsIgnore del config", async () => {
    const ctx = await contextOf({
      "debt-radar.config.json": JSON.stringify({ docsIgnore: ["src/examples/**"] }),
      "src/real.ts": CODE,
      "README.md": "Ejemplo en src/examples/demo.ts (aun no creado).\n",
    });
    expect(docsConsistencyAnalyzer.run(ctx)).toHaveLength(0);
  });
});
