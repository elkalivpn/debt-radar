import type { Finding, Severity } from "../core/types.js";

export const SEVERITY_LABEL: Record<Severity, string> = {
  critical: "CRÍTICO",
  high: "ALTO",
  medium: "MEDIO",
  low: "BAJO",
};

export function location(finding: Finding): string {
  if (!finding.file) return "—";
  const base = `\`${finding.file}\``;
  return finding.lines ? `${base}:${finding.lines[0]}-${finding.lines[1]}` : base;
}
