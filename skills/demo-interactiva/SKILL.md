---
name: demo-interactiva
description: "Crea una demo interactiva completa, pantalla por pantalla, de cualquier app web y la deja lista para generar un tutorial.html offline. Usa esta skill siempre que el usuario pida: demo interactiva, walkthrough, recorrido por pantallas, tutorial de uso, documentar cómo usar una app, generar tutorial guiado, o convertir una app en demo paso a paso. También cuando tenga una URL/ruta de app y quiera ver cómo se usa. Produce docs/demo/tutorial.manifest.json + capturas + tutorial.html usando el contrato demo v1."
---

# Demo Interactiva

Crea una demo completa, pantalla por pantalla, y la deja lista para `tutorial.html`.

## Resultado esperado

Entrega en la app objetivo:

```text
docs/demo/
├── README.md
├── tutorial.manifest.json
├── verify-report.json        # si se verificó
├── tour/<task>.md
├── media/<task>/NN-slug.png
└── assets/
```

Luego, en este repo (`Tutorial_Clientes`), genera:

```bash
npx tsx src/cli/index.ts build --project <name> --manifest <docs/demo> --html --out projects/<name>/tutorial.html
```

## Inputs mínimos

Pide solo lo que falta:

- `base_url` (ej. `http://127.0.0.1:8080`)
- Nombre de la app
- Cuentas demo: rol, `USER_ENV`, `PASS_ENV` (nunca valores en repo)
- Alcance: “todo lo principal” o módulos/roles concretos
- Estado de la app: corriendo / comando start / comando reset-seed

## Modo A — App corriendo (preferido)

Usa Playwright/browser cuando esté disponible.

1. **Scaffold**
   ```bash
   node skills/demo-interactiva/scripts/scaffold-demo.mjs --dir <repo-app> --name "<App>" --base-url "<url>"
   ```

2. **Inventario de pantallas**
   - Entra con cuenta demo.
   - Recorre menú, sidebar, rutas principales y acciones clave.
   - Lista pantallas por rol: ruta, propósito, elementos a enseñar.
   - Prioriza: acceso, home/dashboard, 2–5 flujos core, configuración solo si aporta.

3. **Captura pantalla por pantalla**
   - Viewport fijo `1280x720`, zoom 100%, tema claro.
   - Sin DevTools, sin banners de cookies, sin datos reales.
   - Una tarea = 3–7 min, un rol. Un paso = una acción o un foco.
   - Guarda PNG en `docs/demo/media/<task>/NN-<slug>.png`.
   - Obtén `rect` real con `boundingBox()`; si no hay target, usa `rect` manual solo para `focus`.

4. **Escribe el manifest**
   - `docs/demo/tutorial.manifest.json`, `"contract": 1`.
   - Cada paso lleva: `id`, `action`, `say`, `hint`, `expect`, `image`.
   - Pasos con interacción/foco: `target` o `highlight[]` + `rect`.
   - Credenciales: `value_env` + `secret:true`. Nunca `value` literal para secretos.

5. **Valida, verifica, genera**
   Desde `Tutorial_Clientes`:
   ```bash
   npx tsx src/cli/index.ts plan   --project <name> --manifest <docs/demo>
   npx tsx src/cli/index.ts verify --project <name> --manifest <docs/demo>   # app arriba + env vars
   npx tsx src/cli/index.ts build  --project <name> --manifest <docs/demo> --html --out projects/<name>/tutorial.html
   ```

## Modo B — Dentro del repo de la app

Cuando no hay app estable o falta instrumentación:

- Agrega `data-testid` estables a elementos del recorrido.
- Crea seed idempotente y reset en un comando.
- Congela datos demo: fechas/montos/nombres/orden fijos, sin estados vacíos.
- Desactiva animaciones con `?demo=1` o respeta `prefers-reduced-motion`.
- Ejecuta verificación y entrega `verify-report.json` con `ok:true`.

## Formato de paso

```json
{
  "id": "02-login-user",
  "action": "type",
  "target": { "testid": "login-email" },
  "value_env": "DEMO_USER",
  "title": "Escribe tu usuario",
  "say": "Escribe el correo de la cuenta demo.",
  "hint": "Campo: Usuario o correo.",
  "expect": { "text": "Usuario o correo" },
  "rect": { "x": 663, "y": 197, "w": 365, "h": 44 },
  "image": "02-login-user.png"
}
```

Acciones: `goto`, `click`, `type`, `select`, `press`, `hover`, `scroll`, `focus`, `wait`, `expect`.

## Reglas duras

- Demo-only. Nunca producción, BD real o datos reales.
- Cero credenciales en repo/manifest/capturas.
- Cero CDN/URLs externas en la demo; HTML final offline.
- `data-testid` > role/label > CSS. No CSS posicional frágil.
- `expect` en cada paso. Paso no verificado = no publicado.
- Estados con datos útiles; no enseñar tarjetas vacías salvo que el vacío sea el caso.
- `tutorial.manifest.json` es fuente de verdad; no editar `tutorial.html` a mano.

## Checklist

- [ ] `docs/demo/tutorial.manifest.json` válido (`contract: 1`).
- [ ] Captura 1280x720 por paso visible.
- [ ] `rect` por target/highlight.
- [ ] `expect` por paso.
- [ ] Seed/reset documentados; credenciales por env.
- [ ] `plan`, `verify`, `build --html` pasan.
- [ ] HTML abre offline, sin requests externas.

## Referencias

- `references/contract.md` — contrato completo para el agente de la app.
- `references/checklist.md` — aceptación y handoff.
- `scripts/scaffold-demo.mjs` — crea esqueleto `docs/demo/`.
- Skill hermana: `skills/demo-tutorial/` para consumir/validar/generar.
