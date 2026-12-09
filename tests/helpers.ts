import { promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import type { AnalysisContext } from "../src/core/engine.js";
import { walk } from "../src/utils/fs.js";

export async function makeProject(files: Record<string, string>): Promise<string> {
  const root = await fs.mkdtemp(path.join(tmpdir(), "debtradar-"));
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(root, rel);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, content, "utf8");
  }
  return root;
}

export async function contextOf(files: Record<string, string>): Promise<AnalysisContext> {
  const root = await makeProject(files);
  return { root, project: "sample", files: await walk(root) };
}
