# ADR 0006: Reglas de arquitectura declarativas y verificación de documentación

## Contexto

Dos deudas típicas de proyectos generados por IA no se cubren con heurísticas genéricas: el acoplamiento entre capas (UI importada desde el núcleo, DB accedida desde la API) y la documentación que describe archivos o funciones que ya no existen. Ambas requieren conocimiento del proyecto concreto.

## Decisión

Un único archivo opcional `debt-radar.config.json` en la raíz del proyecto analizado define:

```json
{
  "rules": [
    {
      "id": "no-ui-in-core",
      "description": "El núcleo de negocio no puede importar UI",
      "source": "src/core/**",
      "forbiddenImports": ["src/ui/**", "src/components/**"]
    }
  ],
  "docsIgnore": ["src/analyzers/miRegla.ts"]
}
```

- `rules`: si un archivo matchea `source` y alguno de sus imports relativos resuelve a un patrón de `forbiddenImports`, se emite un Finding de severidad `high`, categoría `arquitectura`.
- `docsIgnore`: globs de rutas que el verificador de documentación no debe reportar (ejemplos, plantillas).
- Glob propio (`**` y `*`) sin dependencias externas (ver ADR 0005).
- Si el config existe pero es inválido, se emite un Finding `low` (`arquitectura/configuracion-invalida`): una regla rota silenciosamente es el estado más peligroso.

El verificador de documentación (`documentacion/*`) extrae rutas con extensión conocida y nombres `función(` o `` `identificador` `` de los `.md` y los contrasta con los archivos y declaraciones reales. Severidad `medium` para archivos inexistentes, `low` para funciones.

## Alternativas descartadas

- **dependency-cruiser / eslint-plugin-boundaries:** dependencias externas (contra ADR 0005) y limitadas al ecosistema JS.
- **AST completo para resolver imports:** prematuro; el resolver de imports relativos cubre el caso de reglas intra-proyecto, que es el que dichiaran las reglas de capas.

## Consecuencias

- Los límites conocidos: imports no relativos (`@org/ui`) no se resuelven al filesystem y no se comprueban; TS paths aliases quedan fuera del MVP.
- La regla de arquitectura deja de ser invisible: vive en un archivo versionado, la ejecuta el CI y el informe explica cómo remediar cada violación.
