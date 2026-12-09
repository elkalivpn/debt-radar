import { promises as fs } from "node:fs";
import path from "node:path";

import type { DebtRegister } from "./core/types.js";

export const HISTORY_DIR = ".debt-history";

export interface HistoryPoint {
  date: string;
  register: DebtRegister;
}

export function historyFileName(isoDate: string): string {
  return `report-${isoDate.slice(0, 10)}.json`;
}

export async function saveHistory(root: string, register: DebtRegister): Promise<boolean> {
  try {
    const dir = path.join(root, HISTORY_DIR);
    await fs.mkdir(dir, { recursive: true });
    const file = path.join(dir, historyFileName(register.analyzedAt));
    await fs.writeFile(file, JSON.stringify(register, null, 2), "utf8");
    return true;
  } catch {
    return false;
  }
}

function parseRegister(content: string): HistoryPoint | null {
  try {
    const parsed = JSON.parse(content) as Partial<DebtRegister>;
    if (!Array.isArray(parsed.findings) || !parsed.totals || !parsed.analyzedAt) return null;
    const date = historyFileName(parsed.analyzedAt).slice(7, 17);
    return { date, register: parsed as DebtRegister };
  } catch {
    return null;
  }
}

export async function loadHistory(root: string, limit = 5): Promise<HistoryPoint[]> {
  let entries: string[];
  try {
    entries = await fs.readdir(path.join(root, HISTORY_DIR));
  } catch {
    return [];
  }
  const points: HistoryPoint[] = [];
  for (const entry of entries) {
    if (!entry.startsWith("report-") || !entry.endsWith(".json")) continue;
    try {
      const content = await fs.readFile(path.join(root, HISTORY_DIR, entry), "utf8");
      const point = parseRegister(content);
      if (point) points.push(point);
    } catch {
      continue;
    }
  }
  points.sort((a, b) => a.register.analyzedAt.localeCompare(b.register.analyzedAt));
  return points.slice(-limit);
}
