---
title: "{{goal}}"
role: "{{role}}"
project: "{{project}}"
---

# {{goal}}

**Rol:** {{role}}  
**Proyecto:** {{project}}  
**Entorno:** {{base_url}}

## Antes de empezar

- Usa un entorno de demo/prueba. No uses datos reales.
- Confirma que tu usuario tiene el rol indicado.
- Si ves un mensaje de acceso denegado, contacta al administrador.

## Pasos

{{#each shots}}
### {{n}}. {{caption}}

{{say}}

- **Acción:** `{{action}}` {{#if target}}en `{{target}}`{{/if}}
{{#if url}}- **Pantalla:** {{url}}{{/if}}

![Paso {{n}}: {{caption}}]({{file}})

{{/each}}

## Resultado esperado

Has completado: {{goal}}.

## Problemas comunes

- **No veo el botón o campo:** la pantalla pudo cambiar; ejecuta `verify`.
- **No puedo entrar:** revisa usuario/clave demo y rol.
- **Error de conexión:** verifica que la app demo esté corriendo.
