# Purchase Table Unit Price and Summary Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Quitar `P.Unit` de la tabla de artículos y hacer que el resumen derive su subtotal del total ya mostrado, restando el IVA incluido.

**Architecture:** Dos cambios en `app/companies/[id]/purchases/page.tsx`: una edición de presentación (encabezado, celda y `colSpan`) y una edición de `calculateTotals()` que delega en `lib/purchase-summary-totals.ts`. El helper `lib/purchase-totals.ts` y el cálculo por artículo quedan intactos; el resumen, la celda `Total` visible y los totales guardados usan el mismo fallback `item.total_cost || item.total || 0`.

**Tech Stack:** Next.js 16.4.5, React, TypeScript, Tailwind; verificación con aserción `node` sobre el source, `lib/purchase-totals.test.ts` y `npx tsc --noEmit --incremental false`.

**Spec:** `docs/superpowers/specs/2026-11-27-purchase-table-unit-price-summary-design.md`

## Global Constraints

- No usar `git add -A`: hay cambios sin commit ajenos en `main`; hacer stage solo por path.
- Sin push ni merge sin permiso del usuario.
- `npm run lint` está roto preexistente (Next 16 removió `next lint`). No usarlo como gate.
- No hay framework de tests; verificar con aserción `node` sobre el source, test directo del helper y `tsc` contra baseline.
- No eliminar el input `Precio Unit. (Auto)` ni `unit_price` del estado, del helper, de la tabla del modal de edición ni del payload por artículo.
- No cambiar `lib/purchase-totals.ts` ni el cálculo de `item.subtotal`, `item.tax_amount` o `item.total` por artículo.
- No tocar el checkbox “Los precios ya incluyen ISV” ni su efecto en los cálculos por artículo.
- No cambiar APIs, base de datos, esquema ni aislamiento por empresa (`contextoDeEmpresa` / `company_id`).
- No renombrar otras columnas ni alterar el orden de las restantes.
- Crear rama/worktree aislado antes de ejecutar; conservar los cambios sin commit de `main`.

## Review Focus

- Total de tabla `1150` con tasa `15%`: el resumen debe mostrar `Subtotal 1000`, `ISV 150`, `TOTAL 1150` — cubierto por `lib/purchase-summary-totals.test.ts` y la aserción de la tasa por defecto.
- Tasa `18%` o `0%`: el divisor debe usar `taxRate` de la pantalla, no un `1.15` fijo — cubierto por `lib/purchase-summary-totals.test.ts`, `calculateTotals` dependency y `tax rate options kept`.
- Artículo del modal de edición sin `total_cost`, o con `total_cost: 0` y `total` real: debe usar `item.total` como respaldo — cubierto por `lib/purchase-summary-totals.test.ts` y la celda visible.
- Checkbox “Los precios ya incluyen ISV”: no debe alterar la fórmula del resumen — cubierto por la firma de `calculatePurchaseSummaryTotals(items, taxRate)`.
- Resumen y guardado: deben usar la misma `calculateTotals()` y conservar el payload por artículo — cubierto por `submit totals use calculateTotals`, `unit price payload kept` y `helper untouched`.

---

### Task 1: Quitar columna `P.Unit`

**Files:**
- Modify: `app/companies/[id]/purchases/page.tsx` (encabezado 1147, celda 1176, `colSpan` 1157)
- Test: aserción `node` temporal sobre el source (sin archivo nuevo)
- Add: `docs/superpowers/specs/2026-11-27-purchase-table-unit-price-summary-design.md`
- Add: `docs/superpowers/plans/2026-11-27-purchase-table-unit-price-summary.md`

**Interfaces:**
- Consumes: `items: PurchaseItem[]` con `unit_price: number`.
- Produces: tabla principal sin encabezado ni celda `P.Unit`, estado vacío con `colSpan={7}`, input `Precio Unit. (Auto)` y payload por artículo sin cambios.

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
  ['P.Unit header removed from main table', !main.includes('<th className="text-right p-2">P.Unit</th>')],
  ['P.Unit cell removed from main table', !main.includes('<td className="p-2 text-right">{formatCurrency(item.unit_price)}</td>')],
  ['empty state colSpan is 7', main.includes('<td colSpan={7} className="text-center p-4 text-gray-500">')],
  ['unit price input kept', s.includes('<Label>Precio Unit. (Auto)</Label>')],
  ['unit price payload kept', s.includes('unit_price: Math.round(item.unit_price)')],
  ['edit modal price column kept', edit.includes('<th className="text-right p-2">Precio</th>') && edit.includes('{formatCurrency(item.unit_price)}')],
  ['calculateTotals unchanged in task 1', s.includes('const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);') && s.includes('const total = subtotal + taxAmount;')],
  ['other main columns kept', ['Cant. Paquetes', 'Cant. x Paquete', 'Desc.', 'ISV', 'Total'].every(h => main.includes(`>${h}</th>`))],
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

