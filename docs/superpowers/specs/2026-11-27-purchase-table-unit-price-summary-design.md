# Purchase Table Unit Price and Summary — Design

## Intent
El usuario quiere quitar `P.Unit` de la tabla de artículos del formulario de compras porque el origen del subtotal era confuso. Además, quiere que el subtotal del resumen se derive del total ya mostrado en la tabla, quitando el IVA incluido.

## Goals
- Eliminar el encabezado `<th className="text-right p-2">P.Unit</th>` y la celda `<td className="p-2 text-right">{formatCurrency(item.unit_price)}</td>` de la tabla principal en `app/companies/[id]/purchases/page.tsx`.
- Ajustar el estado vacío de esa tabla a `colSpan={7}`.
- Calcular el resumen desde la columna `Total` mostrada: `bruto = Σ (item.total_cost || item.total || 0)`, centralizado en `calculatePurchaseSummaryTotals()`.
- Mostrar `Subtotal = bruto / (1 + taxRate / 100)`, `ISV = bruto − Subtotal` y `TOTAL = bruto`.
- Mantener la coherencia entre el resumen visible y los totales guardados por `handleSubmit` y `handleUpdatePurchase`.

## Non-goals / Anti-goals
- No eliminar el input `Precio Unit. (Auto)` ni `unit_price` del estado, del helper, de la tabla del modal de edición ni del payload por artículo.
- No cambiar `lib/purchase-totals.ts` ni el cálculo de `item.subtotal`, `item.tax_amount` o `item.total` por artículo.
- No tocar el checkbox “Los precios ya incluyen ISV” ni su efecto en los cálculos por artículo.
- No cambiar APIs, base de datos, esquema ni aislamiento por empresa.
- No renombrar otras columnas ni alterar el orden de las restantes.

## Constraints
- La tasa es la seleccionada en la pantalla: 15% por defecto, también 18% o 0% (`page.tsx:900-913`). Con 0%, `Subtotal = bruto` e `ISV = 0`.
- La nueva fórmula aplica siempre, sin depender del checkbox, porque la columna `Total` de la tabla de creación muestra `item.total_cost || item.total || 0`, un monto con IVA.
- `calculateTotals()` es compartido por el formulario de creación y el modal de edición; delega en `calculatePurchaseSummaryTotals()` y usa `item.total_cost || item.total || 0`, porque `total_cost` se inicializa en `0` en el flujo normal y `??` nunca caería a `item.total`.
- El payload por artículo mantiene sus campos y su redondeo actual; el cambio se limita a los totales globales derivados de `calculateTotals()`.
- No hay framework de tests; verificar con aserción `node` sobre el source, `lib/purchase-totals.test.ts` y `npx tsc --noEmit --incremental false` contra el baseline de 409 líneas.
- `npm run lint` está roto preexistentemente por Next 16; no se usa como gate.
- Cambios sin commit ajenos en `main` permanecen intactos; trabajo en worktree aislado, sin push ni merge sin permiso.

## Approaches
**A) Quitar `P.Unit` y derivar el resumen desde `Total` (elegida).** Elimina la columna, ajusta `colSpan` a 7 y cambia solo `calculateTotals()`. Trade-off: el precio unitario deja de verse en la tabla, pero sigue editable y guardado; el subtotal pasa a explicarse desde el total ya visible.

**B) Solo cambiar el resumen y conservar `P.Unit`.** Haría el subtotal más claro sin quitar la columna. Trade-off: incumple la primera petición del usuario de eliminar `P.Unit`.

**C) Cambiar el cálculo por artículo en `lib/purchase-totals.ts`.** Reescribiría `item.subtotal`, `item.tax_amount` e `item.total` para todos los artículos. Trade-off: alcance mucho mayor, afecta lo guardado y no era necesario para explicar el resumen.

## Decisions
- MiCall: quitar `P.Unit` únicamente de la tabla principal del formulario de compras.
- MiCall: `colSpan={8}` → `colSpan={7}` en el estado vacío de esa tabla.
- MiCall: `bruto = Σ (item.total_cost || item.total || 0)`, con `taxRate` de la pantalla; si es 0, sin división.
- MiCall: `Subtotal = bruto / (1 + taxRate / 100)` e `ISV = bruto − Subtotal`; `TOTAL = bruto`.
- MiCall: no tocar el checkbox, el helper, el input de precio unitario, el modal de edición, la API ni la BD.

## What's left
- Editar encabezado, celda y `colSpan` en `app/companies/[id]/purchases/page.tsx`.
- Reemplazar `calculateTotals()` para derivar los totales globales desde la columna `Total`.
- Verificar con aserción `node` sobre el source, test directo del helper y `tsc` contra baseline.
