# Purchase Table Subtotal Column — Design

## Intent
La tabla de artículos del formulario de compras muestra `Subtotal` por artículo y también un renglón `Subtotal:` en el resumen inferior. El usuario considera duplicada la columna de la tabla y quiere eliminarla.

## Goals
- Eliminar el encabezado `<th className="text-right p-2">Subtotal</th>` de `app/companies/[id]/purchases/page.tsx`.
- Eliminar la celda `<td className="p-2 text-right">{formatCurrency(item.subtotal)}</td>` de esa misma tabla.
- Ajustar el estado vacío a `colSpan={8}`.
- Conservar el resumen `Subtotal:`, `ISV`, `TOTAL` y las columnas restantes sin cambios.

## Non-goals / Anti-goals
- No eliminar `calculateTotals()`, `item.subtotal`, el valor desestructurado `subtotal` ni los campos `subtotal` del payload.
- No tocar el modal de edición: su tabla y su resumen quedan intactos.
- No cambiar APIs, base de datos, esquema ni aislamiento por empresa.
- No renombrar otros encabezados, cambiar `Total` ni alterar el orden de las columnas restantes.

## Constraints
- El cambio es solo de presentación en la tabla de creación de artículos.
- El duplicado se resuelve eliminando la columna; el subtotal general sigue visible en el resumen.
- No hay framework de tests; verificar con aserción `node` sobre el source, `lib/purchase-totals.test.ts` y `npx tsc --noEmit --incremental false` contra el baseline de 409 líneas.
- `npm run lint` está roto preexistentemente por Next 16; no se usa como gate.
- Cambios sin commit ajenos en `main` permanecen intactos; trabajo en worktree aislado, sin push ni merge sin permiso.

## Approaches
**A) Quitar solo la columna de la tabla principal (elegida).** Quitar el `<th>` y el `<td>` de `item.subtotal`, bajar `colSpan` de 9 a 8 y conservar resumen, helper y payload. Trade-off: se pierde el subtotal individual antes de ISV en esa tabla, que era el duplicado señalado.

**B) Quitar también el renglón `Subtotal:` del resumen.** Elimina toda referencia visible al subtotal en la creación. Trade-off: cambia información financiera visible y ya no se eliminaría solo el duplicado de la tabla.

**C) Quitar `Subtotal` en la tabla principal y en el modal de edición.** Más consistente entre pantallas. Trade-off: amplía el alcance a otra vista donde la columna etiquetada `Subtotal` muestra `item.total`; no fue lo pedido.

## Decisions
- MiCall: eliminar únicamente encabezado y celda de la tabla principal del formulario de compras.
- MiCall: cambiar `colSpan={9}` a `colSpan={8}` solo en el estado vacío de esa tabla.
- MiCall: conservar `calculateTotals()`, el destructure `subtotal`, el resumen inferior, el payload, el helper y el modal de edición.

## What's left
- Editar `app/companies/[id]/purchases/page.tsx` en los tres fragmentos indicados.
- Verificar con aserción `node` sobre el source, test directo del helper y `tsc` contra baseline.
