# ADR 0008: Plugins AST opcionales con tree-sitter

## Contexto

Las heurísticas de texto (Fases 1-2) no distinguen código renombrado de código nuevo: la IA genera con frecuencia la misma lógica con nombres distintos, y ninguna ventana de líneas idénticas la detecta. Un parser AST sí lo permite, pero imponer `tree-sitter` como dependencia obligatoria rompería el principio de cero dependencias runtime (ADR 0005) y dejaría la herramienta inutilizable donde no haya toolchain de compilación nativa (tree-sitter compila gramáticas C con node-gyp).

## Decisión

- **Núcleo texto puro:** `core/`, `analyzers/` y `render/` siguen sin importar tree-sitter. Sin gramáticas instaladas, `debt-radar analyze` produce exactamente el mismo resultado que antes.
- **Plugins dinámicos:** `src/plugins/` carga las gramáticas con `await import(<variable>)` en tiempo de ejecución. Si un módulo no está instalado, no compila o no exporta la gramática esperada, el plugin se descarta silenciosamente y el análisis continúa: nunca hay error por falta de AST.
- **Contrato de plugin:** `AstPlugin { id, language, extensions, grammar, parse(source): AstNode, analyze(ctx, trees): Finding[] }`. Los nodos se describen con interfaces estructurales propias (`src/plugins/ast/node.ts`), sin tipos de tree-sitter en el contrato.
- **Duplicación semántica:** se calcula la huella estructural (hash sha1 de la secuencia de tipos de nodo, con identificadores/strings/números normalizados a `ID`/`STR`/`NUM`) de cada unidad topmost (funciones/clases, sin descender dentro de unidades anidadas). Unidades con ≥30 nodos y ≥4 identificadores distintos que compartan hash en ≥2 archivos son duplicación semántica (severidad `high`).
- **Funciones gigantes (Python):** conteo de nodos por `function_definition`: ≥150 nodos `medium`, ≥300 `high`.
- **Empaquetado:** `tree-sitter`, `tree-sitter-typescript` y `tree-sitter-python` van en `optionalDependencies`; npm avisa si no compilan pero no rompe la instalación.
- **Límite:** máximo 15 hallazgos semánticos por análisis y filtro de solapamiento por rangos de línea para no reportar la misma región dos veces.

## Alternativas descartadas

- **tree-sitter obligatorio:** viola ADR 0005, añade un toolchain nativo a todo usuario y convierte la instalación en punto de falla.
- **AST propio escrito a mano:** mantenimento inviable para TS/JS/Python y peor fidelidad que las gramáticas oficiales.
- **Comparar texto normalizado con más agresividad:** no detecta renombrados ni reordenamientos; es justo el punto ciego que motiva esta fase.

## Consecuencias

- La detección semántica es un bonus progresivo: cada gramática instalada añade reglas sin cambiar el núcleo.
- El motor importa los plugins con import dinámico dentro de try/catch: `core/` nunca importa `plugins/` estáticamente ni conoce tree-sitter.
- Los hallazgos AST usan el mismo contrato `Finding` que el resto, así que diff, budget y debt gate los tratan igual.
- Dos copias semánticamente idénticas con divergencia intencional producen falso positivo; el remedio del hallazgo indica documentar la divergencia en un ADR.
