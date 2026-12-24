import { promises as fs } from "node:fs";
import path from "node:path";

import { analyze } from "./core/engine.js";
import {
  budgetBreaches,
  diffRegisters,
  hasFindingAtLeast,
  parseBudget,
  type BudgetBreach,
  type DiffResult,
} from "./core/diff.js";
import { emptyTotals, SEVERITY_ORDER, type DebtRegister, type Severity } from "./core/types.js";
import { computeTrend } from "./core/trend.js";
import { loadHistory, saveHistory } from "./history.js";
import { renderDiffMarkdown } from "./render/diff.js";
import { renderJson } from "./render/json.js";
import { renderMarkdown, riskLevel } from "./render/markdown.js";
import { renderTrend } from "./render/trend.js";

export const FEEDBACK_NOTE =
  "¿Te resultó útil debt-radar? Cuéntanos: https://github.com/elkalivpn/debt-radar/discussions/categories/ideas\n" +
  "Bugs e ideas de mejora: https://github.com/elkalivpn/debt-radar/issues\n";

export interface AnalyzeOptions {
  target: string;
  out: string | null;
  failOn: Severity | null;
}

export interface DiffOptions {
  baseline: string;
  current: string;
  failOnNew: Severity | null;
  config: string | null;
}

export interface TrendOptions {
  target: string;
}

export type Parsed =
  | { kind: "help" }
  | { kind: "analyze"; options: AnalyzeOptions }
  | { kind: "diff"; options: DiffOptions }
  | { kind: "trend"; options: TrendOptions }
  | { kind: "error"; message: string };

export const USAGE = `Uso: debt-radar <comando> [opciones]

Comandos:
  analyze <ruta>                        Analiza el proyecto en <ruta> y genera debt-register.md y .json
  diff <baseline.json> <current.json>   Compara dos debt registers y reporta deuda nueva vs. resuelta
  trend <ruta>                          Muestra la evolución de la deuda usando los últimos 5 reportes
                                        guardados en <ruta>/.debt-history/

Opciones de analyze:
  --out <dir>              Directorio de salida de los informes (por defecto, la propia ruta)
  --fail-on <severidad>    Exit code 1 si existe un hallazgo de esa severidad o superior
                           (critical | high | medium | low)

Opciones de diff:
  --fail-on-new <sev>      Exit code 1 si existe deuda nueva de esa severidad o superior
  --config <ruta>          debt-radar.config.json para validar el presupuesto de deuda
  -h, --help               Muestra esta ayuda`;

function isSeverity(value: string): value is Severity {
  return value in SEVERITY_ORDER;
}

function parseAnalyzeArgs(argv: string[]): Parsed {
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

function parseDiffArgs(argv: string[]): Parsed {
  const baseline = argv[1];
  const current = argv[2];
  if (!baseline || !current) {
    return { kind: "error", message: "diff requiere <baseline.json> <current.json>" };
  }
  let failOnNew: Severity | null = null;
  let config: string | null = null;
  for (let i = 3; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--fail-on-new") {
      const value = argv[i + 1];
      if (!value || !isSeverity(value)) {
        return { kind: "error", message: "--fail-on-new requiere: critical | high | medium | low" };
      }
      failOnNew = value;
      i += 1;
    } else if (arg === "--config") {
      const value = argv[i + 1];
      if (!value) return { kind: "error", message: "--config requiere una ruta" };
      config = value;
      i += 1;
    } else {
      return { kind: "error", message: `Argumento desconocido: ${arg}` };
    }
  }
  return { kind: "diff", options: { baseline, current, failOnNew, config } };
}

export function parseArgs(argv: string[]): Parsed {
  if (argv.length === 0 || argv.includes("--help") || argv.includes("-h")) {
    return { kind: "help" };
  }
  if (argv[0] === "analyze") return parseAnalyzeArgs(argv);
  if (argv[0] === "diff") return parseDiffArgs(argv);
  if (argv[0] === "trend") {
    const target = argv[1];
    if (!target) return { kind: "error", message: "Falta la ruta del proyecto" };
    return { kind: "trend", options: { target } };
  }
  return { kind: "error", message: `Comando desconocido: ${argv[0]}` };
}

async function readRegister(file: string, label: string): Promise<DebtRegister> {
  let content: string;
  try {
    content = await fs.readFile(file, "utf8");
  } catch {
    throw new Error(`No se pudo leer el ${label}: ${file}`);
  }
  const parsed = JSON.parse(content) as Partial<DebtRegister>;
  if (!Array.isArray(parsed.findings)) {
    throw new Error(`El ${label} no es un debt register válido: ${file}`);
  }
  const totals = emptyTotals();
  for (const finding of parsed.findings) {
    totals[finding.severity] += 1;
  }
  return { ...(parsed as DebtRegister), totals };
}

async function runDiff(options: DiffOptions, stdout: NodeJS.WritableStream): Promise<number> {
  let baseline: DebtRegister;
  let current: DebtRegister;
  let breaches: BudgetBreach[] = [];
  try {
    baseline = await readRegister(options.baseline, "baseline");
    current = await readRegister(options.current, "registro actual");
    if (options.config) {
      const content = await fs.readFile(options.config, "utf8");
      const budget = parseBudget(JSON.parse(content));
      if (budget) {
        breaches = budgetBreaches(current.totals, budget);
      }
    }
  } catch (error) {
    stdout.write(`Error: ${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
  const result: DiffResult = diffRegisters(baseline, current);
  stdout.write(renderDiffMarkdown(current, result, breaches));
  if (options.failOnNew && hasFindingAtLeast(result.newFindings, options.failOnNew)) return 1;
  if (breaches.length > 0) return 1;
  return 0;
}

async function runTrend(options: TrendOptions, stdout: NodeJS.WritableStream): Promise<number> {
  const points = await loadHistory(options.target, 5);
  if (points.length === 0) {
    stdout.write(
      `Sin historial en ${path.join(options.target, ".debt-history")}. Ejecuta 'debt-radar analyze' primero (cada análisis guarda un reporte diario).\n`,
    );
    return 1;
  }
  stdout.write(renderTrend(computeTrend(points.map((point) => point.register))));
  return 0;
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
  if (parsed.kind === "diff") {
    return runDiff(parsed.options, stdout);
  }
  if (parsed.kind === "trend") {
    return runTrend(parsed.options, stdout);
  }
  const { target, out, failOn } = parsed.options;
  const register = await analyze(target);
  const outDir = out ?? target;
  await fs.mkdir(outDir, { recursive: true });
  const mdPath = path.join(outDir, "debt-register.md");
  const jsonPath = path.join(outDir, "debt-register.json");
  await fs.writeFile(mdPath, renderMarkdown(register), "utf8");
  await fs.writeFile(jsonPath, renderJson(register), "utf8");
  const saved = await saveHistory(target, register);
  if (!saved) {
    stdout.write(
      "Aviso: no se pudo guardar el historial (.debt-history); el análisis continúa sin él.\n",
    );
  }
  const totals = register.totals;
  stdout.write(
    `Riesgo ${riskLevel(register)}: ${totals.critical} críticos, ${totals.high} altos, ` +
      `${totals.medium} medios, ${totals.low} bajos\n` +
      `Informe: ${mdPath}\nJSON: ${jsonPath}\n`,
  );
  stdout.write(FEEDBACK_NOTE);
  if (failOn && hasFindingAtLeast(register.findings, failOn)) return 1;
  return 0;
}
