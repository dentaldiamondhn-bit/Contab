# Purchase Table Subtotal Column Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminar la columna duplicada `Subtotal` de la tabla de artículos del formulario de compras.

**Architecture:** Cambio de tres fragmentos en el render de `app/companies/[id]/purchases/page.tsx`: encabezado, celda y `colSpan` del estado vacío. No se toca el helper de totales, el resumen inferior, el payload guardado, el modal de edición, APIs ni base de datos.

**Tech Stack:** Next.js 16.4.5, React, TypeScript, Tailwind; verificación con aserción `node` sobre el source, `lib/purchase-totals.test.ts` y `npx tsc --noEmit --incremental false`.

**Spec:** `docs/superpowers/specs/2026-11-27-purchase-table-subtotal-column-design.md`

## Global Constraints

- No usar `git add -A`: hay cambios sin commit ajenos en `main`; hacer stage solo por path.
- Sin push ni merge sin permiso del usuario.
- `npm run lint` está roto preexistente (Next 16 removió `next lint`). No usarlo como gate.
- No hay framework de tests; verificar con aserción `node` sobre el source, test directo del helper y `tsc` contra baseline.
- No eliminar `calculateTotals()`, `item.subtotal`, el valor desestructurado `subtotal` ni los campos `subtotal` del payload.
- No tocar el modal de edición: su tabla y su resumen quedan intactos.
- No cambiar APIs, base de datos, esquema ni aislamiento por empresa (`contextoDeEmpresa` / `company_id`).
- No renombrar otros encabezados, cambiar `Total` ni alterar el orden de las columnas restantes.
- Crear rama/worktree aislado antes de ejecutar; conservar los cambios sin commit de `main`.

## Review Focus

- Estado vacío de la tabla: con una columna menos, la celda debe usar `colSpan={8}` — cubierto por la aserción `empty state colSpan is 8`.
- Resumen inferior: `Subtotal:` debe seguir visible aunque desaparezca la columna — cubierto por la aserción `Subtotal summary kept`.
- Cálculo y guardado: `calculateTotals()`, `item.subtotal` y el payload no deben cambiar — cubierto por `calculateTotals kept`, `payload subtotal kept` y `helper untouched`.
- Modal de edición: su columna `Subtotal` y su resumen no deben cambiar — cubierto por `edit modal table untouched` y `edit modal summary kept`.
- Otras columnas y aislamiento: `Total`, `ISV`, `Desc.`, `P.Unit`, cantidades y filtro por empresa no deben cambiar — cubierto por `Total column kept`, `other main columns kept`, `isolation route` e `isolation company en items`.

---

### Task 1: Eliminar columna `Subtotal` de la tabla principal

**Files:**
- Modify: `app/companies/[id]/purchases/page.tsx` (encabezado 1149, celda 1179, `colSpan` 1158)
- Test: aserción `node` temporal sobre el source (sin archivo nuevo)
- Add: `docs/superpowers/specs/2026-11-27-purchase-table-subtotal-column-design.md`
- Add: `docs/superpowers/plans/2026-11-27-purchase-table-subtotal-column.md`

**Interfaces:**
- Consumes: `items: PurchaseItem[]` con `subtotal: number`, `tax_amount: number` y `total_cost?: number`.
- Produces: tabla principal sin encabezado ni celda `Subtotal`, estado vacío con `colSpan={8}`, resumen inferior y modal de edición sin cambios.

- [ ] **Step 1: Escribir la aserción que falla**

Guarda este comando como verificación temporal (no crear archivo de test):

