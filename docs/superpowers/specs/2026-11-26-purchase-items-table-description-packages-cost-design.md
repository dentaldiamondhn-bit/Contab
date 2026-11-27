# Purchase Items Table — Descripción, Cantidad de Paquetes, Costo Total

## Intent
El usuario quiere que, en la tabla de artículos ya agregados a la factura de compras, se vean explícitamente tres datos: descripción, cantidad de paquetes y costo total. Hoy la tabla muestra `product_name`, `quantity` (sin indicar que son paquetes) y columnas monetarias de subtotal/ISV/total, pero no muestra el detalle de unidades por paquete ni un "costo total" por línea.

## Root cause
`calculateItemValues` en `app/companies/[id]/purchases/page.tsx:238-264` construye el artículo agregado con un objeto nuevo que omite `unit`, `units_per_package` y `total_cost`. Por eso el subtítulo `quantity × units_per_package = unidades` que ya existe en el render nunca aparece.

## Goals
- Mantener la columna "Descripción" con el valor que el usuario escribe en el campo "Descripción *" (que actualmente se guarda en `product_name`).
- Renombrar "Cant." a "Cant. Paquetes" y mostrar debajo `× UPP = N unidades`.
- Agregar una columna "Costo Total" con `(quantity || 0) * (units_per_package || 1) * (unit_price || 0)`, antes de descuento e ISV, formateada como moneda.
- Preservar `unit`, `units_per_package` y `total_cost` al agregar el artículo; la columna se calcula con la fórmula anterior, no con `total_cost` escrito.
- Ajustar `colSpan` de 8 a 9 en el estado vacío.

## Non-goals / Anti-goals
- No cambiar el cálculo de `unit_price` automático en el formulario.
- No cambiar subtotal, descuento, ISV, total ni los totales generales.
- No agregar inputs nuevos ni modales; el formulario ya tiene "Descripción *", "Unidades por Paquete", "Cantidad (Paquetes)" y "Costo Total (L)".
- No tocar APIs, base de datos ni payloads guardados.
- No rediseñar responsive.

## Constraints
- Aislamiento por empresa: todo lo que se muestra o guarda debe quedar scoped por `company_id` decidido en servidor (`contextoDeEmpresa`), nunca por `companyId` del cliente. `app/api/purchases/route.ts` y `lib/purchase-db.ts` ya lo hacen para compras y `PurchaseItem`; este cambio no debe bypassarlo.
- Campo `description` existe en `PurchaseItem`, pero el único input visible etiquetado "Descripción *" escribe `product_name`. No existe input separado para `description`.
- Verificación disponible: aserciones `node` sobre el source y `npx tsc --noEmit --incremental false`; no hay suite de tests ni `npm run lint` funcional.
- Baseline `tsc`: 3 errores preexistentes (`businessname` ×2 en purchases, `commercial_name` ×1 en suppliers). No se deben agregar nuevos.
- `unit_price` ya se redondea a 2 decimales en el formulario; la columna usa ese valor, por lo que puede diferir en centavos del "Costo Total (L)" tecleado. Aceptado como consecuencia de la fórmula elegida por el usuario.

## Approaches
**A) Columnas explícitas (elegida).** Agregar "Costo Total" como columna nueva, conservar P.Unit/Desc./Subtotal/ISV/Total y cargar los campos que hoy se pierden. Trade-off: tabla más ancha, pero cero riesgo sobre los cálculos existentes.

**B) Renombrar columnas existentes.** Cambiar "Subtotal" por "Costo Total" y "Cant." por "Cant. Paquetes". Trade-off: más compacto, pero mezcla el costo con descuento/ISV y hace ambiguo el total de la línea; se descarta.

## Decisions
- Corrección del usuario: "Costo Total" es `(cantidad de paquetes × unidades por paquete × precio unitario)`, antes de descuento e ISV; con 5 × 10 y precio L 10 muestra **L 500.00** mediante `formatCurrency`. Se conserva `total_cost` en el item, pero la columna usa la fórmula para respetar la definición corregida.
- MiCall: el detalle de unidades se mantiene en gris debajo de "Cant. Paquetes" ya que ese código existe y solo necesita que los datos lleguen al item.
- MiCall: no se muestra `item.description` porque ningún input la llena; "Descripción" sigue siendo `product_name`.

## What's left
- Implementar en `app/companies/[id]/purchases/page.tsx`: preservar campos en `calculateItemValues`, encabezados, celda de "Costo Total" y `colSpan`.
- Verificar con aserción `node` y `tsc` contra baseline.
