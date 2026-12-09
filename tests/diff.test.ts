import { describe, expect, it } from "vitest";

import {
  budgetBreaches,
  diffRegisters,
  findingKey,
  hasFindingAtLeast,
  parseBudget,
} from "../src/core/diff.js";
import { renderDiffMarkdown } from "../src/render/diff.js";
import type { DebtRegister, Finding } from "../src/core/types.js";
import { makeProject } from "./helpers.js";
import { run } from "../src/cli.js";

function finding(partial: Partial<Finding> & Pick<Finding, "ruleId" | "title">): Finding {
  return {
    severity: "medium",
    category: "test",
    evidence: "evidencia",
    whyDebt: "deuda",
    impact: "impacto",
    remedy: "remedio",
    effort: "Bajo",
    ...partial,
  };
}

function register(findings: Finding[]): DebtRegister {
  return {
    project: "sample",
    analyzedAt: "2025-01-01T00:00:00.000Z",
    totals: {
      critical: findings.filter((f) => f.severity === "critical").length,
      high: findings.filter((f) => f.severity === "high").length,
      medium: findings.filter((f) => f.severity === "medium").length,
      low: findings.filter((f) => f.severity === "low").length,
    },
    findings,
  };
}

describe("diffRegisters", () => {
  it("detecta deuda nueva, resuelta y sin cambios", () => {
    const base = register([
      finding({ ruleId: "a/uno", title: "Uno", file: "src/a.ts" }),
      finding({ ruleId: "a/dos", title: "Dos", file: "src/b.ts" }),
    ]);
    const current = register([
      finding({ ruleId: "a/uno", title: "Uno", file: "src/a.ts", lines: [50, 55] }),
      finding({ ruleId: "a/tres", title: "Tres", file: "src/c.ts" }),
    ]);
    const result = diffRegisters(base, current);
    expect(result.newFindings.map((f) => f.ruleId)).toEqual(["a/tres"]);
    expect(result.resolvedCount).toBe(1);
    expect(findingKey(current.findings[0]!)).toContain("a/uno");
  });

  it("no cuenta como nueva una deuda que solo cambio de lineas", () => {
    const base = register([
      finding({ ruleId: "a/uno", title: "Uno", file: "src/a.ts", lines: [1, 2] }),
    ]);
    const current = register([
      finding({ ruleId: "a/uno", title: "Uno", file: "src/a.ts", lines: [99, 100] }),
    ]);
    expect(diffRegisters(base, current).newFindings).toHaveLength(0);
  });
});

describe("parseBudget y budgetBreaches", () => {
  it("parsea un budget valido y rechaza invalidos", () => {
    expect(parseBudget({ budget: { critical: 0, high: 1, medium: 5, low: 10 } })).toEqual({
      critical: 0,
      high: 1,
      medium: 5,
      low: 10,
    });
    expect(parseBudget({ budget: { critical: -1, high: 0, medium: 0, low: 0 } })).toBeNull();
    expect(parseBudget({ budget: { critical: 0 } })).toBeNull();
    expect(parseBudget({})).toBeNull();
    expect(parseBudget(null)).toBeNull();
  });

  it("reporta solo las severidades excedidas", () => {
    const breaches = budgetBreaches(
      { critical: 1, high: 0, medium: 3, low: 0 },
      { critical: 0, high: 0, medium: 5, low: 0 },
    );
    expect(breaches).toEqual([{ severity: "critical", count: 1, max: 0 }]);
  });
});

describe("hasFindingAtLeast", () => {
  it("respeta la jerarquia de severidades", () => {
    expect(
      hasFindingAtLeast([finding({ ruleId: "x", title: "X", severity: "medium" })], "medium"),
    ).toBe(true);
    expect(
      hasFindingAtLeast([finding({ ruleId: "x", title: "X", severity: "low" })], "medium"),
    ).toBe(false);
    expect(
      hasFindingAtLeast([finding({ ruleId: "x", title: "X", severity: "critical" })], "high"),
    ).toBe(true);
  });
});

