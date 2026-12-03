# Demo interactiva · JSM Oriente

Contrato v1 con 18 tareas y 93 pasos.
Roles: Contador, Cajero, Administrador. Tareas: acceso-contador, acceso-cajero, panel-negocio, inventario-consulta, pos-venta-cup, pos-pago-mixto, recepcion-boleta, cierre-turno, ventas-historial, gastos-consulta, rrhh-nomina, reportes-financieros, clientes-ficha, configuracion-tasas, catalogo-producto, importar-productos, produccion-lotes, compras-proveedores.

## Requisitos

- ERP portable en `F:\REPOSITORIOS GitHUB\Jimena\output\erp-portable`.
- MySQL, PHP 8.3 y Nginx del paquete portable.
- Node 20+ y dependencias de `F:\REPOSITORIOS GitHUB\Demo-Interactiva` para verificar y renderizar.
- Credenciales solo por variables de entorno. No hay credenciales en este directorio.

## Arranque

1. Instalar dependencias del ERP desde `output\erp-portable\app`: `composer install && npm install && npm run build`.
2. Arrancar MySQL, PHP-CGI y Nginx con `Iniciar ERP.bat` desde `output\erp-portable`.
3. Comprobar salud en `http://127.0.0.1:8080/login`.

## Reset

Desde `output\erp-portable\app`:

```bash
php artisan migrate:fresh --seed --force --no-interaction
```

El seed es idempotente y deja la fecha fija `2026-11-28` con el modo estable `?demo=1`.

## Credenciales por entorno

Las cuentas del manifest solo declaran nombres de variable:

- Contador: `DEMO_CONTADOR_USER`, `DEMO_CONTADOR_PASS`
- Cajero: `DEMO_CAJERO_USER`, `DEMO_CAJERO_PASS`
- Administrador: `DEMO_ADMIN_USER`, `DEMO_ADMIN_PASS`

Define esas variables en tu entorno antes de grabar o verificar. No las escribas en archivos.

## Verificación

Desde `F:\REPOSITORIOS GitHUB\Demo-Interactiva`:

```bash
npm run plan -- --project jimena
npm run verify -- --project jimena
npm run render -- --project jimena --manifest projects/jimena/demo/tutorial.manifest.json --html --out projects/jimena/tutorial
node projects/jimena/demo/verify-offline.mjs   # recorrido completo, file://, red bloqueada
node projects/jimena/demo/check-ui.mjs         # práctica, búsqueda, rol, zoom, cine, guía, enlace
node projects/jimena/demo/check-a11y.mjs       # axe-core, WCAG 2.1 A y AA, escritorio y móvil
node projects/jimena/demo/check-offline.mjs    # cero recursos externos, todo en la carpeta
node projects/jimena/demo/check-tutorial.mjs   # 111 escenas, 93 capturas, 0 overlays residuales
node projects/jimena/demo/check-secrets.mjs    # ninguna credencial DEMO_* en la entrega
```

## Qué trae el visor

- Ver demo con cursor, cámara y globo; paso a paso; y **Probar yo**, que espera tu clic en cada paso.
- **Ampliar** la captura a tamaño real con rueda y arrastre, y **pantalla completa** (`F`) para proyectar.
- **Buscador** de pasos y filtro por rol en la línea de tiempo.
- Retoma donde lo dejaste, y cada paso tiene enlace directo (`#paso-34`).
- **Guía imprimible** en PDF: una hoja por capítulo con captura, explicación y resultado esperado.

## Entregables

- `F:\REPOSITORIOS GitHUB\Demo-Interactiva\projects\jimena\tutorial\`: carpeta autocontenida (`index.html`, `assets/` y `media/` en WebP). Se abre con doble clic en `index.html` y funciona sin red.
- `F:\REPOSITORIOS GitHUB\Demo-Interactiva\projects\jimena\tutorial.html`: misma demo en un solo archivo, para cuando se prefiera un único fichero (`--single`).
- `media/`: una captura 1280x720 por paso.
- `tutorial.manifest.json`: contrato con `rect`, `data-testid` y `expect` por paso.
- `verify-report.json`: resultado de la verificación, escrito desde la salida de `npm run verify`.

Empaquetado del HTML desde las capturas grabadas:

```bash
npm run record -- --project jimena
node projects/jimena/demo/package-demo.mjs
npm run render -- --project jimena --manifest projects/jimena/demo/tutorial.manifest.json --html --out projects/jimena/tutorial
```

Para un solo archivo, añade `--single` y apunta `--out` a un `.html`.

## Handoff

```
repo:      F:\REPOSITORIOS GitHUB\Jimena\output\erp-portable\app
base_url:  http://127.0.0.1:8080
start:     Iniciar ERP.bat
contract:  F:\REPOSITORIOS GitHUB\Demo-Interactiva\projects\jimena\demo
dataset:   jimena-demo-v1
roles:     Contador, Cajero, Administrador
tasks:     acceso-contador, acceso-cajero, panel-negocio, inventario-consulta, pos-venta-cup, pos-pago-mixto, recepcion-boleta, cierre-turno, ventas-historial, gastos-consulta, rrhh-nomina, reportes-financieros, clientes-ficha, configuracion-tasas, catalogo-producto, importar-productos, produccion-lotes, compras-proveedores
```
