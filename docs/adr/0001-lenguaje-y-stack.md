# ADR 0001: Lenguaje y stack

## Contexto

Necesitamos una herramienta CLI que analice proyectos en cualquier lenguaje y que pueda integrarse en CI. El equipo la construirá y mantendrá con ayuda de agentes de IA, por lo que el stack debe minimizar la superficie de error del generador.

## Decisión

TypeScript + Node.js, empaquetado como CLI (`debt-radar`), con strict mode máximo en `tsconfig.json` y cero dependencias en runtime.

## Alternativas descartadas

- **Python:** ecosistema de análisis excelente, pero el tipado opcional da más margen de error a un agente que escribe código sin ownership.
- **Go:** binario único ideal para distribución, pero el ecosistema de tooling TS/ESLint y la rapidez de iteración pesan más para un MVP que evolucionará por fases.

## Consecuencias

- Node >= 20 requerido.
- Las heurísticas MVP son lineales sobre texto; el AST por lenguaje llegará como extensión (ADR 0004).
