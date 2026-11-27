# Purchase Items Table Cost Display Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mostrar descripción, cantidad de paquetes y costo total por línea en la tabla de artículos agregados de una factura de compras.

**Architecture:** Se conserva el modelo `PurchaseItem` existente y solo se repara la pérdida de `unit`, `units_per_package` y `total_cost` en `calculateItemValues`, además de agregar una columna calculada en el render. No se tocan APIs, base de datos ni cálculos de descuento/ISV/total.

**Tech Stack:** Next.js 16.4.5, React, TypeScript, Tailwind, componentes UI locales (`Input`, `Button`).

**Spec:** `docs/superpowers/specs/2026-11-26-purchase-items-table-description-packages-cost-design.md`

## Global Constraints

- Leer la guía relevante en `node_modules/next/dist/docs/` antes de escribir código, según `AGENTS.md`.
- No usar `git add -A`: hay cambios sin commit ajenos al plan. Hacer stage solo por path.
- Sin push ni merge sin permiso del usuario.
- `npm run lint` está roto preexistente (Next 16 removió `next lint`). No usarlo como gate.
- Baseline `tsc` con `npx tsc --noEmit --incremental false`: 3 errores preexistentes (`businessname` ×2 en purchases, `commercial_name` ×1 en suppliers). No se deben agregar nuevos.
- No hay framework de tests; verificar con aserciones `node` sobre el source y con `tsc`.
- Costo Total = `(quantity || 0) * (units_per_package || 1) * (unit_price || 0)`, antes de descuento e ISV, con `formatCurrency`.
- Aislamiento por empresa: la empresa la decide `contextoDeEmpresa` en servidor; nunca se usa `companyId` del cliente. `createPurchase` ya escribe `company_id: companyId` en `Purchase` y `PurchaseItem`; este cambio no debe debilitarlo.
- No cambiar el `unit_price` automático ni los totales generales.

## Review Focus

- Artículo sin `units_per_package`: la columna debe usar `1` como fallback y no mostrar `NaN` — cubierto por la aserción de `(item.units_per_package || 1)`.
- Cantidad o precio en cero: la columna debe mostrar `L0.00`, no `NaN` — cubierto por las aserciones de `(item.quantity || 0)` y `(item.unit_price || 0)`.
- Descuento o ISV aplicados: no deben alterar Costo Total — cubierto por la aserción de que la fórmula no incluye `discount_amount` ni `tax_amount`.
- Tabla vacía: `colSpan` debe cuadrar con 9 columnas — cubierto por la aserción de `colSpan={9}`.
- Cálculos existentes: Subtotal, ISV, Total y precio unitario automático deben permanecer — cubierto por la aserción de que sus encabezados y expresiones siguen presentes.
- Aislamiento por empresa: los artículos mostrados no deben mezclar companies — cubierto por la aserción de que `contextoDeEmpresa` sigue en la ruta y que `company_id` se escribe al insertar `PurchaseItem`.

---

### Task 1: Mostrar las tres columnas en la tabla de artículos

**Files:**
- Modify: `app/companies/[id]/purchases/page.tsx:238-264` (`calculateItemValues`)
- Modify: `app/companies/[id]/purchases/page.tsx:1150-1203` (encabezados, fila y estado vacío)
- Test: aserción `node` en línea sobre el source (sin archivo nuevo)

**Interfaces:**
- Consumes: `newItem` con `product_name`, `quantity`, `unit`, `units_per_package`, `unit_price`, `total_cost`, `discount_percentage` y `tax_rate`.
- Produces: `items: PurchaseItem[]` con `unit`, `units_per_package` y `total_cost` preservados; tabla con columnas `Descripción`, `Cant. Paquetes`, `Costo Total`, `P.Unit`, `Desc.`, `Subtotal`, `ISV`, `Total` y acciones.

- [ ] **Step 1: Escribir la aserción que falla**

Guarda este comando como verificación temporal (no crear archivo de test):

