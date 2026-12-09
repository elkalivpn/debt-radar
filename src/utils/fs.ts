import { promises as fs } from "node:fs";
import path from "node:path";

import { TEXT_EXTENSIONS } from "./extensions.js";

export const IGNORED_DIRS = new Set([
  ".debt",
  ".debt-history",
  "node_modules",
  ".git",
  "dist",
  "build",
  "out",
  "coverage",
  ".next",
  ".nuxt",
  ".venv",
  "venv",
  "__pycache__",
  "vendor",
  "target",
  ".gradle",
  ".idea",
  ".vscode",
  "Pods",
]);

const IGNORED_FILES = new Set([
  "package-lock.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "poetry.lock",
  "composer.lock",
  "Cargo.lock",
  "go.sum",
]);

const MAX_FILE_BYTES = 1_000_000;

export interface ScannedFile {
  path: string;
  absPath: string;
  lines: string[];
}

export async function walk(root: string): Promise<ScannedFile[]> {
  const files: ScannedFile[] = [];
  const walkDir = async (dir: string): Promise<void> => {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        await walkDir(abs);
      } else if (entry.isFile()) {
        if (IGNORED_FILES.has(entry.name)) continue;
        const ext = path.extname(entry.name).slice(1).toLowerCase();
        if (!TEXT_EXTENSIONS.has(ext)) continue;
        const stat = await fs.stat(abs);
        if (stat.size > MAX_FILE_BYTES) continue;
        const content = await fs.readFile(abs, "utf8");
        if (content.includes("\u0000")) continue;
        const rel = path.relative(root, abs).split(path.sep).join("/");
        files.push({ path: rel, absPath: abs, lines: content.split("\n") });
      }
    }
  };
  await walkDir(root);
  return files;
}
