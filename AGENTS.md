# AGENTS.md — Convenciones obligatorias para agentes y humanos

Este proyecto es, a la vez, un producto y una demostración de sus propios principios: no se permite acumular la deuda que la herramienta detecta.

## Reglas de arquitectura (el CI debe fallar si se rompen)

1. `analyzers/` contiene funciones puras: reciben `AnalysisContext`, devuelven `Finding[]`. Nunca escriben archivos, nunca leen red, nunca dependen de otro analizador.
2. `render/` solo presenta. No calcula severidades ni filtra hallazgos.
3. `cli.ts` solo parsea argumentos, orquesta y escribe salidas. Cero lógica de detección.
4. Cero dependencias en `dependencies` (solo `devDependencies` de tooling). Cualquier nueva dependencia requiere ADR.
5. Todo `Finding` obligatorio: `evidence`, `whyDebt`, `impact`, `remedy`, `effort`. Un hallazgo sin remedio no se mergea.
6. `core/` nunca importa `plugins/` estáticamente ni conoce tree-sitter: los plugins AST se cargan con import dinámico dentro de try/catch y cualquier fallo de carga o parseo se degrada en silencio (el análisis continúa sin AST, nunca con error).

## Definición de hecho

Una regla o feature está terminada cuando: código + tests positivo y negativo + `npm run typecheck && npm run lint && npm test` en verde + ADR si hubo decisión de diseño.

## Estilo

- TypeScript strict (ver `tsconfig.json`: incluye `noUncheckedIndexedAccess` y `exactOptionalPropertyTypes`).
- Español para textos de usuario (informes, títulos, remedios). Inglés aceptable en identificadores.
- Commits convencionales: `feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `chore:`.
- Refactors quirúrgicos: un PR = un objetivo micro. Prohibido "mejorar todo de paso".

## Presupuesto de deuda

Cada iteración reserva espacio para pagar deuda antes de añadir reglas nuevas. Si `npm run self-audit` reporta un hallazgo crítico o alto en `src/`, es la prioridad número 1 del siguiente PR.
