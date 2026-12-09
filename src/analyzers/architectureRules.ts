import path from "node:path";

import type { Analyzer } from "../core/engine.js";
import type { ScannedFile } from "../utils/fs.js";
import type { Finding } from "../core/types.js";

export const CONFIG_FILE = "debt-radar.config.json";

const JS_IMPORT_RE = /(?:from\s+|require\s*\(\s*|import\s+)["'](\.[^"']*)["']/g;
const PY_IMPORT_RE = /^\s*from\s+(\.(?:[\w.]+)?)\s+import/;

const RESOLVE_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".py"];

export function globToRegExp(glob: string): RegExp {
  const pattern = glob
    .split("**")
    .map((part) => part.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*"))
    .join(".*");
  return new RegExp(`^${pattern}$`);
}

interface ArchitectureRule {
  id: string;
  description: string;
  source: RegExp;
  forbidden: RegExp[];
}

function parseRules(raw: unknown): ArchitectureRule[] | null {
  if (typeof raw !== "object" || raw === null) return null;
  const rules = (raw as { rules?: unknown }).rules;
  if (!Array.isArray(rules)) return null;
  const parsed: ArchitectureRule[] = [];
  for (const entry of rules) {
    if (typeof entry !== "object" || entry === null) return null;
    const record = entry as Record<string, unknown>;
    const { id, description, source, forbiddenImports } = record;
    if (typeof id !== "string" || typeof source !== "string") return null;
    if (!Array.isArray(forbiddenImports)) return null;
    if (!forbiddenImports.every((glob): glob is string => typeof glob === "string")) return null;
    parsed.push({
      id,
      description: typeof description === "string" ? description : "",
      source: globToRegExp(source),
      forbidden: forbiddenImports.map(globToRegExp),
    });
  }
  return parsed;
}

interface RelativeImport {
  line: number;
  specifier: string;
  style: "js" | "py";
}

function scanRelativeImports(file: ScannedFile): RelativeImport[] {
  const found: RelativeImport[] = [];
  file.lines.forEach((line, index) => {
    for (const match of line.matchAll(JS_IMPORT_RE)) {
      found.push({ line: index + 1, specifier: match[1] ?? "", style: "js" });
    }
    const py = PY_IMPORT_RE.exec(line);
    if (py?.[1]) found.push({ line: index + 1, specifier: py[1], style: "py" });
  });
  return found;
}

function resolveImport(
  spec: string,
  style: "js" | "py",
  fromPath: string,
  existing: Set<string>,
): string | null {
  const dir = path.posix.dirname(fromPath);
  let target: string;
  if (style === "js") {
    target = path.posix.normalize(path.posix.join(dir, spec));
  } else {
    const dots = spec.match(/^\.+/)![0].length;
    const rest = spec
      .slice(dots)
      .split(".")
      .filter((segment) => segment.length > 0);
    let up = dir;
    for (let i = 1; i < dots; i++) {
      up = path.posix.dirname(up);
    }
    target = path.posix.normalize([up, ...rest].join("/"));
  }
  const candidates = [target];
  for (const ext of RESOLVE_EXTENSIONS) {
    candidates.push(target + ext, `${target}/index${ext}`);
  }
  candidates.push(`${target}/__init__.py`);
  return candidates.find((candidate) => existing.has(candidate)) ?? null;
}

export const architectureRulesAnalyzer: Analyzer = {
  id: "arquitectura/regla-rota",
  category: "arquitectura",
  run(ctx) {
    const configFile = ctx.files.find((file) => file.path === CONFIG_FILE);
    if (!configFile) return [];
    let rules: ArchitectureRule[] | null;
    try {
      rules = parseRules(JSON.parse(configFile.lines.join("\n")));
    } catch {
      rules = null;
    }
    if (rules === null) {
      return [
        {
          ruleId: "arquitectura/configuracion-invalida",
          title: `${CONFIG_FILE} no es una configuración de reglas válida`,
          severity: "low",
          category: "arquitectura",
          file: CONFIG_FILE,
          evidence:
            "El archivo no se pudo parsear como JSON o no cumple el esquema: { rules: [{ id, description, source, forbiddenImports }] }",
          whyDebt:
            "Las reglas de arquitectura declaradas dejan de ser ejecutables si la configuración está rota: la regla existe pero nadie la comprueba, que es el estado más peligroso.",
          impact:
            "Violaciones de capas entran al código sin ser detectadas y la confianza en el check de arquitectura se pierde silenciosamente.",
          remedy:
            "Corregir el esquema de debt-radar.json y añadir un test que valide la configuración para que el CI falle si se corrompe.",
          effort: "Bajo",
        },
      ];
    }

    const existing = new Set(ctx.files.map((file) => file.path));
    const findings: Finding[] = [];
    const seen = new Set<string>();
    for (const rule of rules) {
      for (const file of ctx.files) {
        if (!rule.source.test(file.path)) continue;
        for (const imported of scanRelativeImports(file)) {
          const target = resolveImport(imported.specifier, imported.style, file.path, existing);
          if (!target) continue;
          if (!rule.forbidden.some((forbidden) => forbidden.test(target))) continue;
          const key = `${rule.id}|${file.path}|${imported.line}|${target}`;
          if (seen.has(key)) continue;
          seen.add(key);
          findings.push({
            ruleId: `arquitectura/${rule.id}`,
            title:
              rule.description.length > 0
                ? `Regla rota: ${rule.description} (${rule.id})`
                : `Regla rota: ${rule.id}`,
            severity: "high",
            category: "arquitectura",
            file: file.path,
            lines: [imported.line, imported.line],
            evidence: `${file.path}:${imported.line} importa "${imported.specifier}" que resuelve a ${target}`,
            whyDebt:
              "Una regla de arquitectura declarada explícitamente está siendo violada. El acoplamiento entre capas es la forma más costosa de deuda: la lógica de negocio queda atada a detalles de UI o de infraestructura.",
            impact:
              "Cambiar la capa dependida obliga a cambiar la dependiente, los tests se vuelven lentos por dependencias innecesarias y cada feature arrastra módulos que no le corresponden.",
            remedy:
              "Invertir la dependencia: definir la interfaz (puerto) en la capa origen e implementar el adaptador en la capa destino, o mover la lógica compartida a un módulo neutro. Un PR por acoplamiento eliminado.",
            effort: "Medio",
          });
        }
      }
    }
    return findings;
  },
};
