# ADR 0003: Formato del debt register

## Contexto

El producto no es un linter: cada hallazgo debe explicar qué es, por qué es deuda, qué pasa si no se arregla y cómo resolverlo con esfuerzo estimado. Debe consumirse por humanos (informe) y por máquinas (CI, dashboards).

## Decisión

Un único modelo `Finding` con campos obligatorios: `ruleId`, `title`, `severity` (critical|high|medium|low), `category`, `file`/`lines`, `evidence`, `whyDebt`, `impact`, `remedy`, `effort` (Bajo|Medio|Alto).

Dos salidas generadas siempre juntas:

- `debt-register.md`: informe con Resumen Ejecutivo, Hallazgos, Deuda en la Calidad y Roadmap en PRs por categoría.
- `debt-register.json`: el mismo registro serializado, estable para consumir desde CI.

## Alternativas descartadas

- **SARIF:** correcto para integración con plataformas, pero añade complejidad al MVP; se reevalúa en Fase 3.
- **Solo Markdown:** perdería el consumo por máquinas.

## Consecuencias

- Un hallazgo sin `remedy` o `effort` no cumple el contrato y no debe mergearse.
- El riesgo (ALTO/MEDIO/BAJO) se deriva de los totales, nunca se declara a mano.
