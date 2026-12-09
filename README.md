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
```

## Qué detecta (MVP)

| Regla                          | Categoría     | Qué busca                                                             |
| ------------------------------ | ------------- | --------------------------------------------------------------------- |
| `duplicacion/masiva`           | duplicación   | Bloques de 6+ líneas idénticos en varias ubicaciones                  |
| `tamano/archivo-gigante`       | tamaño        | Archivos de código con 400/700/1000+ líneas                           |
| `mantenimiento/todo-acumulado` | mantenimiento | Acumulación de TODO/FIXME/HACK sin registrar                          |
| `dependencias/fantasma`        | dependencias  | Paquetes declarados sin uso y versiones divergentes del mismo paquete |
| `tests/sin-asserts`            | tests         | Suites que declaran tests pero no validan nada                        |

Las heurísticas son _language-agnostic_ (funcionan sobre cualquier lenguaje textual de código). El diseño acepta falsos positivos antes que falsos negativos: preferimos reportar un riesgo dudoso a silenciar uno real.

## Arquitectura

```
src/
  core/       tipos + motor (orquesta analizadores, agrega y ordena)
  analyzers/  una regla por archivo, funciones puras sobre AnalysisContext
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
- **Fase 2:** reglas de arquitectura declarativas por proyecto (capas, imports permitidos) y verificador de documentación vs código.
- **Fase 3:** GitHub Action, comentario por PR con deuda nueva vs preexistente, presupuesto de deuda configurable.
- **Fase 4:** plugins de reglas custom, AST por lenguaje (tree-sitter), histórico de deuda por sprint.

## Licencia

MIT