describe("renderDiffMarkdown", () => {
  it("incluye resumen, tabla de presupuesto y hallazgos nuevos", () => {
    const current = register([
      finding({ ruleId: "a/tres", title: "Tres", file: "src/c.ts", severity: "high" }),
    ]);
    const markdown = renderDiffMarkdown(
      current,
      { newFindings: current.findings, resolvedCount: 2 },
      [{ severity: "critical", count: 1, max: 0 }],
    );
    expect(markdown).toContain("Debt Gate");
    expect(markdown).toContain("Deuda nueva:** 1");
    expect(markdown).toContain("Deuda resuelta:** 2");
    expect(markdown).toContain("excedido");
    expect(markdown).toContain("[ALTO]");
    expect(markdown).toContain("src/c.ts");
  });

  it("sin deuda nueva muestra confirmacion", () => {
    const markdown = renderDiffMarkdown(register([]), { newFindings: [], resolvedCount: 0 }, []);
    expect(markdown).toContain("Sin deuda nueva");
  });
});

describe("run diff", () => {
  it("falla con --fail-on-new si hay deuda nueva de esa severidad", async () => {
    const root = await makeProject({});
    const base = register([]);
    const current = register([
      finding({ ruleId: "a/uno", title: "Uno", file: "src/a.ts", severity: "high" }),
    ]);
    const { writeFile } = await import("node:fs/promises");
    await writeFile(`${root}/base.json`, JSON.stringify(base));
    await writeFile(`${root}/current.json`, JSON.stringify(current));
    const silent = { write: () => true } as typeof process.stdout;
    expect(
      await run(
        ["diff", `${root}/base.json`, `${root}/current.json`, "--fail-on-new", "high"],
        silent,
      ),
    ).toBe(1);
    expect(
      await run(
        ["diff", `${root}/base.json`, `${root}/current.json`, "--fail-on-new", "critical"],
        silent,
      ),
    ).toBe(0);
  });

  it("falla si el presupuesto del config queda excedido", async () => {
    const root = await makeProject({
      "debt-radar.config.json": JSON.stringify({
        budget: { critical: 0, high: 0, medium: 0, low: 0 },
      }),
    });
    const current = register([
      finding({ ruleId: "a/uno", title: "Uno", file: "src/a.ts", severity: "low" }),
    ]);
    const { writeFile } = await import("node:fs/promises");
    await writeFile(`${root}/base.json`, JSON.stringify(register([])));
    await writeFile(`${root}/current.json`, JSON.stringify(current));
    const silent = { write: () => true } as typeof process.stdout;
    expect(
      await run(
        [
          "diff",
          `${root}/base.json`,
          `${root}/current.json`,
          "--config",
          `${root}/debt-radar.config.json`,
        ],
        silent,
      ),
    ).toBe(1);
  });

  it("recalcula los totales del register y no confia en el json de entrada", async () => {
    const root = await makeProject({
      "debt-radar.config.json": JSON.stringify({
        budget: { critical: 0, high: 0, medium: 0, low: 0 },
      }),
    });
    const tampered = register([
      finding({ ruleId: "a/uno", title: "Uno", file: "src/a.ts", severity: "medium" }),
    ]);
    const falsified = { ...tampered, totals: { critical: 0, high: 0, medium: 0, low: 0 } };
    const { writeFile } = await import("node:fs/promises");
    await writeFile(`${root}/base.json`, JSON.stringify(register([])));
    await writeFile(`${root}/head.json`, JSON.stringify(falsified));
    const silent = { write: () => true } as typeof process.stdout;
    expect(
      await run(
        [
          "diff",
          `${root}/base.json`,
          `${root}/head.json`,
          "--config",
          `${root}/debt-radar.config.json`,
        ],
        silent,
      ),
    ).toBe(1);
  });

  it("falla con registros invalidos o inexistentes", async () => {
    const root = await makeProject({ "mal.json": "{ roto" });
    const silent = { write: () => true } as typeof process.stdout;
    expect(await run(["diff", `${root}/mal.json`, `${root}/mal.json`], silent)).toBe(1);
    expect(await run(["diff", `${root}/no-existe.json`, `${root}/mal.json`], silent)).toBe(1);
  });
});
