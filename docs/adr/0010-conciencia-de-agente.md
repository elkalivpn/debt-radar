# ADR 0010: Conciencia de agente (campo `agent` y reglas específicas)

## Contexto

Los patrones de deuda que deja un agente de IA dependen de cómo trabaja: Cursor resuelve `@archivo` contra el workspace y deja referencias rotas cuando el archivo nunca se creó; Copilot completa tests repitiendo andamiaje genérico; Windsurf aplica reglas de flujo de trabajo por proyecto que quedan huérfanas cuando el proyecto cambia. Las heurísticas genéricas (ADR 0004) no distinguen el origen, así que las recomendaciones no pueden ser específicas del flujo que produjo la deuda.

## Decisión

- Campo opcional `agent` (texto) en `debt-radar.config.json`. Si no existe, el analizador `agentSpecificRules` no reporta nada; si existe pero no es un texto no vacío, se emite un hallazgo `low` (`agente/configuracion-invalida`), igual que una regla de arquitectura inválida (ADR 0006).
- Reglas por agente, todas basadas en texto puro y funciones puras (ADR 0004):
  - `cursor`: `@archivo.ext` en comentarios de código que no existe en el proyecto (`medium`); archivos con más de 20 `@menciones` en comentarios (`low`).
  - `copilot`: bloques idénticos de 4 líneas sustantivas repetidos 3+ veces en archivos de test (`medium`), con filtro de solapamiento para no inflar el conteo.
  - `windsurf`: rutas referenciadas por `.windsurf/rules/` que no existen (`medium`); marcadores `cascade:` en comentarios (`low`).
  - cualquier otro valor: regla genérica de código generado — archivos con 5+ comentarios con marcadores de generación automática (`low`).
- Todos los hallazgos usan la categoría `agente` para poder filtrar el debt register por origen y atribuir cada patrón al flujo de trabajo que lo produce.
- Los umbrales son deliberadamente conservadores (muchas repeticiones/marcadores antes de reportar) para minimizar falsos positivos en proyectos grandes.

## Alternativas descartadas

- **Detectar el agente automáticamente** (leyendo `.cursor/`, lockfiles o metadatos): frágil y espía; el dueño del proyecto sabe qué usó y un campo declarado es explícito y auditable.
- **Integrar APIs de los agentes** para auditar sesiones o prompts: dependencias externas (contra ADR 0005), requiere credenciales del usuario y audita el proceso, no el resultado. debt-radar audita el código que quedó.
- **Reglas de agente como plugins AST (ADR 0008)**: los patrones de agente son de superficie textual (comentarios, nombres de archivo); el AST no aporta señal aquí y obligaría a tener gramáticas instaladas.

## Consecuencias

- Las recomendaciones pueden ser específicas: un hallazgo `agente/cursor-referencia-rota` se remedia distinto que una duplicación genérica.
- Un agente nuevo se soporta añadiendo una rama en el analizador, sin tocar las reglas genéricas existentes.
- Si el proyecto fue generado por varios agentes, el campo toma un valor y las reglas de los otros no aplican; la regla genérica cubre el caso no listado.
