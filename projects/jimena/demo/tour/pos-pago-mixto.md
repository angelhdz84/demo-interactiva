# Cobrar con pagos mixtos

- **Rol:** Cajero
- **Objetivo:** Combinar efectivo CUP y USD en una misma venta
- **Ruta inicial:** `/pos`

## 01 · goto

Abre el punto de venta para preparar otra venta.

Pista: Pantalla Punto de venta.

## 02 · type

Busca Plantilla Gel. El mismo producto sirve para mostrar el cobro mixto.

Pista: Campo Buscar del POS.

## 03 · click

Pulsa Agregar para poner el producto en el ticket.

Pista: Botón Agregar de la ficha.

## 04 · click

Pulsa Cobrar. El panel de pagos admite varias monedas a la vez.

Pista: Botón Cobrar del ticket.

## 05 · click

Añade Efectivo CUP y escribe 560.

Pista: Botón Añadir Efectivo CUP.

## 06 · type

Escribe 560 CUP. Falta el resto del total.

Pista: Primer campo de pago.

## 07 · click

Añade Efectivo USD. La tasa del día convierte el monto a CUP.

Pista: Botón Añadir Dólar.

## 08 · type

Escribe 2 USD en su campo. Con la tasa de 320, completa los 1200 CUP.

Pista: Campo de pago en USD.

## 09 · press

Confirma con Tab. El sistema suma ambos pagos y habilita la venta.

Pista: Campo de pago en USD.

## 10 · click

Pulsa Confirmar venta. La venta mixta queda registrada.

Pista: Botón Confirmar venta.
