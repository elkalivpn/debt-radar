# debt-radar

Herramienta de comprobación de deuda técnica en proyectos construidos por agentes de IA.

Analiza un repositorio local, detecta los atajos que hoy funcionan pero que mañana encarecen mantener, escalar o evolucionar el sistema, y genera un **debt register** accionable: cada hallazgo incluye evidencia (`archivo:línea`), por qué es deuda, impacto, solución propuesta y esfuerzo estimado.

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
- Sin config, ambos analizadores no reportan nada.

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

Las gramáticas (`tree-sitter`, `tree-sitter-typescript`, `tree-sitter-python`) requieren toolchain de compilación nativa (make, g++, python3). Sin ellas, la herramienta funciona exactamente igual con las heurísticas de texto: la carga de plugins es dinámica y cualquier fallo se degrada en silencio, nunca en error.

Límites del análisis AST: las unidades se comparan al nivel topmost (no se desciende dentro de funciones anidadas), y las copias semánticamente idénticas con divergencia intencional pueden producir falsos positivos (el remedio sugiere documentar la divergencia en un ADR).

## Debt Gate en CI (Fase 3)

El workflow `.github/workflows/debt-gate.yml` corre en cada pull request: analiza la rama base y el head del PR con la misma versión de la herramienta, compara los registers con `debt-radar diff` y comenta en el PR la deuda **nueva** vs. la **resuelta**. Falla solo si hay deuda nueva ≥ `high` o si el `budget` de `debt-radar.config.json` queda excedido; la deuda preexistente no bloquea.

Las heurísticas son _language-agnostic_ (funcionan sobre cualquier lenguaje textual de código). El diseño acepta falsos positivos antes que falsos negativos: preferimos reportar un riesgo dudoso a silenciar uno real.

## Arquitectura

```
src/
  core/       tipos + motor (orquesta analizadores, agrega y ordena)
  analyzers/  una regla por archivo, funciones puras sobre AnalysisContext
  plugins/    plugins AST opcionales (carga dinámica, degradación silenciosa)
  render/     debt register -> Markdown / JSON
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
- **Fase 5:** histórico de deuda por sprint y más plugins AST por lenguaje.

## Licencia

MIT
