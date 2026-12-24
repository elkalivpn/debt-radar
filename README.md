# debt-radar

[![npm version](https://img.shields.io/npm/v/debt-radar.svg)](https://www.npmjs.com/package/debt-radar)
[![npm downloads](https://img.shields.io/npm/dm/debt-radar.svg)](https://www.npmjs.com/package/debt-radar)
[![CI](https://github.com/elkalivpn/debt-radar/actions/workflows/ci.yml/badge.svg)](https://github.com/elkalivpn/debt-radar/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/elkalivpn/debt-radar.svg?style=social)](https://github.com/elkalivpn/debt-radar/stargazers)

**English TL;DR:** `debt-radar` audits technical debt in AI-generated codebases — in any language, with zero runtime dependencies. Every finding ships with evidence (`file:line`), why it's debt, its impact, a concrete remedy and effort. Optional tree-sitter plugins catch semantic duplication even when variables were renamed. Try it in any repo:

```bash
npx debt-radar analyze .
```

---

Herramienta de comprobación de deuda técnica en proyectos construidos por agentes de IA.

Analiza un repositorio local, detecta los atajos que hoy funcionan pero que mañana encarecen mantener, escalar o evolucionar el sistema, y genera un **debt register** accionable: cada hallazgo incluye evidencia (`archivo:línea`), por qué es deuda, impacto, solución propuesta y esfuerzo estimado.

## Arranque rápido (30 segundos)

```bash
# Auditar cualquier proyecto, sin instalar nada
npx debt-radar analyze /ruta/al/proyecto

# Modo gate: exit 1 si hay deuda crítica o alta
npx debt-radar analyze . --fail-on high

# Evolución de la deuda en los últimos 5 análisis
npx debt-radar trend .
```

Sin instalación global, sin dependencias de runtime, sin config obligatoria. Las gramáticas opcionales de tree-sitter (detección semántica) se instalan aparte y su ausencia nunca rompe nada.

## Instalación

```bash
npm install
npm run build
node dist/index.js --help
```

## Uso

```bash
# Analizar un proyecto (genera debt-register.md y debt-register.json en el propio proyecto)
node dist/index.js analyze /ruta/al/proyecto

# Escribir los informes en otro directorio
node dist/index.js analyze /ruta/al/proyecto --out /ruta/informes

# Modo gate de CI: exit code 1 si existe deuda crítica o alta
node dist/index.js analyze /ruta/al/proyecto --fail-on high

# Comparar dos debt registers (deuda nueva vs. resuelta)
node dist/index.js diff reports/base/debt-register.json reports/head/debt-register.json \
  --config debt-radar.config.json --fail-on-new high

# Evolución de la deuda usando los últimos 5 reportes guardados en .debt-history/
node dist/index.js trend /ruta/al/proyecto
```

## Qué detecta (MVP)

| Regla                          | Categoría     | Qué busca                                                             |
| ------------------------------ | ------------- | --------------------------------------------------------------------- |
| `duplicacion/masiva`           | duplicación   | Bloques de 6+ líneas idénticos en varias ubicaciones                  |
| `tamano/archivo-gigante`       | tamaño        | Archivos de código con 400/700/1000+ líneas                           |
| `mantenimiento/todo-acumulado` | mantenimiento | Acumulación de TODO/FIXME/HACK sin registrar                          |
| `dependencias/fantasma`        | dependencias  | Paquetes declarados sin uso y versiones divergentes del mismo paquete |
| `tests/sin-asserts`            | tests         | Suites que declaran tests pero no validan nada                        |
| `arquitectura/regla-rota`      | arquitectura  | Imports que violan las reglas de capas de `debt-radar.config.json`    |
| `documentacion/*`              | documentación | Referencias en `.md` a archivos o funciones que no existen            |

## Reglas de arquitectura y verificación de docs

Crea un `debt-radar.config.json` opcional en la raíz del proyecto analizado:

```json
{
  "rules": [
    {
      "id": "no-ui-in-core",
      "description": "El núcleo de negocio no puede importar UI",
      "source": "src/core/**",
      "forbiddenImports": ["src/ui/**", "src/components/**"]
    },
    {
      "id": "no-db-in-api",
      "description": "La API no debe acceder a DB directamente",
      "source": "src/api/**",
      "forbiddenImports": ["src/db/**"]
    }
  ],
  "docsIgnore": ["src/analyzers/miRegla.ts"]
}
```

- Cada violación de una regla de capas se reporta con severidad `high` y remedio propuesto.
- `docsIgnore` excluye rutas de la verificación de documentación (ejemplos, plantillas).
- `budget` fija el máximo de hallazgos totales por severidad; el gate de PR falla si se excede.
- `agent` (opcional) declara qué agente de IA generó el proyecto y activa reglas específicas (ver "Conciencia de agente").
- Sin config, ninguno de estos analizadores reporta nada.

## Conciencia de agente

Campo opcional `agent` en `debt-radar.config.json`: al declarar qué agente generó el código, la auditoría aplica reglas específicas de ese flujo de trabajo y atribuye cada hallazgo a su patrón de origen:

```json
{
  "agent": "cursor",
  "rules": ["…"]
}
```

| Valor de `agent` | Reglas que se activan                                                                                             |
| ---------------- | ----------------------------------------------------------------------------------------------------------------- |
| `cursor`         | Referencias `@archivo` en comentarios que no existen en el workspace (medium); uso excesivo de `@menciones` (low) |
| `copilot`        | Andamiaje genérico repetido en archivos de test — bloques idénticos de 4+ líneas copiados 3+ veces (medium)       |
| `windsurf`       | Rutas huérfanas en `.windsurf/rules/` y `.windsurfrules` (medium); marcadores `cascade:` sin resolver (low)       |
| cualquier otro   | Regla genérica de código generado: archivos con 5+ comentarios de marcadores tipo `generated by` (low)            |

El campo es opcional: si no existe, el analizador de reglas de agente no reporta nada. Los hallazgos usan la categoría `agente`, así que puedes filtrar el debt register por origen.

## Análisis AST opcional (Fase 4)

De forma opcional, debt-radar puede analizar la **estructura real del código** con tree-sitter para detectar lo que las heurísticas de texto no ven:

| Regla                              | Lenguaje  | Severidad | Qué busca                                                            |
| ---------------------------------- | --------- | --------- | -------------------------------------------------------------------- |
| `duplicacion/semantica-typescript` | ts/js/tsx | high      | Funciones/clases con estructura AST idéntica pero nombres distintos  |
| `duplicacion/semantica-python`     | py        | high      | Igual que la anterior, para Python                                   |
| `tamano/funcion-gigante`           | py        | med/high  | Funciones con 150+/300+ nodos AST (acumulación de responsabilidades) |

**Instalación (opcional):**

```bash
npm install          # las gramáticas van en optionalDependencies; npm avisa si no compilan pero no rompe
npm run build
```

Tras instalar, un script `postinstall` informa si la detección semántica AST está activa y cómo activarla si no lo está.

Las gramáticas (`tree-sitter`, `tree-sitter-typescript`, `tree-sitter-python`) requieren toolchain de compilación nativa (make, g++, python3). Sin ellas, la herramienta funciona exactamente igual con las heurísticas de texto: la carga de plugins es dinámica y cualquier fallo se degrada en silencio, nunca en error.

Límites del análisis AST: las unidades se comparan al nivel topmost (no se desciende dentro de funciones anidadas), y las copias semánticamente idénticas con divergencia intencional pueden producir falsos positivos (el remedio sugiere documentar la divergencia en un ADR).

## Historial y tendencia (Fase 5)

Cada `analyze` guarda un snapshot diario del debt register en `<proyecto>/.debt-history/report-YYYY-MM-DD.json`. Es opcional y silencioso: si no se puede escribir, el análisis continúa. El comando `trend` lee los últimos 5 reportes y muestra la evolución:

```text
📈 Tendencia de deuda técnica (últimos 5 reporte(s))

| Fecha      | CRÍTICO | ALTO | MEDIO | BAJO | Total | Evolución           |
|------------|---------|------|-------|------|-------|---------------------|
| 2026-12-05 | 1       | 3    | 4     | 2    | 10    | ████████████████████ |
| 2026-12-06 | 0       | 3    | 4     | 2    | 9     | ██████████████████   |
| 2026-12-07 | 0       | 2    | 3     | 2    | 7     | ██████████████       |
| 2026-12-08 | 0       | 1    | 3     | 1    | 5     | ██████████           |
| 2026-12-09 | 0       | 0    | 2     | 1    | 3     | ██████               |

- Tendencia de deuda crítica (critical+high): ▼ baja (4 → 0)
- Velocidad de acumulación: -1.75 hallazgos/día
- ✅ La deuda total disminuye: buen ritmo de pago.
```

- **Tendencia crítica:** compara `critical + high` entre el reporte más antiguo y el más reciente del periodo.
- **Velocidad de acumulación:** delta de hallazgos totales por día; positivo = la deuda crece (señal para reservar sprint de pago), negativo = se está pagando.

## Debt Gate en CI (Fase 3)

El workflow `.github/workflows/debt-gate.yml` corre en cada pull request: analiza la rama base y el head del PR con la misma versión de la herramienta, compara los registers con `debt-radar diff` y comenta en el PR la deuda **nueva** vs. la **resuelta**. Falla solo si hay deuda nueva ≥ `high` o si el `budget` de `debt-radar.config.json` queda excedido; la deuda preexistente no bloquea.

Las heurísticas son _language-agnostic_ (funcionan sobre cualquier lenguaje textual de código). El diseño acepta falsos positivos antes que falsos negativos: preferimos reportar un riesgo dudoso a silenciar uno real.

### GitHub Action (una línea en tu workflow)

No necesitas mantener el workflow del gate: usa la acción del Marketplace:

```yaml
- uses: elkalivpn/debt-radar@v0.1
  with:
    fail-on: high
```

## Por qué debt-radar y no X

| Alternativa              | Qué le falta para deuda generada por IA                                            |
| ------------------------ | ---------------------------------------------------------------------------------- |
| Linters / ESLint         | Evalúan estilo y bugs puntuales, no deuda estructural ni deuda nueva por PR        |
| SonarQube / CodeClimate  | Potentes pero pesados: server, config, precio; no explican el remedio por hallazgo |
| Análisis de dependencias | Solo ven paquetes; la deuda de IA vive en la lógica duplicada y archivos gigantes  |
| Revisión humana          | Escala mal: la IA genera código más rápido de lo que un humano puede auditarlo     |

debt-radar: cero dependencias de runtime, un binario `npx`, hallazgos con remedio concreto y esfuerzo, gate de deuda nueva por PR, tendencia histórica y reglas conscientes del agente que generó el código.

## Comunidad y feedback

Tu opinión define el roadmap de la próxima versión. Elige el canal que prefieras:

- 💬 **Opinión general, ideas y casos de uso**: [Discussions → Ideas](https://github.com/elkalivpn/debt-radar/discussions/categories/ideas)
- 🐛 **Bugs**: [plantilla de bug](https://github.com/elkalivpn/debt-radar/issues/new?template=bug_report.yml)
- 🚀 **Propuestas de mejora**: [plantilla de feature request](https://github.com/elkalivpn/debt-radar/issues/new?template=feature_request.yml)

La CLI también te lo recuerda al terminar cada análisis, con los enlaces directos.

## Contribuir

Las contribuciones son bienvenidas: más reglas, más plugins AST por lenguaje (Go, Java, Ruby…), i18n de los informes. Lee `AGENTS.md` (convenciones), `docs/adr/` (decisiones) y respeta las reglas de arquitectura que el propio CI verifica. El repo se audita a sí mismo en cada PR con presupuesto de deuda 0/0/0/0.

## Arquitectura

```
src/
  core/       tipos + motor (orquesta analizadores, agrega y ordena)
  analyzers/  una regla por archivo, funciones puras sobre AnalysisContext
  plugins/    plugins AST opcionales (carga dinámica, degradación silenciosa)
  render/     debt register -> Markdown / JSON / tendencia
  history.ts  persistencia opcional de snapshots diarios en .debt-history/
  cli.ts      parseo de argumentos y salida de archivos
  index.ts    binario
```

Reglas de arquitectura protegidas (ver `AGENTS.md` y `docs/adr/`):

1. Un analizador nunca escribe archivos ni depende de otro analizador.
2. El render no decide severidades: solo presenta lo que el motor produce.
3. La CLI no contiene lógica de detección.
4. Cero dependencias en runtime.

## Cómo añadir una regla

1. Crea `src/analyzers/miRegla.ts` exportando un `Analyzer` (id, categoría, `run(ctx)` que devuelve `Finding[]`).
2. Regístrala en `ANALYZERS` en `src/core/engine.ts`.
3. Añade tests con fixture en `tests/` (positivo y negativo).
4. Si la regla introduce una decisión de diseño, escribe un ADR en `docs/adr/`.

## Desarrollo

```bash
npm run typecheck   # tsc --noEmit (strict)
npm run lint        # eslint + prettier --check
npm test            # vitest run
npm run build       # tsc -> dist/
npm run self-audit  # debt-radar analizando su propio código
```

El CI (`.github/workflows/ci.yml`) ejecuta typecheck + lint + tests + build en cada PR.

## Roadmap por fases

- **Fase 0 (hecha):** fundaciones, arquitectura por capas, ADRs, CI.
- **Fase 1 (hecha):** MVP con 5 heurísticas language-agnostic y debt register md/json.
- **Fase 2 (hecha):** reglas de arquitectura declarativas (`debt-radar.config.json`) y verificador de documentación vs código.
- **Fase 3 (hecha):** Debt Gate en CI: comentario por PR con deuda nueva vs preexistente (`debt-radar diff`) y presupuesto de deuda configurable (`budget`).
- **Fase 4 (hecha):** plugins AST opcionales con tree-sitter: duplicación semántica (TS/JS/TSX/Python) y funciones gigantes en Python; degradación silenciosa sin gramáticas.
- **Fase 5 (hecha):** historial diario (`.debt-history/`), comando `trend` con tabla de evolución, tendencia crítica y velocidad de acumulación; empaquetado listo para `npm publish`.

## Licencia

MIT
