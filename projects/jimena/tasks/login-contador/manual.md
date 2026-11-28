---
title: Entrar al sistema como contador
role: Contador
project: jimena
task: login-contador
locale: es-CU
generated_at: 2026-11-27T19:10:20.022Z
---

# Entrar al sistema como contador

**Rol:** Contador  
**Proyecto:** jimena  
**Entorno:** http://127.0.0.1:8080  

## Antes de empezar

- Usa un entorno de demo/prueba. No uses datos reales.
- Verifica que tienes acceso con el rol indicado.

## Pasos

### 1. Abre la pantalla de inicio de sesión.

Abre la pantalla de inicio de sesión.

- **Acción:** `goto` en `/login`
- **Pantalla:** http://127.0.0.1:8080/login

![Paso 1: Abre la pantalla de inicio de sesión.](shots/01-goto.png)

### 2. Escribe tu usuario o correo y tu contraseña.

Escribe tu usuario o correo y tu contraseña.

- **Acción:** `fill` en `role=textbox[name='Usuario o correo']`
- **Pantalla:** http://127.0.0.1:8080/login

![Paso 2: Escribe tu usuario o correo y tu contraseña.](shots/02-fill.png)

<small>Zona destacada: x=663, y=197, w=365, h=44</small>

### 3. Escribe tu usuario o correo y tu contraseña.

Escribe tu usuario o correo y tu contraseña.

- **Acción:** `fill` en `role=textbox[name='Contraseña']`
- **Pantalla:** http://127.0.0.1:8080/login

![Paso 3: Escribe tu usuario o correo y tu contraseña.](shots/03-fill.png)

<small>Zona destacada: x=663, y=282, w=365, h=44</small>

### 4. Pulsa Entrar para ir al panel principal.

Pulsa Entrar para ir al panel principal.

- **Acción:** `click` en `role=button[name='Entrar']`
- **Pantalla:** http://127.0.0.1:8080/login

![Paso 4: Pulsa Entrar para ir al panel principal.](shots/04-click.png)

<small>Zona destacada: x=663, y=390, w=365, h=52</small>

## Resultado esperado

Completaste el flujo "Entrar al sistema como contador" para el rol Contador.

## Si algo no coincide

- La interfaz pudo cambiar. Ejecuta `npm run dev -- verify --project jimena --task login-contador`.
- Si el paso falla, revisa que estás en entorno demo y con el rol correcto.