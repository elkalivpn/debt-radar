# ADR 0005: Cero dependencias en runtime

## Contexto

La herramienta denuncia "dependencias fantasma": paquetes abandonados, duplicados o innecesarios propuestos por IA. Sería incoherente cargar su propio árbol de dependencias de terceros, y cada dependencia es superficie de ataque y de obsolescencia.

## Decisión

`dependencies` vacío. Todo lo necesario (parseo de argumentos, JSON, hashing, fs) está en la stdlib de Node. Las devDependencies se limitan a tooling de verificación: typescript, eslint (+typescript-eslint), prettier, vitest.

## Alternativas descartadas

- **commander / yargs:** ergonomía de CLI, pero el parseo propio son ~40 líneas testeables.
- **chalk / ora:** decorado visual; no es valor del producto.

## Consecuencias

- `npm audit` sobre dependencias de runtime es trivialmente vacío.
- El propio repo debe pasar limpio por `debt-radar` (`npm run self-audit`).
