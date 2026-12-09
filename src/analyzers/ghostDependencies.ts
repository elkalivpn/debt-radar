import type { Analyzer } from "../core/engine.js";
import type { Finding } from "../core/types.js";

const JS_EXTENSIONS = new Set(["js", "jsx", "ts", "tsx", "mjs", "cjs", "vue", "svelte"]);

const TOOLING_EXACT = new Set([
  "typescript",
  "eslint",
  "prettier",
  "vitest",
  "jest",
  "mocha",
  "chai",
  "webpack",
  "vite",
  "rollup",
  "esbuild",
  "ts-node",
  "tsx",
  "nodemon",
  "husky",
  "lint-staged",
  "commitlint",
  "concurrently",
  "npm-run-all",
  "cross-env",
  "rimraf",
  "playwright",
  "cypress",
  "pyright",
  "mypy",
  "ruff",
  "black",
  "flake8",
  "isort",
  "pytest",
  "golangci-lint",
]);

const TOOLING_PREFIX = [
  "@types/",
  "@eslint/",
  "@typescript-eslint/",
  "@vitest/",
  "@jest/",
  "@babel/",
  "@playwright/",
  "@testing-library/",
  "@commitlint/",
  "babel-",
  "eslint-",
  "prettier-",
  "eslint",
  "prettier",
];

function isTooling(name: string): boolean {
  if (TOOLING_EXACT.has(name)) return true;
  return TOOLING_PREFIX.some((prefix) => name.startsWith(prefix));
}

function packageName(importPath: string): string {
  const parts = importPath.split("/");
  return importPath.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]!;
}

interface Manifest {
  file: string;
  deps: Map<string, string>;
}

function collectJsManifests(
  ctx: Parameters<Analyzer["run"]>[0],
): Array<{ manifest: Manifest; content: string }> {
  const manifests: Array<{ manifest: Manifest; content: string }> = [];
  for (const file of ctx.files) {
    if (!file.path.endsWith("package.json")) continue;
    try {
      const parsed = JSON.parse(file.lines.join("\n")) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      const deps = new Map<string, string>([
        ...Object.entries(parsed.dependencies ?? {}),
        ...Object.entries(parsed.devDependencies ?? {}),
      ]);
      if (deps.size > 0) manifests.push({ manifest: { file: file.path, deps }, content: "" });
    } catch {
      continue;
    }
  }
  return manifests;
}

function collectImportedPackages(ctx: Parameters<Analyzer["run"]>[0]): Set<string> {
  const imported = new Set<string>();
  const importRe = /(?:from\s+|import\s+|require\s*\(\s*)["']([^"']+)["']/g;
  for (const file of ctx.files) {
    const ext = file.path.split(".").pop()?.toLowerCase() ?? "";
    if (!JS_EXTENSIONS.has(ext)) continue;
    const content = file.lines.join("\n");
    for (const match of content.matchAll(importRe)) {
      const spec = match[1];
      if (!spec || spec.startsWith(".") || spec.startsWith("/")) continue;
      imported.add(packageName(spec));
    }
  }
  return imported;
}

export const ghostDependenciesAnalyzer: Analyzer = {
  id: "dependencias/fantasma",
  category: "dependencias",
  run(ctx) {
    const findings: Finding[] = [];
    const jsManifests = collectJsManifests(ctx);
    const imported = collectImportedPackages(ctx);

    for (const { manifest } of jsManifests) {
      const ghosts = [...manifest.deps.keys()]
        .filter((name) => !isTooling(name) && !imported.has(name))
        .sort();
      if (ghosts.length === 0) continue;
      const shown = ghosts.slice(0, 10);
      findings.push({
        ruleId: "dependencias/fantasma",
        title: `${ghosts.length} dependencias declaradas sin ningún uso detectado`,
        severity: "medium",
        category: "dependencias",
        file: manifest.file,
        evidence: `Sin importaciones: ${shown.join(", ")}${ghosts.length > 10 ? "…" : ""}`,
        whyDebt:
          "La IA añade paquetes 'por si acaso' o deja de usarlos tras un cambio de rumbo. Una dependencia fantasma amplía la superficie de ataque, ralentiza instalaciones y puede bloquear actualizaciones del resto del stack.",
        impact:
          "Riesgo de seguridad por paquetes sin parchear, builds más lentos y 'dependency hell' cuando dos features exigen versiones incompatibles.",
        remedy:
          "Verificar cada paquete con una búsqueda global (puede cargarse dinámicamente), eliminar los confirmados como no usados y añadir una regla de CI (por ejemplo knip o depcheck) que impida que vuelvan a aparecer.",
        effort: "Bajo",
      });
    }

    const versions = new Map<string, Map<string, Set<string>>>();
    for (const { manifest } of jsManifests) {
      for (const [name, version] of manifest.deps) {
        const byVersion = versions.get(name) ?? new Map<string, Set<string>>();
        const files = byVersion.get(version) ?? new Set<string>();
        files.add(manifest.file);
        byVersion.set(version, files);
        versions.set(name, byVersion);
      }
    }
    for (const [name, byVersion] of versions) {
      if (byVersion.size < 2) continue;
      const detail = [...byVersion.entries()]
        .map(([version, files]) => `${version} en ${[...files].join(", ")}`)
        .join(" | ");
      const firstFile = [...byVersion.values()][0]!.values().next().value;
      findings.push({
        ruleId: "dependencias/versiones-divergentes",
        title: `La dependencia ${name} está declarada con ${byVersion.size} versiones distintas`,
        severity: "medium",
        category: "dependencias",
        ...(firstFile ? { file: firstFile } : {}),
        evidence: detail,
        whyDebt:
          "Monorepos generados por IA duplican manifests y cada uno congela su propia versión. Dos copias del mismo paquete con versiones distintas producen comportamientos que solo difieren en producción.",
        impact:
          "Bugs imposibles de reproducir (funciona en un paquete y falla en otro), peso duplicado en el bundle y errores sutiles de tipado o API entre módulos.",
        remedy:
          "Unificar la versión en la raíz del workspace (resolutions/overrides o hoisting con workspaces) y añadir un check de CI que falle si el mismo paquete aparece con dos versiones.",
        effort: "Bajo",
      });
    }

    return findings;
  },
};
