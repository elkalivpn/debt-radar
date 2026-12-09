import type { Analyzer } from "../core/engine.js";
import { IGNORED_DIRS } from "../utils/fs.js";
import { TEXT_EXTENSIONS } from "../utils/extensions.js";
import type { Finding } from "../core/types.js";
import { CONFIG_FILE, globToRegExp } from "./architectureRules.js";

const CODE_DECLARATION_EXTENSIONS = new Set(["ts", "tsx", "js", "jsx", "mjs", "cjs"]);

const DECLARATION_PATTERNS = [
  /\b(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/,
  /\b(?:export\s+)?class\s+([A-Za-z_$][\w$]*)/,
  /\b(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=/,
];

const CALL_RE = /\b([a-zA-Z_$][\w$]{3,})\s*\(/g;

const TICKED_CALL_RE = /`([a-zA-Z_$][\w$]*)\s*\(/g;

const PATH_RE = /(?:\.{1,2}\/)?(?:\.?[\w@-]+\/)+[\w@.-]+\.[A-Za-z0-9]{1,8}/g;

const TRAILING_PUNCTUATION = /[.,;:)\]'"`]+$/g;

const STOPWORDS = new Set([
  "if",
  "for",
  "while",
  "switch",
  "catch",
  "return",
  "function",
  "class",
  "const",
  "let",
  "var",
  "new",
  "typeof",
  "await",
  "async",
  "throw",
  "else",
  "import",
  "export",
  "default",
  "this",
  "super",
  "case",
  "break",
  "continue",
  "delete",
  "void",
  "yield",
  "instanceof",
  "with",
  "do",
  "test",
  "spec",
  "http",
  "https",
  "npm",
  "npx",
  "node",
  "git",
  "echo",
  "grep",
  "bash",
  "ejemplo",
  "nota",
  "versión",
  "archivo",
]);

function collectDeclaredNames(ctx: Parameters<Analyzer["run"]>[0]): Set<string> {
  const names = new Set<string>();
  for (const file of ctx.files) {
    const ext = file.path.split(".").pop()?.toLowerCase() ?? "";
    if (!CODE_DECLARATION_EXTENSIONS.has(ext)) continue;
    for (const line of file.lines) {
      for (const pattern of DECLARATION_PATTERNS) {
        const match = pattern.exec(line);
        if (match?.[1]) names.add(match[1]);
      }
    }
  }
  return names;
}

function docsIgnorePatterns(ctx: Parameters<Analyzer["run"]>[0]): RegExp[] {
  const configFile = ctx.files.find((file) => file.path === CONFIG_FILE);
  if (!configFile) return [];
  try {
    const parsed = JSON.parse(configFile.lines.join("\n")) as { docsIgnore?: unknown };
    if (!Array.isArray(parsed.docsIgnore)) return [];
    return parsed.docsIgnore
      .filter((glob): glob is string => typeof glob === "string")
      .map(globToRegExp);
  } catch {
    return [];
  }
}

function isIgnoredPath(candidate: string): boolean {
  return candidate.split("/").some((segment) => IGNORED_DIRS.has(segment));
}

export const docsConsistencyAnalyzer: Analyzer = {
  id: "documentacion/referencia-fantasma",
  category: "documentación",
  run(ctx) {
    const declared = collectDeclaredNames(ctx);
    const existing = new Set(ctx.files.map((file) => file.path));
    const ignore = docsIgnorePatterns(ctx);
    const findings: Finding[] = [];

    for (const md of ctx.files.filter((file) => file.path.endsWith(".md"))) {
      const missingFiles = new Map<string, number>();
      const missingNames = new Map<string, number>();
      let inFence = false;
      md.lines.forEach((rawLine, index) => {
        if (/^\s*(```|~~~)/.test(rawLine)) {
          inFence = !inFence;
          return;
        }
        const line = rawLine
          .replace(/https?:\/\/\S+/g, "")
          .replace(/[_*]+([A-Za-z][^*_\n]*?)[_*]+/g, "$1");
        const isHeading = line.trimStart().startsWith("#");
        for (const match of line.matchAll(PATH_RE)) {
          const candidate = (match[0] ?? "").replace(TRAILING_PUNCTUATION, "").replace(/^\.\//, "");
          if (candidate.length < 4 || /[*{$<]/.test(candidate)) continue;
          if (candidate.startsWith("../")) continue;
          if (!candidate.includes("/")) continue;
          const ext = candidate.split(".").pop()?.toLowerCase() ?? "";
          if (!TEXT_EXTENSIONS.has(ext)) continue;
          if (isIgnoredPath(candidate)) continue;
          if (ignore.some((pattern) => pattern.test(candidate))) continue;
          if (existing.has(candidate)) continue;
          if (!missingFiles.has(candidate)) missingFiles.set(candidate, index + 1);
        }
        if (!isHeading && !inFence) {
          for (const match of line.matchAll(CALL_RE)) {
            const name = match[1] ?? "";
            if (!/[A-Z_$]/.test(name)) continue;
            if (STOPWORDS.has(name)) continue;
            if (declared.has(name)) continue;
            if (!missingNames.has(name)) missingNames.set(name, index + 1);
          }
        }
        for (const match of line.matchAll(TICKED_CALL_RE)) {
          const name = match[1] ?? "";
          if (name.length < 4 || STOPWORDS.has(name)) continue;
          if (declared.has(name)) continue;
          if (!missingNames.has(name)) missingNames.set(name, index + 1);
        }
      });

      if (missingFiles.size > 0) {
        const shown = [...missingFiles.entries()].slice(0, 10);
        findings.push({
          ruleId: "documentacion/archivo-inexistente",
          title: `La documentación referencia ${missingFiles.size} archivos que no existen`,
          severity: "medium",
          category: "documentación",
          file: md.path,
          evidence: `Sin correspondencia en el proyecto: ${shown
            .map(([candidate, line]) => `${candidate} (línea ${line})`)
            .join(", ")}${missingFiles.size > 10 ? "…" : ""}`,
          whyDebt:
            "La IA escribe documentación optimista: describe archivos y módulos como si existieran. Cada referencia rota es una señal de que los docs y el código divergieron en algún momento y nadie los reconcilió.",
          impact:
            "Un nuevo integrante (o un agente) sigue la documentación y pierde tiempo buscando código inexistente; peor aún, la confianza en los docs cae y dejan de usarse como fuente de verdad.",
          remedy:
            "Eliminar o corregir las referencias rotas y añadir al CI un check de consistencia de docs para cada PR que toque documentación o reestructura directorios.",
          effort: "Bajo",
        });
      }

      if (missingNames.size > 0) {
        const shown = [...missingNames.entries()].slice(0, 10);
        findings.push({
          ruleId: "documentacion/referencia-fantasma",
          title: `La documentación menciona ${missingNames.size} funciones o clases inexistentes`,
          severity: "low",
          category: "documentación",
          file: md.path,
          evidence: `Nombres sin declaración en el código: ${shown
            .map(([name, line]) => `${name} (línea ${line})`)
            .join(", ")}${missingNames.size > 10 ? "…" : ""}`,
          whyDebt:
            "Los ejemplos y APIs documentadas ya no coinciden con el código real: la doc describe una versión anterior del sistema. Es deuda documental que se cobra en cada onboarding y cada integración.",
          impact:
            "Se copian ejemplos que no compilan, se llama a APIs con firmas obsoletas y los agentes de IA alucinan interfaces 'documentadas' que nunca existieron.",
          remedy:
            "Actualizar los nombres a la API real o eliminar el ejemplo; para APIs públicas, añadir un test de ejemplo que compile y falle si la firma cambia.",
          effort: "Bajo",
        });
      }
    }
    return findings;
  },
};
