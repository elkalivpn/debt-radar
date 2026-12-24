import { describe, expect, it } from "vitest";

import { parseArgs, run } from "../src/cli.js";
import { makeProject } from "./helpers.js";

describe("parseArgs", () => {
  it("reconoce --help", () => {
    expect(parseArgs(["--help"]).kind).toBe("help");
    expect(parseArgs([]).kind).toBe("help");
  });

  it("rechaza comandos y argumentos desconocidos", () => {
    expect(parseArgs(["deploy", "."]).kind).toBe("error");
    expect(parseArgs(["analyze"]).kind).toBe("error");
    expect(parseArgs(["analyze", ".", "--wat"]).kind).toBe("error");
    expect(parseArgs(["analyze", ".", "--fail-on", "nope"]).kind).toBe("error");
  });

  it("acepta analyze con opciones válidas", () => {
    const parsed = parseArgs(["analyze", "./repo", "--out", "/tmp/r", "--fail-on", "high"]);
    expect(parsed.kind).toBe("analyze");
    if (parsed.kind === "analyze") {
      expect(parsed.options.target).toBe("./repo");
      expect(parsed.options.out).toBe("/tmp/r");
      expect(parsed.options.failOn).toBe("high");
    }
  });
});

describe("run", () => {
  it("genera informes md y json", async () => {
    const root = await makeProject({
      "src/index.ts": `export const add = (a: number, b: number): number => a + b;\n`,
    });
    const out = `${root}/reports`;
    const chunks: string[] = [];
    const stdout = {
      write: (chunk: string | Uint8Array) => {
        chunks.push(String(chunk));
        return true;
      },
    } as typeof process.stdout;
    const code = await run(["analyze", root, "--out", out], stdout);
    expect(code).toBe(0);
    const { readFile } = await import("node:fs/promises");
    expect(await readFile(`${out}/debt-register.md`, "utf8")).toContain("Resumen Ejecutivo");
    expect(await readFile(`${out}/debt-register.json`, "utf8")).toContain("findings");
    expect(chunks.join("")).toContain("Riesgo");
    expect(chunks.join("")).toContain("discussions/categories/ideas");
    expect(chunks.join("")).toContain("debt-radar/issues");
  });

  it("falla con --fail-on critical si hay hallazgos críticos", async () => {
    const root = await makeProject({
      "src/huge.ts": Array.from({ length: 1100 }, (_, i) => `step${i}();`).join("\n"),
    });
    const out = `${root}/reports`;
    const silent = { write: () => true } as typeof process.stdout;
    const code = await run(["analyze", root, "--out", out, "--fail-on", "critical"], silent);
    expect(code).toBe(1);
  });

  it("devuelve error para argumentos inválidos", async () => {
    const silent = { write: () => true } as typeof process.stdout;
    expect(await run(["analyze"], silent)).toBe(1);
    expect(await run(["nope"], silent)).toBe(1);
  });
});
