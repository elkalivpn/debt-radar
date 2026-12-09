# ADR 0007: Debt gate por PR con baseline efímero y presupuesto

## Contexto

El flujo de trabajo definido exige que cada PR reciba comentario con la deuda nueva vs. la preexistente, sin bloquear lo viejo, y un presupuesto de deuda configurable por severidad.

## Decisión

- **Baseline efímero:** el workflow `debt-gate.yml` analiza en el mismo job la rama base (`github.base_ref`) y el head del PR con la misma versión de la herramienta, y compara los dos debt registers. Nada se persiste entre runs.
- **Clave de hallazgo:** `ruleId | file | title`, ignorando líneas. Un hallazgo que solo se movió de líneas no es deuda nueva; uno que aparece es nuevo; uno que desaparece es deuda resuelta.
- **Comando `diff`:** `debt-radar diff <baseline.json> <current.json> [--fail-on-new <sev>] [--config <ruta>]`. El comentario del PR es el Markdown que este comando produce.
- **Presupuesto:** sección opcional `budget` en `debt-radar.config.json` con máximos por severidad sobre el **total** del PR. Si se excede, el gate falla aunque la deuda no sea nueva.
- **Fail criteria:** exit 1 si existe deuda nueva ≥ `--fail-on-new` (por defecto `high` en el workflow) o si el presupuesto queda excedido.

## Alternativas descartadas

- **Baseline persistido en rama (artifact o branch dedicada):** introduce merges/stale baseline y estado que puede mentir; recalcular la base en cada run es determinista y no requiere secretos extra.
- **Comparar solo totales:** contaría como "nueva" deuda preexistente desplazada de archivo y ocultaría deuda nueva compensada por deuda resuelta.

## Consecuencias

- El gate no bloquea la deuda preexistente: solo deuda nueva o presupuesto excedido.
- Dos hallazgos con mismo `ruleId|file|title` pero distinta evidencia se consideran el mismo; aceptable porque los títulos incluyen las métricas que cambian (copias, líneas del archivo).
- El job necesita `pull-requests: write` para comentar; el resto es `contents: read`.
