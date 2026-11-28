# Contrato de demo para tutorial interactivo

Versión 1. Genérico: cualquier app web, cualquier stack.

## 0. Qué es esto

Un generador externo convierte tu demo en un tutorial interactivo HTML, offline,
con capturas reales, cursor animado, modo paso a paso y modo práctica.

Tú no generas el tutorial. Tú generas la demo y su contrato.

## 1. Alcance

- App web en navegador. Viewport fijo 1280x720, zoom 100%.
- Fuera de alcance: apps móviles nativas, escritorio, terminal.
- Una tarea = un flujo corto, 3 a 7 minutos, un solo rol.
- La copia usa el `locale` del manifest. Sin excepciones por archivo.

## 2. Entregable

```
docs/demo/
├── CONTRACT.md              este archivo, copiado tal cual
├── README.md                arranque, reset, credenciales por env
├── tutorial.manifest.json   contrato máquina
├── verify-report.json       prueba de que la verificación pasó
├── tour/<task>.md           guion humano por tarea
├── media/<task>/NN-slug.png una captura por paso
└── assets/                  logo, fotos, avatares (todos locales)
```

## 3. Reglas duras

| # | Regla | Cómo se verifica |
|---|---|---|
| R1 | Datos deterministas: fechas, montos, nombres y orden fijos | Dos ejecuciones del seed dan el mismo HTML |
| R2 | Seed idempotente: correrlo dos veces no duplica | Ejecutar dos veces y comparar conteos |
| R3 | Reset en un comando devuelve el estado del seed | Reset, recargar, captura idéntica |
| R4 | Cada elemento del recorrido tiene `data-testid` único | El validador resuelve todos los testids del manifest |
| R5 | Cero credenciales en el repo o el manifest | Solo nombres de variables de entorno |
| R6 | Sin scroll horizontal, sin banners de cookies, sin toolbars de dev | Captura 1280x720 sin recortes |
| R7 | Copia en español neutro, sin jerga interna ni nombres de tablas | Revisión de `say` y `hint` |
| R8 | Cada tarea se ejecuta completa desde un reset, sin callejones sin salida | Verificación corre la tarea entera |
| R9 | Assets locales en `assets/`. Cero CDN, cero URLs externas | Grep de `http` en assets y manifest |
| R10 | Modo estable: la app acepta un parámetro que desactiva animaciones | Capturas idénticas en dos pasadas |
| R11 | Una captura por paso y un `rect` por elemento señalado | El validador cuenta pasos vs imágenes |
| R12 | La verificación produce `verify-report.json` con resultado por paso | Archivo existe y todos los pasos dicen ok |

## 4. tutorial.manifest.json

```json
{
  "contract": 1,
  "app": {
    "name": "<Nombre de la app>",
    "base_url": "<http://127.0.0.1:PUERTO>",
    "viewport": { "width": 1280, "height": 720 },
    "locale": "es",
    "theme": "light"
  },
  "run": {
    "install": "<comando>",
    "start": "<comando>",
    "stop": "<comando>",
    "healthcheck": "<ruta que responde 200>",
    "notes": "<texto libre: requisitos previos, variables, servicios>"
  },
  "demo": {
    "dataset": "<nombre>-v1",
    "seed": "<comando>",
    "reset": "<comando>",
    "frozen_date": "AAAA-MM-DD",
    "mode_param": "?demo=1"
  },
  "auth": {
    "route": "<ruta de acceso>",
    "login": {
      "user":   { "testid": "<testid del campo usuario>" },
      "pass":   { "testid": "<testid del campo contraseña>" },
      "submit": { "testid": "<testid del botón>" }
    },
    "success": { "text": "<texto visible solo tras entrar>" }
  },
  "accounts": [
    {
      "id": "<slug>",
      "role": "<Etiqueta del rol>",
      "user_env": "DEMO_USER",
      "pass_env": "DEMO_PASS"
    }
  ],
  "tasks": [
    {
      "id": "<slug-de-tarea>",
      "title": "<título corto>",
      "goal": "<qué logra el usuario>",
      "role": "<Etiqueta del rol>",
      "account": "<id de accounts>",
      "start_route": "<ruta inicial>",
      "media": "media/<slug-de-tarea>/",
      "steps": [
        {
          "id": "01-open",
          "action": "goto",
          "route": "<ruta>",
          "say": "<una o dos frases para el usuario final>",
          "hint": "<qué mirar o dónde está>",
          "expect": { "text": "<texto visible tras el paso>" },
          "image": "01-open.png"
        },
        {
          "id": "02-type",
          "action": "type",
          "target": { "testid": "<testid>" },
          "value_env": "DEMO_USER",
          "say": "<copia>",
          "hint": "<copia>",
          "expect": { "value": "<valor esperado en el campo>" },
          "rect": { "x": 0, "y": 0, "w": 0, "h": 0 },
          "image": "02-type.png"
        },
        {
          "id": "03-review",
          "action": "focus",
          "route": "<ruta>",
          "highlight": [
            { "testid": "<testid>", "label": "<etiqueta corta>" }
          ],
          "say": "<copia>",
          "hint": "<copia>",
          "expect": { "text": "<texto visible>" },
          "image": "03-review.png"
        }
      ]
    }
  ]
}
```