Expected: `FAIL: P.Unit header removed from main table, P.Unit cell removed from main table, empty state colSpan is 7` y `exit 1`. Las comprobaciones de conservación y aislamiento ya pasan en RED.

- [ ] **Step 3: Capturar el baseline de `tsc`**

```bash
npx tsc --noEmit --incremental false 2>&1 | tee /tmp/opencode/unit-price-summary-baseline-tsc.log
```

Expected: termina con los errores preexistentes del repo; se usa solo como baseline normalizado.

- [ ] **Step 4: Eliminar encabezado, celda y ajustar `colSpan`**

En `app/companies/[id]/purchases/page.tsx`, dentro del primer `<TabsContent value="items">` (formulario de creación, antes del primer `<TabsContent value="payment">`), eliminar exactamente el encabezado:

```tsx
<th className="text-right p-2">P.Unit</th>
```

Eliminar exactamente la celda:

```tsx
<td className="p-2 text-right">{formatCurrency(item.unit_price)}</td>
```

Reemplazar exactamente el `colSpan` del estado vacío:

```tsx
<td colSpan={8} className="text-center p-4 text-gray-500">
```

por:

```tsx
<td colSpan={7} className="text-center p-4 text-gray-500">
```

No tocar ninguna otra línea del archivo.

- [ ] **Step 5: Ejecutar la aserción y confirmar que pasa**

Run: el comando del Step 1

Expected: `OK` y `exit 0`.

- [ ] **Step 6: Verificar helper y typecheck contra baseline**

```bash
npx ts-node --compiler-options '{"module":"commonjs"}' lib/purchase-totals.test.ts
npx tsc --noEmit --incremental false 2>&1 | tee /tmp/opencode/unit-price-summary-task1-final-tsc.log
node -e 'const fs=require("fs"); const norm=p=>fs.readFileSync(p,"utf8").split("\n").map(l=>l.replace(/\(\d+,\d+\)/g,"()")).sort().join("\n"); if(norm("/tmp/opencode/unit-price-summary-baseline-tsc.log")!==norm("/tmp/opencode/unit-price-summary-task1-final-tsc.log")){console.error("tsc diff");process.exit(1)} console.log("tsc normalized baseline OK")'
```

Expected: helper pasa sin output y `tsc normalized baseline OK`, sin errores nuevos.

- [ ] **Step 7: Commit**

Si el worktree se creó desde `HEAD`, copiar primero el spec y el plan desde `/home/dentaldiamond/Contab` al worktree; son archivos untracked en `main`.

```bash
git add app/companies/[id]/purchases/page.tsx docs/superpowers/specs/2026-11-27-purchase-table-unit-price-summary-design.md docs/superpowers/plans/2026-11-27-purchase-table-unit-price-summary.md
git commit -m "fix(purchases): remove unit price column from items table"
```

**Final check:** `git status --short` en la rama debe estar limpio; `main` conserva sus cambios sin commit ajenos.

---

### Task 2: Derivar el resumen desde la columna `Total`

**Files:**
- Modify: `app/companies/[id]/purchases/page.tsx` (`calculateTotals()` 129-135 y celda `Total`)
- Add: `lib/purchase-summary-totals.ts`
- Add: `lib/purchase-summary-totals.test.ts`
- Test: aserción `node` temporal sobre el source y test directo del helper de resumen

