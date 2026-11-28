# Tutorial_Clientes

CLI para generar **manuales de usuario final** (documentación + video) a partir de una **URL** o **ruta local** de un proyecto.

## Idea

Una sola captura verificada genera dos salidas:

```text
task.yaml -> record (Playwright) -> steps.json + shots/
                                      ├── docs/   manual Markdown + recuadros
                                      └── video/  Remotion mp4 + .srt/.vtt
```

## Requisitos (Windows)

- Node.js 20+ (`node -v`)
- npm 10+
- Para video: Chrome/Chromium disponible para Remotion; ffmpeg lo resuelve Remotion/Chrome en render normal.
- Para grabar: Playwright browsers.

```powershell
npm install
npx playwright install chromium
Copy-Item .env.example .env
```

## Inicio rápido

```powershell
# 1) Crear proyecto documentado
npm run dev -- init --name jsm-erp --source "F:\REPOSITORIOS GitHUB\Jimena" --url http://127.0.0.1:8000

# 2) Editar tareas
# projects/jsm-erp/tutorial.config.yaml

# 3) Grabar tarea (app debe estar corriendo en modo demo)
npm run dev -- record --project jsm-erp --task login-admin

# 4) Renderizar doc + video
npm run dev -- build --project jsm-erp --task login-admin

# 5) Verificar que la UI no rompió los tutoriales
npm run dev -- verify --project jsm-erp
```

## Comandos

| Comando | Qué hace |
|---|---|
| `init` | Crea `projects/<app>/tutorial.config.yaml` |
| `plan` | Lee config e inventario; lista tareas y huecos |
| `record` | Ejecuta tarea con Playwright y genera `steps.json` + capturas |
| `build` | Renderiza manual Markdown, `.srt/.vtt` y video Remotion |
| `verify` | Re-ejecuta tareas y reporta selectores/flujo rotos |

## Configuración

Ver `tutorial.config.example.yaml`. Reglas:

- `data_policy: demo-only` obligatorio.
- Credenciales por env (`DEMO_USER`, `DEMO_PASS`), nunca en YAML commiteado.
- `base_url` apunta a entorno local/demo.

## Contrato `steps.json`

```json
{
  "task": "pos-cobro-mixto",
  "role": "Cajero",
  "goal": "Cobrar una venta con pago mixto",
  "shots": [
    {
      "n": 1,
      "file": "shots/01.png",
      "rect": { "x": 812, "y": 240, "w": 180, "h": 44 },
      "action": "click",
      "target": "Añadir",
      "say": "Pulsa Añadir para incluir el producto.",
      "caption": "Añade el producto al carrito"
    }
  ]
}
```

`rect` se usa para recuadro en docs y zoom en video.

## Seguridad / privacidad

- **Nunca producción.** No grabar datos reales de clientes, ventas, usuarios.
- **No secretos.** `.env` fuera de git.
- **TTS/LLM cloud = opt-in.** Por defecto local/manual. Guiones/capturas pueden salir si activas proveedor cloud.

## Estado MVP

Incluido: scaffold CLI, schema Zod, runner Playwright básico, render Markdown/SRT/VTT, composición Remotion base, verify.

Pendiente (siguiente iteración): auto-plan con LLM, plantilla PDF pulida, voz local Kokoro integrada, resaltado visual en captura, CI por release.