#!/usr/bin/env bash
# Genera un proyecto demo con deuda real y lo analiza con debt-radar.
# Útil para capturas de pantalla del lanzamiento (salida real, no mock).
set -euo pipefail

DEMO="${1:-debt-radar-demo}"
rm -rf "$DEMO"
mkdir -p "$DEMO/src" "$DEMO/tests"

# Archivo con TODOs, dependencia fantasma y copia duplicada
cat > "$DEMO/src/checkout.ts" <<'EOF'
// TODO: validar cupones (pendiente desde el sprint 3)
// FIXME: el descuento se aplica dos veces si hay cupón duplicado
export function checkout(items: string[], coupon: string) {
  let total = 0;
  for (const i of items) {
    total += price(i);
  }
  if (coupon) {
    total = total * 0.9;
    total = total * 0.9;
  }
  return total;
}

function price(item: string): number {
  const table: Record<string, number> = { a: 1, b: 2, c: 3 };
  if (!table[item]) return 0;
  if (item === "a") return table["a"];
  if (item === "b") return table["b"];
  if (item === "c") return table["c"];
  return 0;
}
EOF

# Duplicación semántica: misma estructura, nombres distintos
cat > "$DEMO/src/invoice.ts" <<'EOF'
export function calcInvoice(lines: string[], promo: string) {
  let amount = 0;
  for (const l of lines) {
    amount += rate(l);
  }
  if (promo) {
    amount = amount * 0.85;
    amount = amount * 0.85;
  }
  return amount;
}

function rate(line: string): number {
  const values: Record<string, number> = { x: 5, y: 6, z: 7 };
  if (!values[line]) return 0;
  if (line === "x") return values["x"];
  if (line === "y") return values["y"];
  if (line === "z") return values["z"];
  return 0;
}
EOF

# Test débil
cat > "$DEMO/tests/checkout.test.ts" <<'EOF'
it("checkout works", () => {
  expect(true).toBe(true);
});
EOF

# Dependencia fantasma
cat > "$DEMO/package.json" <<'EOF'
{
  "name": "debt-radar-demo",
  "version": "1.0.0",
  "dependencies": {
    "moment": "^2.30.1"
  }
}
EOF

npx -y debt-radar@0.1.0 analyze "$DEMO"
echo ""
echo "Debt register: $DEMO/debt-register.md"