**Interfaces:**
- Consumes: `items: PurchaseItem[]` con `total_cost?: number`, `total: number`, `discount_amount: number`; `taxRate: number` del estado de la pantalla.
- Produces: `calculateTotals()` con `{ subtotal, taxAmount, discountAmount, total }`, usado por el resumen visible y por `handleSubmit` / `handleUpdatePurchase`.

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
const calcMatch = s.match(/const calculateTotals = useCallback\(\(\) => \{[\s\S]*?\n  \}, \[[^\]]+\]\);/);
const calc = calcMatch ? calcMatch[0] : '';
const checks = [
  ['gross total from displayed Total', calc.includes('sum + (item.total_cost ?? item.total ?? 0)')],
  ['divisor uses selected tax rate', calc.includes('const divisor = 1 + taxRate / 100;') && calc.includes('const subtotal = divisor > 0 ? grossTotal / divisor : grossTotal;')],
  ['tax amount is gross minus subtotal', calc.includes('const taxAmount = grossTotal - subtotal;')],
  ['total is gross total', calc.includes('total: grossTotal')],
  ['discount amount preserved', calc.includes('const discountAmount = items.reduce((sum, item) => sum + item.discount_amount, 0);')],
  ['taxRate dependency present', s.includes('}, [items, taxRate]);')],
  ['old subtotal formula removed', !calc.includes('sum + item.subtotal')],
  ['old total formula removed', !calc.includes('const total = subtotal + taxAmount;')],
  ['summary ignores priceIncludesTax', !calc.includes('priceIncludesTax')],
  ['default tax rate is 15', s.includes('useState(15)')],
  ['tax rate options kept', s.includes('SelectItem value="15"') && s.includes('SelectItem value="18"') && s.includes('SelectItem value="0"')],
  ['summary subtotal shown', main.includes('<span>Subtotal:</span>') && main.includes('{formatCurrency(subtotal)}')],
  ['summary ISV shown', main.includes('{formatCurrency(taxAmount)}')],
  ['summary TOTAL shown', main.includes('{formatCurrency(total)}')],
  ['submit totals use calculateTotals', (s.match(/const \{ subtotal, taxAmount, total \} = calculateTotals\(\);/g) || []).length >= 2],
  ['unit price payload kept', s.includes('unit_price: Math.round(item.unit_price)')],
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

Expected: `FAIL: gross total from displayed Total, divisor uses selected tax rate, tax amount is gross minus subtotal, total is gross total, taxRate dependency present, old subtotal formula removed, old total formula removed` y `exit 1`. Las comprobaciones de conservación y aislamiento ya pasan en RED.

- [ ] **Step 3: Reemplazar `calculateTotals()`**

En `app/companies/[id]/purchases/page.tsx`, reemplazar exactamente:

```tsx
  const calculateTotals = useCallback(() => {
    const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
    const taxAmount = items.reduce((sum, item) => sum + item.tax_amount, 0);
    const discountAmount = items.reduce((sum, item) => sum + item.discount_amount, 0);
    const total = subtotal + taxAmount;
    return { subtotal, taxAmount, discountAmount, total };
  }, [items]);
```

por:

```tsx
  const calculateTotals = useCallback(() => {
    return calculatePurchaseSummaryTotals(items, taxRate);
  }, [items, taxRate]);
```

Implementar `lib/purchase-summary-totals.ts` con `calculatePurchaseSummaryTotals(items, taxRate)`, usando `item.total_cost || item.total || 0` para el bruto, y actualizar la celda `Total` visible al mismo fallback. No tocar ninguna otra línea del archivo.

- [ ] **Step 4: Ejecutar la aserción y confirmar que pasa**

Run: el comando del Step 1

Expected: `OK` y `exit 0`.

- [ ] **Step 5: Verificar helper y typecheck contra baseline**

```bash
npx ts-node --compiler-options '{"module":"commonjs"}' lib/purchase-totals.test.ts
npx tsc --noEmit --incremental false 2>&1 | tee /tmp/opencode/unit-price-summary-task2-final-tsc.log
node -e 'const fs=require("fs"); const norm=p=>fs.readFileSync(p,"utf8").split("\n").map(l=>l.replace(/\(\d+,\d+\)/g,"()")).sort().join("\n"); if(norm("/tmp/opencode/unit-price-summary-baseline-tsc.log")!==norm("/tmp/opencode/unit-price-summary-task2-final-tsc.log")){console.error("tsc diff");process.exit(1)} console.log("tsc normalized baseline OK")'
```

Expected: helper pasa sin output y `tsc normalized baseline OK`, sin errores nuevos.

- [ ] **Step 6: Commit**

```bash
git add app/companies/[id]/purchases/page.tsx
git commit -m "fix(purchases): derive summary totals from displayed total"
```

**Final check:** `git status --short` en la rama debe estar limpio; `main` conserva sus cambios sin commit ajenos.

## Final amendment after review

La revisión final encontró que `total_cost` se inicializa en `0`, por lo que `item.total_cost ?? item.total ?? 0` nunca usaba el total real. La implementación final usa `item.total_cost || item.total || 0` en `lib/purchase-summary-totals.ts` y en la celda `Total` visible, y `calculateTotals()` solo delega en el helper.

Las aserciones literal del Step 1 quedan supersedidas por `lib/purchase-summary-totals.test.ts`, que verifica comportamiento con `1150@15%`, `1180@18%`, `1000@0%`, ausencia de `total_cost` y `total_cost: 0` con `total: 132`.
