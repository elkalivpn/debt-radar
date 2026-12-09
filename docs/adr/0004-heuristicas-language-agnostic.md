# ADR 0004: Heurísticas language-agnostic en el MVP

## Contexto

El producto debe auditar proyectos "en cualquier lenguaje". Un soporte AST por lenguaje (tree-sitter, etc.) es costoso y ralentizaría llegar a un debt register útil.

## Decisión

El MVP usa heurísticas lineales sobre texto normalizado (hash de ventanas de líneas, umbrales de tamaño, conteo de marcadores, regex de imports/manifests, detección de tests sin asserts). Funcionan sobre cualquier lenguaje textual.

Política de errores: **preferimos falsos positivos a falsos negativos**. El informe es una lista para revisar, no una verdad automática.

## Alternativas descartadas

- **Solo AST (tree-sitter) desde el día 1:** precisión mayor, pero multiplica el alcance del MVP y añade dependencias nativas.
- **LLM como juez:** no determinista, no reproducible en CI, coste por análisis. Puede sumarse como capa opcional más adelante, nunca como única fuente.

## Consecuencias

- Los límites conocidos (documentados en el README): la normalización por líneas no captura duplicación reformateada ni renombrada; la detección de dependencias usa regex de imports y puede señalar cargas dinámicas.
- El AST por lenguaje se añadirá como analizadores adicionales en Fase 4, sin cambiar el contrato `Finding`.
