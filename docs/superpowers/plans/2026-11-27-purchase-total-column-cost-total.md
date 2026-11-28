# Purchase Total Column Cost Total Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mostrar `Costo Total` en la columna `Total` de la tabla de artículos de compras.

**Architecture:** Cambio de una sola celda en el render de la tabla de `app/companies/[id]/purchases/page.tsx`. No se toca el helper de totales, el payload guardado, el resumen de la factura, APIs ni base de datos.

**Tech Stack:** Next.js 16.4.5, React, TypeScript, Tailwind; verificación con aserción `node` sobre el source y `npx tsc --noEmit --incremental false`.

**Spec:** `docs/superpowers/specs/2026-11-27-purchase-total-column-cost-total-design.md`

## Global Constraints

- No usar `git add -A`: hay cambios sin commit ajenos en `main`; hacer stage solo por path.
- Sin push ni merge sin permiso del usuario.
- `npm run lint` está roto preexistente (Next 16 removió `next lint`). No usarlo como gate.
- No hay framework de tests; verificar con aserción `node` sobre el source y con `tsc` contra baseline.
- `PurchaseItem.total_cost` es opcional; usar `|| 0` igual que la columna `Costo Total` existente.
- No cambiar `item.total`, `calculateTotals()` ni el `Total:` general de la factura.
- No cambiar `lib/purchase-totals.ts`, APIs, base de datos ni esquema.
- Aislamiento por empresa intacto: `contextoDeEmpresa` en la ruta y `company_id` al insertar `PurchaseItem`.
- Crear rama/worktree aislado antes de ejecutar; conservar los cambios sin commit de `main`.

## Review Focus

- Artículo con `total_cost = 0`: la celda `Total` debe mostrar `L0.00`, no `NaN` o vacío — cubierto por la aserción de `item.total_cost || 0`.
- Artículo con `total_cost` distinto de `item.total`: la celda debe mostrar `total_cost`, no `subtotal + ISV` — cubierto por la aserción de que la celda usa `item.total_cost` y ya no usa `item.total`.
- Otras columnas de la fila: `Costo Total`, `P.Unit`, `Desc.`, `Subtotal` e `ISV` deben permanecer — cubierto por aserciones de conservación.
- Total general y payload: `calculateTotals().total` y `item.total` no deben cambiar — cubierto por aserciones de conservación.
- Aislamiento por empresa: la ruta y la escritura de `company_id` en `PurchaseItem` no deben cambiar — cubierto por aserciones sobre `route.ts` y `purchase-db.ts`.

---

### Task 1: Mostrar `total_cost` en la columna `Total`

**Files:**
- Modify: `app/companies/[id]/purchases/page.tsx` (celda `Total` de la tabla de artículos)
- Test: aserción `node` temporal sobre el source (sin archivo nuevo)

**Interfaces:**
- Consumes: `items: PurchaseItem[]` con `total_cost?: number` y `total: number` calculado por `lib/purchase-totals.ts`.
- Produces: tabla de artículos donde la celda `Total` muestra `formatCurrency(item.total_cost || 0)`; los demás campos y totales quedan intactos.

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
  ['Total column uses total_cost', /<td className="p-2 text-right font-medium">\{formatCurrency\(item\.total_cost \|\| 0\)\}<\/td>/.test(s)],
  ['old Total cell removed', !/<td className="p-2 text-right font-medium">\{formatCurrency\(item\.total\)\}<\/td>/.test(s)],
  ['Costo Total unchanged', /\(item\.quantity \|\| 0\)\s*\*\s*\(item\.units_per_package \|\| 1\)\s*\*\s*\(item\.unit_price \|\| 0\)/.test(s)],
  ['P.Unit unchanged', s.includes('{formatCurrency(item.unit_price)}')],
  ['Desc. unchanged', s.includes('{item.discount_percentage}%')],
  ['Subtotal unchanged', s.includes('{formatCurrency(item.subtotal)}')],
  ['ISV unchanged', s.includes('{formatCurrency(item.tax_amount)}')],
  ['grand total unchanged', s.includes('formatCurrency(calculateTotals().total)')],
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

Expected: `FAIL: Total column uses total_cost, old Total cell removed` y `exit 1`. Las comprobaciones de conservación y aislamiento ya pasan en RED.

- [ ] **Step 3: Capturar el baseline de `tsc`**

```bash
npx tsc --noEmit --incremental false 2>&1 | tee /tmp/opencode/total-cost-baseline-tsc.log
```

Expected: termina con los errores preexistentes del repo; se usa solo como baseline normalizado.

- [ ] **Step 4: Cambiar la celda `Total`**

En `app/companies/[id]/purchases/page.tsx`, reemplazar exactamente:

```tsx
<td className="p-2 text-right font-medium">{formatCurrency(item.total)}</td>
```

por:

```tsx
<td className="p-2 text-right font-medium">{formatCurrency(item.total_cost || 0)}</td>
```

No tocar ninguna otra línea del archivo.

- [ ] **Step 5: Ejecutar la aserción y confirmar que pasa**

Run: el comando del Step 1

Expected: `OK` y `exit 0`.

- [ ] **Step 6: Verificar typecheck contra baseline**

```bash
npx tsc --noEmit --incremental false 2>&1 | tee /tmp/opencode/total-cost-final-tsc.log
node -e 'const fs=require("fs"); const norm=p=>fs.readFileSync(p,"utf8").split("\n").map(l=>l.replace(/\(\d+,\d+\)/g,"()")).sort().join("\n"); if(norm("/tmp/opencode/total-cost-baseline-tsc.log")!==norm("/tmp/opencode/total-cost-final-tsc.log")){console.error("tsc diff");process.exit(1)} console.log("tsc normalized baseline OK")'
```

Expected: `tsc normalized baseline OK`, sin errores nuevos.

- [ ] **Step 7: Commit**

```bash
git add app/companies/[id]/purchases/page.tsx docs/superpowers/specs/2026-11-27-purchase-total-column-cost-total-design.md docs/superpowers/plans/2026-11-27-purchase-total-column-cost-total.md
git commit -m "fix(purchases): show cost total in item total column"
```

**Final check:** `git status --short` en la rama debe estar limpio; `main` conserva sus cambios sin commit ajenos.
