# Tutorial_Clientes Bootstrap Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Crear un proyecto CLI base que genere manuales de usuario final (doc + video) desde URL o ruta local.

**Architecture:** CLI TypeScript con captura Playwright que produce `steps.json`; renderers independientes consumen ese contrato para Markdown/SRT/VTT y video Remotion. Verificación re-ejecuta tareas Playwright.

**Tech Stack:** Node 20+, TypeScript ESM, Commander, Zod, YAML, Playwright, Remotion, React.

**Spec:** Solicitud de usuario en sesión 2026-11-27 (carpeta `F:\REPOSITORIOS GitHUB\Tutorial_Clientes`, listo para abrir con OpenCode).

## Global Constraints

- Datos demo only; nunca producción ni DB real.
- Credenciales por env; nada de secretos en repo.
- `steps.json` es fuente única; docs/video son derivados.
- Selectores accesibles preferidos; paso no verificado no se publica.
- TTS/LLM cloud opt-in; default local/manual.

## Review Focus

- Captura en app real con Livewire/DOM cambiante: selector por rol puede no ser único; el runner debe fallar claro.
- Datos sensibles en screenshots: exigir entorno demo y revisar antes de publicar.
- Render Remotion en Windows: depende de Chrome/deps; `build` debe reportar comando y causa.
- Desfase doc/video: impedir edición manual como fuente; regenerar desde `steps.json`.
- Tiempos de subtítulos: duración por palabras puede no calzar con voz real; ajustar cuando se integre TTS.

## Tasks (bootstrap ejecutado)

### Task 1: Scaffold
- [x] Estructura de carpetas, package.json, tsconfig, gitignore, env example, config example, AGENTS, README.

### Task 2: Contratos y CLI
- [x] Schemas Zod para config y steps.
- [x] CLI Commander con init/plan/record/build/verify.

### Task 3: Record/Verify
- [x] Runner Playwright con screenshots, rect, auth demo, selectors.
- [x] Verify re-ejecuta selectores/presencia de steps.json.

### Task 4: Render
- [x] Markdown manual, SRT/VTT, script de voz stub, composición Remotion base.

### Task 5: Validación pendiente en máquina destino
- [ ] `npm install`
- [ ] `npx playwright install chromium`
- [ ] `npm run typecheck`
- [ ] Smoke test `npm run dev -- --help`
