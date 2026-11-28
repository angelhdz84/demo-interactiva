---
name: demo-tutorial
description: "Construye y consume demos interactivas para generar tutorial.html offline desde un tutorial.manifest.json. Usa esta skill cuando el usuario quiera: (1) pedirle a un agente que construya una demo en otra app, (2) revisar o validar un docs/demo/ entregado, (3) grabar pasos con Playwright y generar tutorial.html autocontenido, o (4) refactorizar el flujo manifest→tutorial. Incluye contrato genérico, validación, record, build y checklist."
---

# Demo Tutorial

Genera tutoriales interactivos HTML, offline y autocontenidos, desde una demo preparada por otro agente.

## Dos roles

| Rol | Entrada | Salida | Acción |
|---|---|---|---|
| Agente de la app | Esta skill + `references/contract.md` | `docs/demo/` completo | Implementa seed/reset/testids/manifest/media/verify |
| Agente del tutorial (este repo) | Ruta a `docs/demo/` | `projects/<app>/tutorial.html` | Valida, graba, genera, verifica |

## Flujo A: pedir la demo a otro agente

1. Entrega `references/contract.md` tal cual. No lo resumas.
2. Pide el bloque de handoff del §11 del contrato.
3. Exige `verify-report.json` con `ok: true` antes de aceptar.

Prompt corto:

```text
Lee docs/demo/CONTRACT.md (o el contrato adjunto) y prepárame una demo reproducible.
No toques producción, no metas credenciales en el repo, no cambies lógica de negocio.
Entrega el handoff del §11 cuando demo:verify pase completo.
```

## Flujo B: consumir una demo entregada

Desde la raíz de `Tutorial_Clientes`:

```bash
# 1) Validación estática (schema, imágenes, rects, env, URLs externas)
npx tsx src/cli/index.ts plan --project <name> --manifest <ruta/docs/demo>

# 2) Verificación en navegador (recorre pasos, comprueba expect/testid)
DEMO_USER=... DEMO_PASS=... npx tsx src/cli/index.ts verify --project <name> --manifest <ruta/docs/demo>

# 3) Captura real (opcional si el agente ya entregó media verificada)
DEMO_USER=... DEMO_PASS=... npx tsx src/cli/index.ts record --project <name> --manifest <ruta/docs/demo>

# 4) HTML autocontenido
npx tsx src/cli/index.ts build --project <name> --manifest <ruta/docs/demo> --html --out projects/<name>/tutorial.html
```

## Qué mirar si falla

| Síntoma | Causa probable | Arreglo |
|---|---|---|
| Falta captura | `image` no existe en `media/<task>/` | Grabar con `record` o pedir PNG al agente |
| `action "focus" requiere highlight, target o rect` | Paso focus sin zona señalada | Agregar `target`, `highlight[]` o `rect` |
| Expect no aparece | Texto inestable o testid ausente | Usar `data-testid`, congelar dataset |
| URLs externas | Asset o font remota | Mover a `docs/demo/assets/` y embeber |
| Valor secreto literal | `secret: true` con `value` | Cambiar a `value_env` |

## Reglas de implementación

- `tutorial.manifest.json` es la fuente de verdad. No hardcodear escenas por app.
- `rect` entregado por la app es pista; el rect derivado por Playwright al grabar gana.
- Un paso = una captura. Reusar imagen solo en `focus` si es la misma pantalla.
- No publicar pasos no verificados.
- HTML final debe ser offline: sin CDN, sin fetch externo, sin fuentes remotas.

## Referencias

- `references/contract.md` — contrato completo para el agente de la app.
- `references/manifest.schema.json` — esquema JSON de referencia.
- `references/acceptance.md` — checklist de aceptación y handoff.
- `scripts/validate-manifest.mjs` — validación rápida sin navegador.
- `templates/` — plantilla base si hay que regenerar desde cero.

## Archivos del repo que implementan el flujo

- `src/schema/manifest.schema.ts`
- `src/demo/manifest.ts`, `src/demo/validate.ts`, `src/demo/run.ts`
- `src/render/html/build-html.ts`, `src/render/html/template.html`
- `src/cli/index.ts` (`plan`, `record`, `build --html`, `verify` con `--manifest`)
