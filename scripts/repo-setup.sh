#!/usr/bin/env bash
# Configura en un solo paso todo lo que el sandbox no puede hacer:
# descripción, topics, Discussions y Release.
# Requisito: `gh` autenticado con permisos de admin del repo.
set -euo pipefail

REPO="elkalivpn/debt-radar"

echo "==> 1/4 Descripción y homepage"
gh repo edit "$REPO" \
  --description "Audit technical debt in AI-generated code. Language-agnostic, zero deps, optional tree-sitter semantic detection. npx debt-radar analyze ." \
  --homepage "https://www.npmjs.com/package/debt-radar"

echo "==> 2/4 Topics (descubribilidad en GitHub)"
gh api "repos/$REPO/topics" -X PUT \
  -f names[]=technical-debt \
  -f names[]=ai \
  -f names[]=code-audit \
  -f names[]=static-analysis \
  -f names[]=cli \
  -f names[]=tree-sitter \
  -f names[]=code-quality \
  -f names[]=ai-generated-code \
  -f names[]=developer-tools \
  -f names[]=vibe-coding

echo "==> 3/4 Activar Discussions"
gh api "repos/$REPO" -X PATCH -f has_discussions=true

echo "==> 4/4 Release v0.1.0"
if gh release view v0.1.0 --repo "$REPO" >/dev/null 2>&1; then
  echo "    La release v0.1.0 ya existe; se omite."
else
  gh release create v0.1.0 --repo "$REPO" \
    --title "debt-radar v0.1.0" \
    --notes "## Primera versión pública

Auditoría de deuda técnica en proyectos generados por IA: \`npx debt-radar analyze .\`

- **analyze**: reglas textuales language-agnostic + debt register con evidencia, impacto, remedio y esfuerzo por hallazgo
- **diff**: debt gate por PR — deuda nueva vs. preexistente, presupuesto configurable (0/0/0/0)
- **trend**: historial diario y evolución de la deuda
- **plugins AST opcionales**: duplicación semántica con tree-sitter (TS/JS/TSX/Python) y funciones gigantes en Python
- **conciencia de agente**: reglas específicas para Cursor, Copilot, Windsurf y agentes custom
- **GitHub Action**: \`uses: elkalivpn/debt-radar@v0.1\`

📦 npm: https://www.npmjs.com/package/debt-radar"
fi

echo ""
echo "✅ Repo configurado. Pendiente manual (solo hay UI para esto):"
echo "   Sube docs/social-preview.png en: https://github.com/$REPO/settings/social-preview"
echo "   Siguiente paso: lanzar con docs/LAUNCH.md."