```bash
node <<'NODE'
const fs = require('fs');
const s = fs.readFileSync('app/companies/[id]/purchases/page.tsx', 'utf8');
const route = fs.readFileSync('app/api/purchases/route.ts', 'utf8');
const db = fs.readFileSync('lib/purchase-db.ts', 'utf8');
const totals = fs.readFileSync('lib/purchase-totals.ts', 'utf8');
const mainStart = s.indexOf('<TabsContent value="items"');
const mainEnd = s.indexOf('<TabsContent value="payment"', mainStart);
const main = s.slice(mainStart, mainEnd);
const editStart = s.lastIndexOf('<TabsContent value="items"');
const editEnd = s.indexOf('<TabsContent value="payment"', editStart);
const edit = s.slice(editStart, editEnd);
const checks = [
  ['Subtotal header removed from main table', !main.includes('<th className="text-right p-2">Subtotal</th>')],
  ['Subtotal cell removed from main table', !main.includes('<td className="p-2 text-right">{formatCurrency(item.subtotal)}</td>')],
  ['empty state colSpan is 8', main.includes('<td colSpan={8} className="text-center p-4 text-gray-500">')],
  ['Subtotal summary kept', main.includes('<span>Subtotal:</span>') && main.includes('{formatCurrency(subtotal)}')],
  ['ISV summary kept', main.includes('<span>ISV ({taxRate}%):</span>') && main.includes('{formatCurrency(taxAmount)}')],
  ['grand total kept', main.includes('<span>TOTAL:</span>') && main.includes('formatCurrency(total)')],
  ['Total column kept', main.includes('<th className="text-right p-2">Total</th>') && main.includes('{formatCurrency(item.total_cost || 0)}')],
  ['other main columns kept', ['Cant. Paquetes', 'Cant. x Paquete', 'P.Unit', 'Desc.', 'ISV'].every(h => main.includes(`>${h}</th>`))],
  ['calculateTotals kept', s.includes('const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);') && s.includes('return { subtotal, taxAmount, discountAmount, total };')],
  ['payload subtotal kept', s.includes('subtotal: Math.round(item.subtotal)') && s.includes('subtotal: Math.round(subtotal)')],
  ['edit modal table untouched', edit.includes('<th className="text-right p-2">Subtotal</th>') && edit.includes('{formatCurrency(item.total)}')],
  ['edit modal summary kept', s.includes('<span>Subtotal:</span>') && s.includes('{formatCurrency(calculateTotals().subtotal)}')],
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

Expected: `FAIL: Subtotal header removed from main table, Subtotal cell removed from main table, empty state colSpan is 8` y `exit 1`. Las comprobaciones de conservación y aislamiento ya pasan en RED.

- [ ] **Step 3: Capturar el baseline de `tsc`**

```bash
npx tsc --noEmit --incremental false 2>&1 | tee /tmp/opencode/subtotal-column-baseline-tsc.log
```

Expected: termina con los errores preexistentes del repo; se usa solo como baseline normalizado.

- [ ] **Step 4: Eliminar encabezado, celda y ajustar `colSpan`**

En `app/companies/[id]/purchases/page.tsx`, dentro del primer `<TabsContent value="items">` (formulario de creación, antes del primer `<TabsContent value="payment">`), eliminar exactamente el encabezado:

```tsx
<th className="text-right p-2">Subtotal</th>
```

Eliminar exactamente la celda:

```tsx
<td className="p-2 text-right">{formatCurrency(item.subtotal)}</td>
```

Reemplazar exactamente el `colSpan` del estado vacío:

```tsx
<td colSpan={9} className="text-center p-4 text-gray-500">
```

por:

```tsx
<td colSpan={8} className="text-center p-4 text-gray-500">
```

No tocar ninguna otra línea del archivo.

- [ ] **Step 5: Ejecutar la aserción y confirmar que pasa**

Run: el comando del Step 1

Expected: `OK` y `exit 0`.

- [ ] **Step 6: Verificar helper y typecheck contra baseline**

```bash
npx ts-node --compiler-options '{"module":"commonjs"}' lib/purchase-totals.test.ts
npx tsc --noEmit --incremental false 2>&1 | tee /tmp/opencode/subtotal-column-final-tsc.log
node -e 'const fs=require("fs"); const norm=p=>fs.readFileSync(p,"utf8").split("\n").map(l=>l.replace(/\(\d+,\d+\)/g,"()")).sort().join("\n"); if(norm("/tmp/opencode/subtotal-column-baseline-tsc.log")!==norm("/tmp/opencode/subtotal-column-final-tsc.log")){console.error("tsc diff");process.exit(1)} console.log("tsc normalized baseline OK")'
```

Expected: helper pasa sin output y `tsc normalized baseline OK`, sin errores nuevos.

- [ ] **Step 7: Commit**

Si el worktree se creó desde `HEAD`, copiar primero el spec y el plan desde `/home/dentaldiamond/Contab` al worktree; son archivos untracked en `main`.

```bash
git add app/companies/[id]/purchases/page.tsx docs/superpowers/specs/2026-11-27-purchase-table-subtotal-column-design.md docs/superpowers/plans/2026-11-27-purchase-table-subtotal-column.md
git commit -m "fix(purchases): remove subtotal column from items table"
```

**Final check:** `git status --short` en la rama debe estar limpio; `main` conserva sus cambios sin commit ajenos.
