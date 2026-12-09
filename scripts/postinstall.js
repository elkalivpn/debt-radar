#!/usr/bin/env node
// postinstall: notifica al usuario sobre las dependencias opcionales de AST.

import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const reset = "\x1b[0m";
const yellow = "\x1b[33m";
const cyan = "\x1b[36m";

console.log("\n" + yellow + "🚀 debt-radar instalado correctamente!" + reset);

let hasTreeSitter = existsSync(path.join(here, "../node_modules/tree-sitter"));
if (!hasTreeSitter) {
  try {
    createRequire(import.meta.url).resolve("tree-sitter/package.json");
    hasTreeSitter = true;
  } catch {
    hasTreeSitter = false;
  }
}

if (!hasTreeSitter) {
  console.log("\n" + cyan + "💡 ¿Quieres ir más allá? Activa la detección semántica AST." + reset);
  console.log(
    "   Esto permite detectar duplicación de código aunque se hayan cambiado los nombres de variables.",
  );
  console.log("\n   Ejecuta:");
  console.log(
    "   " + yellow + "npm install tree-sitter tree-sitter-typescript tree-sitter-python" + reset,
  );
  console.log("   (Requiere herramientas de compilación: make, gcc/clang)");
} else {
  console.log("\n" + cyan + "✨ ¡AST detectado! La detección semántica está activa." + reset);
}

console.log("");
