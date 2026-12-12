# Kit de lanzamiento y estrategia de adopción

Contenido listo para publicar. Objetivo: convertir `npx debt-radar analyze .` en el reflejo de cualquier equipo que usa agentes de IA, y acumular estrellas con olas de lanzamiento.

## 0. Qué mueve las estrellas (leer primero)

Ninguna herramienta llega a millones de usuarios por publicar y esperar. El patrón de las herramientas CLI que despegan (ripgrep, hyperfine, biome, oxlint) es siempre el mismo:

1. **Cero fricción**: `npx debt-radar analyze .` en 10 segundos, sin instalar nada. ✅ ya lo tenemos.
2. **Un resultado compartible**: el debt register en Markdown es ese artefacto; la gente pega resultados en PRs e issues → cada uso es publicidad.
3. **Una ola de lanzamiento bien ejecutada** (Show HN + Reddit + X el mismo día), respondiendo TODOS los comentarios en las primeras 6 horas.
4. **Distribución embebida**: la GitHub Action hace que cada equipo que la adopta la recomiende a los siguientes. Es el multiplicador más fuerte.
5. **Contenido que posiciona**: artículos "cómo auditar código de Cursor/Copilot" — el problema duele ahora y se busca en Google.

Hitos realistas: 100 estrellas (primer círculo + lanzamiento) → 1.000 (ola HN/Reddit exitosa) → 10.000 (Action en el Marketplace + word of mouth + awesome-lists). Las herramientas top tardaron años; el objetivo de la primera semana es la primera ola, no el millón.

## 1. Tareas de configuración en GitHub (manual, 5 minutos)

El sandbox no permite mutaciones de la API; ejecuta esto con tu `gh` local o desde la web:

```bash
gh repo edit elkalivpn/debt-radar \
  --description "Audit technical debt in AI-generated code. Language-agnostic, zero deps, optional tree-sitter semantic detection. npx debt-radar analyze ." \
  --homepage "https://www.npmjs.com/package/debt-radar"

gh api repos/elkalivpn/debt-radar/topics -X PUT \
  -f names[]=technical-debt -f names[]=ai -f names[]=code-audit \
  -f names[]=static-analysis -f names[]=cli -f names[]=tree-sitter \
  -f names[]=code-quality -f names[]=ai-generated-code \
  -f names[]=developer-tools -f names[]=vibe-coding
```

En la web: **Settings → Social preview**: sube una imagen 1280×640 con el radar y el resultado de un analyze. **Settings → General → Features**: activa Discussions como canal de soporte barato. Crea la **Release** v0.1.0 desde el tag.

## 2. Show HN (el mayor multiplicador único)

Título: `Show HN: Debt-radar – audit technical debt in AI-generated codebases`

Texto — cuando pida URL, usa la del repo; cuando pida texto, este:

> I built debt-radar because AI agents write working code that quietly accumulates structural debt: duplicated logic with different names, 700-line files, ghost dependencies, tests that assert nothing.
>
> It's a zero-dependency CLI: `npx debt-radar analyze .` produces a "debt register" where every finding has evidence (file:line), why it's debt, its impact, a concrete remedy and effort — so an agent (or you) can actually pay it off.
>
> What makes it different: a per-PR debt gate that separates NEW debt from pre-existing debt (moving code doesn't trigger it), a budget you can set to 0/0/0/0, optional tree-sitter plugins that catch semantic duplication even after renames, and agent-aware rules (Cursor's broken @file references, Copilot's copy-pasted test scaffolding, Windsurf's orphaned rules).
>
> The repo audits itself in CI with a 0/0/0/0 debt budget — every PR must pay its own debt.
>
> npm: https://www.npmjs.com/package/debt-radar

Consejos: publicar martes-jueves 8-10am ET, sin palabras de marketing en el título, responder cada comentario con sustancia y sin defensividad. Si preguntan "how is this different from SonarQube?", responder con la tabla del README y una demo del gate separando deuda nueva de preexistente (ese es el momento "wow").

## 3. Reddit

- **r/programming** (mismo texto que HN, título sin "Show HN").
- **r/ExperiencedDevs**: enfoque en el gate: "How we gate AI-generated PRs on NEW technical debt only".
- **r/vibecoding** y **r/ChatGPTCoding**: enfoque "your AI writes code faster than you can audit it — here's an automated second pass", con ejemplo real de salida.
- **r/programacion** (ES): versión en español del post de vibecoding.

Regla de oro: no crosspostear el mismo texto a los 4 el mismo día; espaciar 2-3 días y adaptar el ángulo a cada comunidad.

## 4. Hilo de X (EN, 5 tweets)

1/ Your AI agent writes code 10x faster than you can review it. The debt doesn't disappear — it compounds. I built debt-radar to audit it automatically. 🧵

2/ `npx debt-radar analyze .` — zero deps, any language. Every finding: evidence (file:line), why it's debt, impact, a concrete remedy, and effort. Not a score. A work list. [screenshot del register]

3/ The killer feature: per-PR debt gate. It separates NEW debt from pre-existing debt — moving code doesn't trigger it, adding debt does. Set your budget to 0/0/0/0 and the CI enforces it. [screenshot del comentario del gate]

4/ Optional tree-sitter plugins catch semantic duplication: same logic, different names — the thing text linters can't see. Agent-aware rules flag Cursor's broken @references, Copilot's copy-pasted tests, Windsurf's orphaned rules.

5/ It's MIT, self-auditing (the repo runs its own gate with a 0-debt budget), and on npm. Try it on your last AI-generated PR: `npx debt-radar analyze .` ⭐ if it finds something real: github.com/elkalivpn/debt-radar

## 5. Product Hunt

- Tagline: "Audit the technical debt your AI leaves behind"
- Descripción: la del TL;DR del README.
- **First comment**: historia personal (1 párrafo) + qué hay en el roadmap + pedir feedback concreto sobre las reglas de agente.
- Lanzar un martes/miércoles; pedir a conocidos que comenten con casos reales, no solo upvote.

## 6. dev.to / blog (SEO a medio plazo)

Artículos semanales (400-600 palabras cada uno), todos con `npx` arriba:

1. "How to audit a Cursor project before it bites you" (caso real con output).
2. "Gate your AI-generated PRs on new debt only" (el diferencial).
3. "Semantic duplication: why your linter misses renamed copy-paste" (tree-sitter).
4. "What 100 AI-generated PRs taught us about technical debt" (datos agregados del historial — esto requiere acumular casos, es el artículo que realmente viraliza).

## 7. Awesome lists (PRs de una línea)

Enviar PR añadiendo la entrada a: `awesome-static-analysis` (sección de calidad multi-lenguaje), `awesome-ai-tools`, `awesome-copilot` (sección de tooling), `awesome-vibe-coding`. Pitch de una línea: `debt-radar – CLI that audits technical debt in AI-generated code, with a per-PR debt gate (MIT, zero deps)`.

## 8. Después de la primera ola

- Responder cada issue en <24h durante el primer mes.
- Publicar releases con changelog legible: cada release es otra ola de visibilidad (GitHub las notifica a los watchers).
- Buscar proyectos públicos con deuda evidente, auditarlos y ofrecer el register como issue bien escrito (con permiso del dueño): es el caso de uso demostrado más persuasivo que existe.
- Medir: descargas semanales de npm y estrellas; duplicar lo que funcione, matar lo que no.