### Campos del paso

| Campo | Obligatorio | Nota |
|---|---|---|
| `id` | sí | Único en la tarea. Prefijo numérico. |
| `action` | sí | Ver tabla de acciones. |
| `say` | sí | Máximo dos frases. Sin tecnicismos. |
| `hint` | sí | Dónde está el elemento o qué mirar. |
| `expect` | sí | `text`, `value`, `url` o `testid`. Es la verificación. |
| `image` | sí | Nombre del archivo dentro de `media/`. |
| `rect` | sí si hay `target` o `highlight` | Coordenadas 1280x720. |
| `target` | según acción | `testid` preferido; `role`+`name` o `label` como alternativa. |
| `highlight` | solo `focus` | Uno o más elementos a señalar. |
| `value` / `value_env` | solo `type` y `select` | `value_env` para credenciales. |
| `secret` | no | `true` → se muestra como puntos y nunca llega al HTML. |
| `wait_for` | no | `networkidle`, un testid o milisegundos. |

### Acciones

| Acción | Efecto |
|---|---|
| `goto` | Navega a `route`. |
| `click` | Pulsa `target`. |
| `type` | Escribe `value` o el valor de `value_env`. |
| `select` | Elige una opción en `target`. |
| `press` | Envía una tecla a `target`. |
| `hover` | Posa el cursor sobre `target`. |
| `scroll` | Desplaza hasta `target`. |
| `focus` | No interactúa: señala `highlight` y espera. |
| `wait` | Solo espera. No genera captura. |

## 5. Datos demo

Estados vacíos no enseñan nada. El dataset debe ejercitar la interfaz.

- Valores no nulos en todos los indicadores visibles.
- Variedad suficiente para que una gráfica tenga forma.
- Nombres legibles. Prohibido "Producto 1", "Cliente A", "Lorem ipsum", "N/A".
- Fechas fijas y coherentes entre pantallas.
- Un dataset con identificador versionado: si cambia la interfaz, sube la versión.

## 6. Selectores

- `data-testid` único, permanente y descriptivo.
- Prohibido: CSS posicional, `nth-child`, texto como selector, clases de estilo.
- Un testid por elemento señalado. Si dos pasos señalan el mismo elemento, reutiliza el testid.

## 7. Assets

- Todo local en `docs/demo/assets/`.
- Formatos: PNG, JPEG, SVG, WebP.
- Sin fuentes externas, sin iconos por CDN, sin imágenes remotas en la UI.

## 8. Verificación

Debes dejar un comando reproducible, documentado en `README.md`, que:

1. Levanta la app en `app.base_url`.
2. Ejecuta `demo.reset`.
3. Recorre cada tarea en orden.
4. Falla si un `testid` no existe.
5. Falla si `expect` no se cumple tras el paso.
6. Falla si falta una imagen declarada.
7. Escribe `docs/demo/verify-report.json`:

```json
{
  "contract": 1,
  "dataset": "<nombre>-v1",
  "git_sha": "<sha>",
  "ran_at": "<ISO-8601>",
  "ok": true,
  "tasks": [
    {
      "id": "<slug>",
      "ok": true,
      "steps": [ { "id": "01-open", "ok": true, "ms": 812 } ]
    }
  ]
}
```

No entregues el manifest si la verificación no pasa completa.

## 9. Checklist de aceptación

- [ ] `tutorial.manifest.json` válido y completo
- [ ] `verify-report.json` con `ok: true` y todos los pasos en `ok`
- [ ] Seed corre dos veces sin duplicar
- [ ] Reset devuelve el mismo estado
- [ ] Todos los `testid` del manifest existen
- [ ] Todos los `expect` se cumplen
- [ ] Una imagen por paso en `media/<task>/`
- [ ] Un `rect` por elemento señalado
- [ ] Cero URLs externas
- [ ] Cero valores de credenciales
- [ ] Ningún indicador en cero por falta de datos
- [ ] Cada tarea termina en una pantalla válida, sin callejón sin salida

## 10. Anti-patrones (rechazo automático)

- Capturas con modales del navegador, toolbars de dev o scrollbars raras.
- Loaders capturados a medio terminar.
- Pasos que dependen de un estado que no crea ningún paso anterior.
- Credenciales escritas en el manifest, en el README o en el seed.
- Datos que cambian entre ejecuciones.
- Tutoriales con más de 7 minutos de recorrido por tarea.

## 11. Handoff

Devuelve solo esto:

```
repo:      <ruta absoluta>
base_url:  <url>
start:     <comando>
contract:  <ruta a docs/demo/>
dataset:   <nombre>-v1
roles:     <lista>
tasks:     <lista>
```

Nada más. El generador lee el manifest y hace el resto.
