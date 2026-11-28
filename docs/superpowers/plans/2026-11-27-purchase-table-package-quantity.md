# Purchase Table Package Quantity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reemplazar la columna duplicada `Costo Total` por `Cant. x Paquete` en la tabla de artículos de compras.

**Architecture:** Cambio de dos fragmentos en el render de `app/companies/[id]/purchases/page.tsx`: encabezado y celda. No se toca el helper de totales, el payload guardado, el resumen de la factura, APIs ni base de datos.

**Tech Stack:** Next.js 16.4.5, React, TypeScript, Tailwind; verificación con aserción `node` sobre el source y `npx tsc --noEmit --incremental false`.

**Spec:** `docs/superpowers/specs/2026-11-27-purchase-table-package-quantity-design.md`

## Global Constraints

- No usar `git add -A`: hay cambios sin commit ajenos en `main`; hacer stage solo por path.
- Sin push ni merge sin permiso del usuario.
- `npm run lint` está roto preexistente (Next 16 removió `next lint`). No usarlo como gate.
- No hay framework de tests; verificar con aserción `node` sobre el source y con `tsc` contra baseline.
- `units_per_package` es opcional; usar `|| 1`.
- No cambiar `lib/purchase-totals.ts`, `calculateTotals()`, `item.total`, el total general ni el payload guardado.
- No cambiar APIs, base de datos, esquema ni aislamiento por empresa (`contextoDeEmpresa` / `company_id`).
- No eliminar el campo del formulario `Costo Total (L)`.
- No tocar modales de vista/edición ni otras tablas.
- Crear rama/worktree aislado antes de ejecutar; conservar los cambios sin commit de `main`.

## Review Focus

- Artículo sin `units_per_package`: la celda debe mostrar `1`, no vacío ni `NaN` — cubierto por la aserción de `{item.units_per_package || 1}`.
- Artículo con `units_per_package > 1`: la celda debe mostrar ese número exacto, no el total de unidades — cubierto por la aserción de la celda y la conservación de `Cant. Paquetes`.
- El campo del formulario `Costo Total (L)` debe permanecer aunque se elimine la columna de la tabla — cubierto por la aserción de conservación del `<Label>`.
- La columna `Total` debe seguir mostrando `item.total_cost || 0` y el total general `calculateTotals().total` no debe cambiar — cubierto por aserciones de conservación.
- Otras columnas y el aislamiento por empresa no deben cambiar — cubierto por aserciones de conservación sobre `page.tsx`, `route.ts` y `purchase-db.ts`.

---

### Task 1: Reemplazar `Costo Total` por `Cant. x Paquete`

**Files:**
- Modify: `app/companies/[id]/purchases/page.tsx` (encabezados 1144-1152 y celdas 1175-1182)
- Test: aserción `node` temporal sobre el source (sin archivo nuevo)
- Add: `docs/superpowers/specs/2026-11-27-purchase-table-package-quantity-design.md`
- Add: `docs/superpowers/plans/2026-11-27-purchase-table-package-quantity.md`

**Interfaces:**
- Consumes: `items: PurchaseItem[]` con `units_per_package?: number` y `total_cost?: number`.
- Produces: tabla con encabezado `Cant. x Paquete` y celda `{item.units_per_package || 1}` en la posición antes ocupada por `Costo Total`; el resto de la fila queda intacto.

- [ ] **Step 1: Escribir la aserción que falla**

Guarda este comando como verificación temporal (no crear archivo de test):

