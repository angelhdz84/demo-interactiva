# AGENTS.md — Tutorial_Clientes

Herramienta CLI para generar manuales de usuario final (documentación + video) desde una URL o ruta local de un proyecto.

## Reglas duras

- **Datos demo only.** Nunca grabar contra producción, ni contra `jsm_erp`, ni con datos reales de clientes/ventas. Usar base demo desechable/seeders.
- **No secretos en repo.** Credenciales van en `.env` local o env vars; `.env` está gitignored.
- **Una fuente de verdad:** `steps.json` por tarea. Docs y video se renderizan desde ese contrato; no editar outputs a mano como fuente.
- **Paso no verificado = no publicado.** Todo paso del manual debe haber sido ejecutado por Playwright y capturado.
- **Selectores accesibles.** Preferir `getByRole`, `getByLabel`, `getByText`, `data-testid`. No CSS posicional frágil salvo último recurso documentado.
- **Privacidad por defecto local.** TTS/LLM cloud son opt-in explícito; avisar que guiones/capturas pueden salir de la máquina.

## Stack

- Node 20+, TypeScript ESM, Commander, Zod, YAML.
- Playwright: captura y verificación.
- Remotion: render determinista de video.
- Markdown/MDX: manual de usuario final.
- Subtítulos `.srt/.vtt` siempre que haya voz.

## Estructura

- `src/cli`: comandos `init`, `plan`, `record`, `build`, `verify`.
- `src/schema`: contrato `steps.json`.
- `src/record`: runner Playwright.
- `src/render`: docs/video/tts/subtitles/html.
- `src/render/html`: genera `projects/<app>/tutorial.html` autocontenido desde `docs/demo/tutorial.manifest.json` (fuente de verdad genérica). Comando: `npx tsx src/cli/index.ts build --project <app> --manifest <docs/demo> --html --out projects/<app>/tutorial.html`.
- `src/demo`: contrato de demo (`manifest.schema.ts` loader/validate/run). `plan/verify/record/build` del CLI aceptan `--manifest`.
- `skills/demo-tutorial`: Skill con contrato, checklist y plantilla para pedir/consumir demos.
- `projects/<app>/`: config y artefactos por proyecto documentado.
- `output/`: render final.

## Convenciones

- Tarea = flujo pequeño por rol (3–7 min máx en video).
- `say` en español claro, orientado al usuario final; sin jerga interna.
- Nombrar capturas `NN-slug.png`.
- Cada tarea genera: `steps.json`, `shots/`, `manual.md`, `captions.srt`, `video.mp4`.

## Definition of Done (bootstrap/tarea)

- `npm run typecheck` pasa (cuando deps instaladas).
- Schema Zod valida `steps.json` de ejemplo.
- CLI responde `--help` y subcomandos.
- README explica setup Windows y flujo.
- No hay secretos, rutas de prod ni datos reales.