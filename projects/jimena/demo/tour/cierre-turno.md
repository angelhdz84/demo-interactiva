# Cerrar el turno y cuadrar la caja

- **Rol:** Cajero
- **Objetivo:** Explicar un descuadre y cerrar la caja con auditoría
- **Ruta inicial:** `/turno/cierre`

## 01 · goto

Abre el cierre de caja. Aquí se cuadra el efectivo contado.

Pista: Pantalla Cerrar turno.

## 02 · focus

Este es el efectivo que debería haber en el cajón.

Pista: Bloque de resultado.

## 03 · type

Escribe el efectivo contado. Para la demo dejamos cero y aparece el descuadre.

Pista: Campo Efectivo contado (CUP).

## 04 · type

Explica el descuadre. El motivo es obligatorio y queda registrado.

Pista: Campo Motivo del descuadre.

## 05 · click

Pulsa Confirmar cierre. Aparece el aviso final antes de bloquear la caja.

Pista: Botón Confirmar cierre.

## 06 · click

Confirma el cierre. Se genera el ticket y la sesión del cajero termina.

Pista: Botón Sí, cerrar turno.