```bash
node <<'NODE'
const fs = require('fs');
const s = fs.readFileSync('app/companies/[id]/purchases/page.tsx', 'utf8');
const route = fs.readFileSync('app/api/purchases/route.ts', 'utf8');
const db = fs.readFileSync('lib/purchase-db.ts', 'utf8');
const checks = [
  ['preserva unit', /unit:\s*item\.unit/.test(s)],
  ['preserva units_per_package', /units_per_package:\s*item\.units_per_package/.test(s)],
  ['preserva total_cost', /total_cost:\s*item\.total_cost/.test(s)],
  ['encabezado Cant. Paquetes', s.includes('Cant. Paquetes')],
  ['encabezado Costo Total', s.includes('<th className="text-right p-2">Costo Total</th>')],
  ['fórmula costo total', /\(item\.quantity \|\| 0\)\s*\*\s*\(item\.units_per_package \|\| 1\)\s*\*\s*\(item\.unit_price \|\| 0\)/.test(s)],
  ['formateo moneda', /formatCurrency\(\s*\(item\.quantity \|\| 0\)\s*\*\s*\(item\.units_per_package \|\| 1\)\s*\*\s*\(item\.unit_price \|\| 0\)/.test(s)],
  ['sin descuento en fórmula', !/\(item\.quantity \|\| 0\)[\s\S]{0,140}discount_amount/.test(s)],
  ['colSpan 9', s.includes('colSpan={9}')],
  ['conserva P.Unit', s.includes('P.Unit')],
  ['conserva Subtotal', s.includes('Subtotal')],
  ['conserva ISV', s.includes('ISV')],
  ['conserva total automático', s.includes('Precio Unit. (Auto)')],
  ['aislamiento ruta', route.includes('contextoDeEmpresa')],
  ['aislamiento company en items', /company_id: companyId[\s\S]{0,1200}\.from\('PurchaseItem'\)\.insert/.test(db)]
];
const failed = checks.filter(([, ok]) => !ok).map(([name]) => name);
if (failed.length) { console.error('FAIL:', failed.join(', ')); process.exit(1); }
console.log('OK');
NODE
```

- [ ] **Step 2: Ejecutar la aserción y confirmar que falla**

Run: el comando del Step 1

Expected: `FAIL: preserva unit, preserva units_per_package, preserva total_cost, encabezado Cant. Paquetes, encabezado Costo Total, fórmula costo total, formateo moneda, colSpan 9` y `exit 1`. Las comprobaciones de conservación de columnas y aislamiento ya pasan en RED.

- [ ] **Step 3: Preservar los campos en `calculateItemValues`**

En el objeto retornado por `calculateItemValues` (`page.tsx:250-263`), agregar exactamente:

```ts
      unit: item.unit,
      units_per_package: item.units_per_package,
      total_cost: item.total_cost,
```

No cambiar `quantity`, `unit_price`, `discount_*`, `subtotal`, `tax_*` ni `total`.

- [ ] **Step 4: Actualizar encabezados, celda y `colSpan`**

En `page.tsx:1153-1162`:
- Cambiar `<th className="text-center p-2">Cant.</th>` por `<th className="text-center p-2">Cant. Paquetes</th>`.
- Insertar justo después `<th className="text-right p-2">Costo Total</th>`.

En `page.tsx:1174-1189`, insertar después de la celda de cantidad:

```tsx
                          <td className="p-2 text-right">
                            {formatCurrency(
                              (item.quantity || 0) *
                                (item.units_per_package || 1) *
                                (item.unit_price || 0)
                            )}
                          </td>
```

En `page.tsx:1167`, cambiar `colSpan={8}` por `colSpan={9}`.

No tocar las celdas de `P.Unit`, `Desc.`, `Subtotal`, `ISV` ni `Total`.

- [ ] **Step 5: Ejecutar la aserción y confirmar que pasa**

Run: el comando del Step 1

Expected: `OK` y `exit 0`.

- [ ] **Step 6: Verificar typecheck contra baseline**

```bash
npx tsc --noEmit --incremental false 2>&1 | grep -E 'purchases/page|suppliers/page'
```

Expected: exactamente 3 líneas, las preexistentes:

```text
app/companies/[id]/purchases/page.tsx(340,66): error TS2339: Property 'businessname' does not exist on type 'Supplier'.
app/companies/[id]/purchases/page.tsx(519,66): error TS2339: Property 'businessname' does not exist on type 'Supplier'.
app/companies/[id]/suppliers/page.tsx(139,11): error TS2339: Property 'commercial_name' does not exist on type 'Supplier'.
```

- [ ] **Step 7: Commit**

```bash
git add app/companies/[id]/purchases/page.tsx docs/superpowers/specs/2026-11-26-purchase-items-table-description-packages-cost-design.md docs/superpowers/plans/2026-11-26-purchase-items-table-cost-display.md
git commit -m "feat(purchases): show packages and total cost in added items table"
```
