import { describe, expect, it } from "vitest";

import { computeTrend } from "../src/core/trend.js";
import type { DebtRegister, Finding, Severity } from "../src/core/types.js";
import { historyFileName, loadHistory, saveHistory } from "../src/history.js";
import { renderTrend } from "../src/render/trend.js";
import { run } from "../src/cli.js";
import { makeProject } from "./helpers.js";

function makeRegister(daysAgo: number, totals: Record<Severity, number>): DebtRegister {
  const findings: Finding[] = [];
  return {
    project: "sample",
    analyzedAt: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
    totals,
    findings,
  };
}

describe("history", () => {
  it("guarda un reporte diario y lo recupera ordenado", async () => {
    const root = await makeProject({});
    expect(historyFileName("2026-12-09T10:00:00.000Z")).toBe("report-2026-12-09.json");
    expect(
      await saveHistory(root, makeRegister(2, { critical: 0, high: 1, medium: 0, low: 0 })),
    ).toBe(true);
    expect(
      await saveHistory(root, makeRegister(0, { critical: 0, high: 0, medium: 1, low: 0 })),
    ).toBe(true);
    const points = await loadHistory(root, 5);
    expect(points).toHaveLength(2);
    expect(points[0]!.register.totals.high).toBe(1);
    expect(points[1]!.register.totals.medium).toBe(1);
  });

  it("respeta el limite de reportes y descarta archivos corruptos", async () => {
    const root = await makeProject({});
    for (let i = 6; i >= 1; i--) {
      await saveHistory(root, makeRegister(i, { critical: 0, high: 0, medium: i, low: 0 }));
    }
    const { writeFile, mkdir } = await import("node:fs/promises");
    const { join } = await import("node:path");
    await writeFile(join(root, ".debt-history", "report-basura.json"), "{no json", "utf8");
    await mkdir(join(root, ".debt-history"), { recursive: true });
    const points = await loadHistory(root, 5);
    expect(points).toHaveLength(5);
    expect(points[0]!.register.totals.medium).toBe(5);
  });

  it("degrada en silencio si no se puede escribir el historial", async () => {
    const { writeFile } = await import("node:fs/promises");
    const { join } = await import("node:path");
    const root = await makeProject({ bloqueo: "x" });
    const rootPath = join(root, "bloqueo");
    await writeFile(rootPath, "x", "utf8");
    expect(
      await saveHistory(rootPath, makeRegister(0, { critical: 0, high: 0, medium: 0, low: 0 })),
    ).toBe(false);
  });

  it("devuelve lista vacia cuando no hay historial", async () => {
    const root = await makeProject({});
    expect(await loadHistory(root)).toEqual([]);
  });
});

describe("computeTrend", () => {
  it("detecta deuda critica que sube y velocidad positiva", () => {
    const trend = computeTrend([
      makeRegister(4, { critical: 0, high: 0, medium: 0, low: 0 }),
      makeRegister(0, { critical: 1, high: 2, medium: 3, low: 0 }),
    ]);
    expect(trend.criticalTrend).toBe("sube");
    expect(trend.criticalFirst).toBe(0);
    expect(trend.criticalLast).toBe(3);
    expect(trend.velocityPerDay).toBeCloseTo(6 / 4, 5);
  });

  it("detecta deuda critica que baja y velocidad negativa", () => {
    const trend = computeTrend([
      makeRegister(2, { critical: 1, high: 1, medium: 5, low: 0 }),
      makeRegister(0, { critical: 0, high: 0, medium: 1, low: 0 }),
    ]);
    expect(trend.criticalTrend).toBe("baja");
    expect(trend.velocityPerDay).toBeLessThan(0);
  });

  it("es estable con un solo reporte o valores iguales", () => {
    const single = computeTrend([makeRegister(0, { critical: 0, high: 1, medium: 0, low: 0 })]);
    expect(single.criticalTrend).toBe("estable");
    expect(single.velocityPerDay).toBe(0);
    const flat = computeTrend([
      makeRegister(3, { critical: 0, high: 1, medium: 0, low: 0 }),
      makeRegister(0, { critical: 0, high: 1, medium: 0, low: 0 }),
    ]);
    expect(flat.criticalTrend).toBe("estable");
    expect(flat.velocityPerDay).toBe(0);
  });
});

describe("renderTrend", () => {
  it("muestra la tabla de evolucion, la tendencia y la velocidad", () => {
    const trend = computeTrend([
      makeRegister(4, { critical: 0, high: 1, medium: 0, low: 0 }),
      makeRegister(0, { critical: 0, high: 0, medium: 2, low: 0 }),
    ]);
    const out = renderTrend(trend);
    expect(out).toContain("Tendencia de deuda técnica");
    expect(out).toContain("\u25bc baja");
    expect(out).toContain("Velocidad de acumulación");
    expect(out).toContain("(1 → 0)");
  });
});

describe("comando trend", () => {
  it("falla con mensaje claro si no hay historial", async () => {
    const root = await makeProject({});
    const chunks: string[] = [];
    const code = await run(["trend", root], { write: (s: string) => chunks.push(s) } as never);
    expect(code).toBe(1);
    expect(chunks.join("")).toContain("Sin historial");
  });

  it("muestra la evolucion con historial guardado", async () => {
    const root = await makeProject({});
    await saveHistory(root, makeRegister(3, { critical: 0, high: 2, medium: 1, low: 0 }));
    await saveHistory(root, makeRegister(0, { critical: 0, high: 1, medium: 1, low: 0 }));
    const chunks: string[] = [];
    const code = await run(["trend", root], { write: (s: string) => chunks.push(s) } as never);
    expect(code).toBe(0);
    expect(chunks.join("")).toContain("Tendencia de deuda crítica (critical+high): \u25bc baja");
  });
});

describe("parseArgs trend", () => {
  it("reconoce el comando y exige ruta", async () => {
    const { parseArgs } = await import("../src/cli.js");
    expect(parseArgs(["trend", "/tmp/x"])).toEqual({
      kind: "trend",
      options: { target: "/tmp/x" },
    });
    expect(parseArgs(["trend"]).kind).toBe("error");
  });
});

describe("analyze guarda historial", () => {
  it("el comando analyze persiste el register en .debt-history", async () => {
    const root = await makeProject({ "src/a.ts": "export const A = 1;\n" });
    const chunks: string[] = [];
    await run(["analyze", root], { write: (s: string) => chunks.push(s) } as never);
    const points = await loadHistory(root);
    expect(points).toHaveLength(1);
    expect(points[0]!.register.project).toBeTruthy();
  });
});
