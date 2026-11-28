---
title: Revisar el resumen del panel principal
role: Contador
project: jimena
task: dashboard-resumen
locale: es-CU
generated_at: 2026-11-27T19:12:54.853Z
---

# Revisar el resumen del panel principal

**Rol:** Contador  
**Proyecto:** jimena  
**Entorno:** http://127.0.0.1:8080  

## Antes de empezar

- Usa un entorno de demo/prueba. No uses datos reales.
- Verifica que tienes acceso con el rol indicado.

## Pasos

### 1. Entra al panel principal para ver el estado del negocio.

Entra al panel principal para ver el estado del negocio.

- **Acción:** `goto` en `/dashboard`
- **Pantalla:** http://127.0.0.1:8080/dashboard

![Paso 1: Entra al panel principal para ver el estado del negocio.](shots/01-goto.png)

### 2. Resumen del panel principal

Revisa los indicadores principales y la información del día.

- **Acción:** `note`
- **Pantalla:** http://127.0.0.1:8080/dashboard

![Paso 2: Resumen del panel principal](shots/02-note.png)

## Resultado esperado

Completaste el flujo "Revisar el resumen del panel principal" para el rol Contador.

## Si algo no coincide

- La interfaz pudo cambiar. Ejecuta `npm run dev -- verify --project jimena --task dashboard-resumen`.
- Si el paso falla, revisa que estás en entorno demo y con el rol correcto.