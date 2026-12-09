import { promises as fs } from "node:fs";
import path from "node:path";

import { analyze } from "./core/engine.js";
import { SEVERITY_ORDER, type Severity } from "./core/types.js";
import { renderJson } from "./render/json.js";
import { renderMarkdown, riskLevel } from "./render/markdown.js";

export interface AnalyzeOptions {
  target: string;
  out: string | null;
  failOn: Severity | null;
}

export type Parsed =
  | { kind: "help" }
  | { kind: "analyze"; options: AnalyzeOptions }
  | { kind: "error"; message: string };

export const USAGE = `Uso: debt-radar analyze <ruta> [--out <directorio>] [--fail-on <severidad>]

Comandos:
  analyze <ruta>   Analiza el proyecto en <ruta> y genera debt-register.md y .json

Opciones:
  --out <dir>              Directorio de salida de los informes (por defecto, la propia ruta)
  --fail-on <severidad>    Exit code 1 si existe un hallazgo de esa severidad o superior
                           (critical | high | medium | low)
  -h, --help               Muestra esta ayuda`;

function isSeverity(value: string): value is Severity {
  return value in SEVERITY_ORDER;
}

export function parseArgs(argv: string[]): Parsed {
  if (argv.length === 0 || argv.includes("--help") || argv.includes("-h")) {
    return { kind: "help" };
  }
  if (argv[0] !== "analyze") {
    return { kind: "error", message: `Comando desconocido: ${argv[0]}` };
  }
  const target = argv[1];
  if (!target) {
    return { kind: "error", message: "Falta la ruta del proyecto a analizar" };
  }
  let out: string | null = null;
  let failOn: Severity | null = null;
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--out") {
      const value = argv[i + 1];
      if (!value) return { kind: "error", message: "--out requiere un directorio" };
      out = value;
      i += 1;
    } else if (arg === "--fail-on") {
      const value = argv[i + 1];
      if (!value || !isSeverity(value)) {
        return { kind: "error", message: "--fail-on requiere: critical | high | medium | low" };
      }
      failOn = value;
      i += 1;
    } else {
      return { kind: "error", message: `Argumento desconocido: ${arg}` };
    }
  }
  return { kind: "analyze", options: { target, out, failOn } };
}

export async function run(argv: string[], stdout = process.stdout): Promise<number> {
  const parsed = parseArgs(argv);
  if (parsed.kind === "help") {
    stdout.write(`${USAGE}\n`);
    return 0;
  }
  if (parsed.kind === "error") {
    stdout.write(`Error: ${parsed.message}\n\n${USAGE}\n`);
    return 1;
  }
  const { target, out, failOn } = parsed.options;
  const register = await analyze(target);
  const outDir = out ?? target;
  await fs.mkdir(outDir, { recursive: true });
  const mdPath = path.join(outDir, "debt-register.md");
  const jsonPath = path.join(outDir, "debt-register.json");
  await fs.writeFile(mdPath, renderMarkdown(register), "utf8");
  await fs.writeFile(jsonPath, renderJson(register), "utf8");
  const totals = register.totals;
  stdout.write(
    `Riesgo ${riskLevel(register)}: ${totals.critical} críticos, ${totals.high} altos, ` +
      `${totals.medium} medios, ${totals.low} bajos\n` +
      `Informe: ${mdPath}\nJSON: ${jsonPath}\n`,
  );
  if (failOn) {
    const limit = SEVERITY_ORDER[failOn];
    const breached = register.findings.some((finding) => SEVERITY_ORDER[finding.severity] <= limit);
    if (breached) return 1;
  }
  return 0;
}
