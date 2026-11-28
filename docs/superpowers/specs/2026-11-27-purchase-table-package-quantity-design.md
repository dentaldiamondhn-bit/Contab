# Purchase Table Package Quantity — Design

## Intent
La tabla de artículos en el formulario de compras muestra `Costo Total` y `Total` con el mismo valor desde el cambio anterior. El usuario quiere eliminar esa duplicación y hacer visible la cantidad de unidades por paquete.

## Goals
- Reemplazar la columna `Costo Total` por `Cant. x Paquete` en `app/companies/[id]/purchases/page.tsx`.
- Mostrar `item.units_per_package || 1` en la nueva columna.
- Mantener `Total` mostrando `formatCurrency(item.total_cost || 0)`.

## Non-goals / Anti-goals
- No cambiar `lib/purchase-totals.ts`, `calculateTotals()`, `item.total`, el total general ni el payload guardado.
- No cambiar APIs, base de datos, esquema ni aislamiento por empresa.
- No eliminar el campo del formulario `Costo Total (L)`; sigue siendo la entrada que alimenta `item.total_cost`.
- No tocar los modales de vista/edición ni otras tablas.
- No renombrar encabezados distintos ni cambiar el número de columnas.

## Constraints
- `units_per_package` es opcional; usar `|| 1` para consistencia con el helper y la descripción de la fila.
- El cambio es solo de presentación en la tabla de creación de artículos.
- No hay framework de tests; verificar con aserción `node` sobre el source y `npx tsc --noEmit --incremental false` contra el baseline validado.
- Cambios sin commit ajenos permanecen intactos en `main`.

## Approaches
**A) Nueva columna `Cant. x Paquete` (elegida).** Quitar encabezado y celda de `Costo Total`; agregar el encabezado y la celda de `Cant. x Paquete` en la misma posición. Trade-off: la fila sigue mostrando la conversión en la descripción, pero ahora el dato también es escaneable como columna.

**B) Renombrar `Cant. Paquetes`.** Cambiar la etiqueta a `Cantidad por Paquete` sin agregar columna. Trade-off: la celda sigue mostrando `item.quantity` (paquetes), por lo que la etiqueta sería engañosa.

**C) `Cantidad Total (unidades)`.** Mostrar `quantity × units_per_package` en lugar de `Costo Total`. Trade-off: responde a una pregunta distinta; no muestra las unidades por paquete.

## Decisions
- MiCall: encabezado `Cant. x Paquete`, celda centrada con `{item.units_per_package || 1}`, ubicada donde estaba `Costo Total`.
- MiCall: eliminar solo la columna de la tabla; conservar el input `Costo Total (L)`.
- MiCall: mantener `colSpan={9}` porque se reemplaza una columna por otra.

## What's left
- Editar encabezado y celda en `app/companies/[id]/purchases/page.tsx`.
- Verificar con aserción `node` y `tsc` contra baseline.