```bash
node <<'NODE'
const fs = require('fs');
const s = fs.readFileSync('app/companies/[id]/purchases/page.tsx', 'utf8');
const route = fs.readFileSync('app/api/purchases/route.ts', 'utf8');
const db = fs.readFileSync('lib/purchase-db.ts', 'utf8');
const totals = fs.readFileSync('lib/purchase-totals.ts', 'utf8');
const checks = [
  ['Cant. x Paquete header present', s.includes('<th className="text-center p-2">Cant. x Paquete</th>')],
  ['units per package cell present', s.includes('<td className="p-2 text-center">{item.units_per_package || 1}</td>')],
  ['Costo Total header removed', !s.includes('<th className="text-right p-2">Costo Total</th>')],
  ['Costo Total formula cell removed', !/\(item\.quantity \|\| 0\)\s*\*\s*\(item\.units_per_package \|\| 1\)\s*\*\s*\(item\.unit_price \|\| 0\)/.test(s)],
  ['form Costo Total input kept', s.includes('<Label>Costo Total (L)</Label>')],
  ['Total column uses total_cost', s.includes('<td className="p-2 text-right font-medium">{formatCurrency(item.total_cost || 0)}</td>')],
  ['Cant. Paquetes unchanged', s.includes('<th className="text-center p-2">Cant. Paquetes</th>') && s.includes('<td className="p-2 text-center">{item.quantity}</td>')],
  ['P.Unit unchanged', s.includes('<th className="text-right p-2">P.Unit</th>') && s.includes('{formatCurrency(item.unit_price)}')],
  ['Desc. unchanged', s.includes('<th className="text-right p-2">Desc.</th>') && s.includes('{item.discount_percentage}%')],
  ['Subtotal unchanged', s.includes('<th className="text-right p-2">Subtotal</th>') && s.includes('{formatCurrency(item.subtotal)}')],
  ['ISV unchanged', s.includes('<th className="text-right p-2">ISV</th>') && s.includes('{formatCurrency(item.tax_amount)}')],
  ['grand total unchanged', s.includes('formatCurrency(calculateTotals().total)')],
  ['colSpan unchanged', s.includes('colSpan={9}')],
  ['helper untouched', !/total_cost/.test(totals)],
  ['isolation route', route.includes('contextoDeEmpresa')],
  ['isolation company en items', /company_id: companyId[\s\S]{0,1200}\.from\('PurchaseItem'\)\.insert/.test(db)]
];
const failed = checks.filter(([, ok]) => !ok).map(([name]) => name);
if (failed.length) { console.error('FAIL: ' + failed.join(', ')); process.exit(1); }
console.log('OK');
NODE
```

- [ ] **Step 2: Ejecutar la aserción y confirmar que falla**

Run: el comando del Step 1

Expected: `FAIL: Cant. x Paquete header present, units per package cell present, Costo Total header removed, Costo Total formula cell removed` y `exit 1`. Las comprobaciones de conservación y aislamiento ya pasan en RED.

- [ ] **Step 3: Capturar el baseline de `tsc`**

```bash
npx tsc --noEmit --incremental false 2>&1 | tee /tmp/opencode/package-quantity-baseline-tsc.log
```

Expected: termina con los errores preexistentes del repo; se usa solo como baseline normalizado.

- [ ] **Step 4: Reemplazar encabezado y celda**

En `app/companies/[id]/purchases/page.tsx`, reemplazar exactamente el encabezado:

```tsx
<th className="text-right p-2">Costo Total</th>
```

por:

```tsx
<th className="text-center p-2">Cant. x Paquete</th>
```

Y reemplazar exactamente la celda:

```tsx
<td className="p-2 text-right">
  {formatCurrency(
    (item.quantity || 0) *
      (item.units_per_package || 1) *
      (item.unit_price || 0)
  )}
</td>
```

por:

```tsx
<td className="p-2 text-center">{item.units_per_package || 1}</td>
```

No tocar ninguna otra línea del archivo.

- [ ] **Step 5: Ejecutar la aserción y confirmar que pasa**

Run: el comando del Step 1

Expected: `OK` y `exit 0`.

- [ ] **Step 6: Verificar typecheck contra baseline**

```bash
npx tsc --noEmit --incremental false 2>&1 | tee /tmp/opencode/package-quantity-final-tsc.log
node -e 'const fs=require("fs"); const norm=p=>fs.readFileSync(p,"utf8").split("\n").map(l=>l.replace(/\(\d+,\d+\)/g,"()")).sort().join("\n"); if(norm("/tmp/opencode/package-quantity-baseline-tsc.log")!==norm("/tmp/opencode/package-quantity-final-tsc.log")){console.error("tsc diff");process.exit(1)} console.log("tsc normalized baseline OK")'
```

Expected: `tsc normalized baseline OK`, sin errores nuevos.

- [ ] **Step 7: Commit**

Si el worktree se creó desde `HEAD`, copiar primero el spec y el plan desde `/home/dentaldiamond/Contab` al worktree; son archivos untracked en `main`.

```bash
git add app/companies/[id]/purchases/page.tsx docs/superpowers/specs/2026-11-27-purchase-table-package-quantity-design.md docs/superpowers/plans/2026-11-27-purchase-table-package-quantity.md
git commit -m "fix(purchases): replace cost total with package quantity"
```

**Final check:** `git status --short` en la rama debe estar limpio; `main` conserva sus cambios sin commit ajenos.
