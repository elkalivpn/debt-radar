# ADR 0009: Historial de deuda y estrategia de publicación

## Contexto

El gate de PR compara dos registers efímeros (ADR 0007), así que no existe memoria de cómo evoluciona la deuda del proyecto a lo largo de las semanas. Para decidir presupuesto de deuda hace falta tendencia: ¿la deuda sube o baja?, ¿a qué velocidad? A la vez, la herramienta ya es usable como CLI local y toca definir cómo se publica en npm sin romper el principio de cero dependencias runtime (ADR 0005).

## Decisión

**Historial:**

- Cada `debt-radar analyze` guarda el debt register completo en `<proyecto>/.debt-history/report-YYYY-MM-DD.json` (un snapshot por día; la última ejecución del día sobrescribe la anterior).
- El guardado es **opcional y silencioso**: si el directorio no tiene permisos de escritura o cualquier error de E/S ocurre, se avisa por stdout y el análisis continúa; nunca falla el comando por el historial.
- `.debt-history` está en `IGNORED_DIRS` del walker y en `.gitignore`: los reportes guardados nunca se analizan como código del proyecto ni se versionan.
- `debt-radar trend <ruta>` lee los últimos 5 reportes válidos (los corruptos se descartan sin fallar) y calcula: tendencia de deuda crítica (`critical + high` entre el más antiguo y el más reciente del periodo) y velocidad de acumulación (delta de hallazgos totales por día). Presenta tabla con barras ASCII; el cálculo vive en `src/core/trend.ts` y la presentación en `src/render/trend.ts` (ADR 0002).

**Publicación:**

- Campo `files` limitado a `dist/`, `README.md` y el icono: el paquete publicado no contiene `src/`, tests ni config de tooling.
- `bin.debt-radar` apunta a `dist/index.js`; `engines: node >=20`.
- Las gramáticas tree-sitter permanecen en `optionalDependencies` (ADR 0008): npm avisa si no compilan pero la instalación simple nunca falla, y en `dependencies` se mantiene cero.
- `keywords` para descubrimiento (`technical-debt`, `ai-code`, `audit`, `tree-sitter`) y campo `icon` con el SVG del radar.

## Alternativas descartadas

- **Historial en git (rama o release artifacts):** acopla la memoria a la plataforma y añade estado que puede mentir; un archivo JSON diario es transparente y portable.
- **Un archivo por ejecución (con hora):** genera decenas de snapshots equivalentes en un día de desarrollo activo; el snapshot diario es la granularidad útil para tendencia.
- **Tendencia sobre el total de hallazgos como "crítica":** el total incluye deuda baja aceptable; la tendencia crítica usa `critical + high`, que es lo que bloquea el gate.
- **Publicar `src/`:** el consumidor usa el binario; incluir fuentes duplica el peso sin beneficio.

## Consecuencias

- La tendencia es local al proyecto analizado: no se envía nada a ningún servicio.
- Si se borra `.debt-history`, `trend` lo comunica y sugiere ejecutar `analyze` primero (exit 1), pero `analyze` funciona igual.
- La velocidad de acumulación con un solo reporte o sin días transcurridos es 0; se necesita al menos un día entre snapshots para medir ritmo.
- Publicar requiere `npm publish` manual; CI no publica automáticamente.
