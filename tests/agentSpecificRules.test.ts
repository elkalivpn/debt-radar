import { describe, expect, it } from "vitest";

import { agentSpecificRulesAnalyzer } from "../src/analyzers/agentSpecificRules.js";
import { contextOf } from "./helpers.js";

const CONFIG = (agent: unknown, extra = "") => `{"agent": ${JSON.stringify(agent)}${extra}}\n`;

function makeConfigProject(agent: unknown, files: Record<string, string>, extra = "") {
  return contextOf({
    "debt-radar.config.json": CONFIG(agent, extra),
    ...files,
  });
}

describe("agentSpecificRules", () => {
  it("no reporta nada sin config o sin campo agent", async () => {
    const ctx = await contextOf({ "src/a.ts": "// hola\nexport const A = 1;\n" });
    expect(agentSpecificRulesAnalyzer.run(ctx)).toEqual([]);
    const withConfig = await contextOf({
      "debt-radar.config.json": `{"rules": []}\n`,
      "src/a.ts": "export const A = 1;\n",
    });
    expect(agentSpecificRulesAnalyzer.run(withConfig)).toEqual([]);
  });

  it("reporta agent invalido como hallazgo bajo", async () => {
    const ctx = await makeConfigProject(42, { "src/a.ts": "export const A = 1;\n" });
    const findings = agentSpecificRulesAnalyzer.run(ctx);
    expect(findings).toHaveLength(1);
    expect(findings[0]!.ruleId).toBe("agente/configuracion-invalida");
    expect(findings[0]!.severity).toBe("low");
  });

  describe("cursor", () => {
    it("detecta referencias @ a archivos inexistentes y valida las existentes", async () => {
      const ctx = await makeConfigProject("cursor", {
        "src/real.ts": "// ver @src/real.ts y @src/missing.ts\nexport const A = 1;\n",
      });
      const findings = agentSpecificRulesAnalyzer.run(ctx);
      expect(findings).toHaveLength(1);
      expect(findings[0]!.ruleId).toBe("agente/cursor-referencia-rota");
      expect(findings[0]!.severity).toBe("medium");
      expect(findings[0]!.evidence).toContain("@src/missing.ts");
      expect(findings[0]!.evidence).not.toContain("@src/real.ts");
    });

    it("detecta uso excesivo de menciones @", async () => {
      const comment = "// " + Array.from({ length: 25 }, (_, i) => `@nota${i}`).join(" ");
      const ctx = await makeConfigProject("cursor", {
        "src/a.ts": `${comment}\nexport const A = 1;\n`,
      });
      const findings = agentSpecificRulesAnalyzer.run(ctx);
      const excessive = findings.find((f) => f.ruleId === "agente/cursor-menciones-excesivas");
      expect(excessive).toBeDefined();
      expect(excessive?.severity).toBe("low");
    });

    it("no marca menciones por debajo del limite", async () => {
      const ctx = await makeConfigProject("cursor", {
        "src/a.ts": "// pocas @menciones aqui\nexport const A = 1;\n",
      });
      expect(agentSpecificRulesAnalyzer.run(ctx)).toEqual([]);
    });
  });

  describe("copilot", () => {
    const GENERIC =
      "const fake = build();\nconst spy = watch(fake);\nspy.call();\nexpect(spy.ok).toBe(true);\n";

    it("detecta andamiaje generico repetido en archivos de test", async () => {
      const test = `import { test } from "vitest";\ntest("a", () => {\n${GENERIC}});\n`;
      const ctx = await makeConfigProject("copilot", {
        "tests/one.test.ts": test,
        "tests/two.test.ts": test,
        "tests/three.test.ts": test,
      });
      const findings = agentSpecificRulesAnalyzer.run(ctx);
      expect(findings.length).toBeGreaterThan(0);
      expect(findings[0]!.ruleId).toBe("agente/copilot-tests-genericos");
      expect(findings[0]!.severity).toBe("medium");
      expect(findings[0]!.evidence).toContain("3 ubicaciones");
    });

    it("no marca repeticiones insuficientes o archivos que no son de test", async () => {
      const ctx = await makeConfigProject("copilot", {
        "tests/one.test.ts": `test("a", () => {\n${GENERIC}});\n`,
        "src/plain.ts": GENERIC + GENERIC + GENERIC,
      });
      expect(agentSpecificRulesAnalyzer.run(ctx)).toEqual([]);
    });
  });

  describe("windsurf", () => {
    it("detecta rutas huerfanas en las reglas de windsurf", async () => {
      const ctx = await makeConfigProject("windsurf", {
        ".windsurf/rules/estilo.md":
          "Aplica el estilo de src/convenciones.md y revisa src/viejo.ts\n",
        "src/real.ts": "export const A = 1;\n",
      });
      const findings = agentSpecificRulesAnalyzer.run(ctx);
      const orphan = findings.find((f) => f.ruleId === "agente/windsurf-reglas-huerfanas");
      expect(orphan).toBeDefined();
      expect(orphan?.evidence).toContain("src/convenciones.md");
      expect(orphan?.evidence).toContain("src/viejo.ts");
    });

    it("ignora URLs y valida rutas existentes", async () => {
      const ctx = await makeConfigProject("windsurf", {
        ".windsurf/rules/estilo.md": "Lee https://docs.example.com/guia y sigue src/real.ts\n",
        "src/real.ts": "export const A = 1;\n",
      });
      const findings = agentSpecificRulesAnalyzer.run(ctx);
      expect(findings.find((f) => f.ruleId === "agente/windsurf-reglas-huerfanas")).toBeUndefined();
    });

    it("detecta marcadores cascade en comentarios", async () => {
      const ctx = await makeConfigProject("windsurf", {
        "src/a.ts": "// cascade: refactorizar esto despues\nexport const A = 1;\n",
      });
      const findings = agentSpecificRulesAnalyzer.run(ctx);
      const marker = findings.find((f) => f.ruleId === "agente/windsurf-marcadores-cascade");
      expect(marker).toBeDefined();
      expect(marker?.severity).toBe("low");
    });
  });

  describe("agente custom", () => {
    it("aplica la regla generica de marcadores de generacion", async () => {
      const markers = Array.from({ length: 5 }, (_, i) => `// generated by mi-agente v${i}`).join(
        "\n",
      );
      const ctx = await makeConfigProject("mi-agente-custom", {
        "src/a.ts": `${markers}\nexport const A = 1;\n`,
        "src/b.ts": "// solo un comentario normal\nexport const B = 2;\n",
      });
      const findings = agentSpecificRulesAnalyzer.run(ctx);
      expect(findings).toHaveLength(1);
      expect(findings[0]!.ruleId).toBe("agente/generico-marcadores");
      expect(findings[0]!.file).toBe("src/a.ts");
      expect(findings[0]!.effort).toBe("Bajo");
    });

    it("no marca archivos con pocos marcadores", async () => {
      const ctx = await makeConfigProject("custom", {
        "src/a.ts": "// generated by ci\nexport const A = 1;\n",
      });
      expect(agentSpecificRulesAnalyzer.run(ctx)).toEqual([]);
    });
  });
});
