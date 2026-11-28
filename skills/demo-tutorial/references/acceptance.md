# Checklist de aceptación

## Antes de aceptar docs/demo/

- [ ] `tutorial.manifest.json` existe y tiene `"contract": 1`.
- [ ] `README.md` documenta install/start/reset/credenciales por env.
- [ ] `verify-report.json` existe, `ok: true`, todos los pasos `ok`.
- [ ] Cada tarea tiene `media/<task>/NN-*.png` para cada paso visible.
- [ ] Cada paso con `target` o `highlight` tiene `rect` o es derivable por testid.
- [ ] No hay credenciales literales en manifest, README, seed o capturas.
- [ ] No hay URLs externas (`http://`, `https://`, `//cdn...`) fuera de `app.base_url`.
- [ ] El dataset no deja indicadores vacíos en cero por falta de datos.
- [ ] `seed` es idempotente y `reset` devuelve el estado base.
- [ ] Cada tarea termina en pantalla válida (sin callejón sin salida).

## Handoff mínimo

```
repo:      <ruta absoluta>
base_url:  <url>
start:     <comando>
contract:  <ruta a docs/demo/>
dataset:   <nombre>-v1
roles:     <lista>
tasks:     <lista>
```

## Comandos de verificación (Tutorial_Clientes)

```bash
npx tsx src/cli/index.ts plan --project <name> --manifest <docs/demo>
DEMO_USER=... DEMO_PASS=... npx tsx src/cli/index.ts verify --project <name> --manifest <docs/demo>
npx tsx src/cli/index.ts build --project <name> --manifest <docs/demo> --html --out projects/<name>/tutorial.html
```
