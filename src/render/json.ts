import type { DebtRegister } from "../core/types.js";

export function renderJson(register: DebtRegister): string {
  return `${JSON.stringify(register, null, 2)}\n`;
}
