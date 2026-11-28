# Purchase Total Column — Costo Total

## Intent
El usuario quiere que la columna `Total` de la tabla de artículos de una compra muestre el `Costo Total` del artículo. Hoy muestra `item.total`, que con descuento/ISV cero equivale a `cantidad de paquetes × precio unitario`, y eso no es lo que espera ver.

## Goals
- Cambiar únicamente la celda `Total` de cada fila en `app/companies/[id]/purchases/page.tsx` para renderizar `formatCurrency(item.total_cost || 0)`.
- Mantener `Costo Total`, `P.Unit`, `Desc.`, `Subtotal` e `ISV` como están.

## Non-goals / Anti-goals
- No cambiar `item.total`, `calculateTotals()` ni el `Total:` general de la factura.
- No cambiar `lib/purchase-totals.ts`, APIs, base de datos ni esquema.
- No modificar el payload guardado ni el aislamiento por empresa (`contextoDeEmpresa` / `company_id`).
- No renombrar encabezados ni agregar columnas.

## Constraints
- `PurchaseItem.total_cost` es opcional; usar `|| 0` igual que la columna `Costo Total` ya existente.
- El cambio es solo de presentación en la tabla de artículos.
- No hay framework de tests; verificar con una aserción `node` sobre el source y con `npx tsc --noEmit --incremental false` contra el baseline validado.
- Cambios sin commit ajenos permanecen intactos en `main`.

## Approaches
**A) Solo la columna `Total` (elegida).** Cambiar una celda para mostrar `item.total_cost`. Trade-off: el `Total:` general y lo guardado siguen con la regla anterior, por lo que `Subtotal + ISV` puede no coincidir con el `Total` mostrado en la fila; es el alcance que pidió el usuario.

**B) Total de línea y resumen.** Hacer que `item.total` valga `total_cost` en el helper. Trade-off: cambia el total general y lo guardado; más riesgo y fuera del alcance elegido.

**C) Todo desde `Costo Total`.** Recalcular precio unitario, subtotal e ISV desde `total_cost`. Trade-off: cambia varias reglas y la entrada del usuario; se descarta.

## Decisions
- MiCall: usar `formatCurrency(item.total_cost || 0)` para coincidir con el fallback ya usado en la columna `Costo Total`.
- MiCall: conservar el encabezado `Total` y el resto de celdas sin cambios.

## What's left
- Editar la celda `Total` de la fila en la tabla de artículos.
- Verificar con aserción `node` y `tsc` contra baseline.
