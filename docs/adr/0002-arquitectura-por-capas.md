# ADR 0002: Arquitectura por capas desacopladas

## Contexto

El riesgo principal de un producto construido por IA es el acoplamiento: reglas de detección mezcladas con render, CLI que decide severidades, analizadores que se llaman entre sí. Eso haría imposible añadir reglas sin tocar el núcleo.

## Decisión

Cuatro capas con dependencia unidireccional:

```
cli.ts -> core/engine -> analyzers -> (utils)
       -> render/markdown | render/json
```

- `AnalysisContext` es el único dato que fluye hacia los analizadores (root, project, files con líneas).
- `Finding` es el único dato que fluye hacia el render.
- Los analizadores son funciones puras y registrables; el motor solo conoce la interfaz `Analyzer`.

## Alternativas descartadas

- **Pipeline de plugins con inyección dinámica:** prematuro para el MVP; se reconsiderará en Fase 4.
- **Analizadores con estado compartido:** descartado explícitamente por ser la fuente clásica de deuda en código generado.

## Consecuencias

- Añadir una regla = un archivo nuevo + una línea en `ANALYZERS` + tests.
- El render no puede "arreglar" hallazgos mal calculados: la corrección es responsabilidad del analizador.
