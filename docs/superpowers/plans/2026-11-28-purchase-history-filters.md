# Purchase History Filters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir filtrar el Historial de Compras por proveedor, rango de fecha, tipo y estado de pago, con los filtros aplicados en servidor.

**Architecture:** Se agrega un helper puro que valida y serializa filtros y aplica el predicado sobre filas transformadas. `GET /api/purchases` parsea la query y `fetchPurchases` aplica proveedor/fecha en Supabase y el resto en memoria. La página envía los filtros como query params y recarga con debounce.

**Tech Stack:** Next 16 App Router, TypeScript, Supabase, Radix `Select`, `node:assert` con `ts-node`.

**Spec:** `docs/superpowers/specs/2026-11-28-purchase-history-filters-design.md`

## Global Constraints

- Worktree: `/home/dentaldiamond/Contab/.worktrees/feat-purchase-history-filters`.
- Rama: `feat/purchase-history-filters`, base `main` en `4ab04f5`.
- No push y no merge a `main` sin autorización explícita.
- La empresa se resuelve en servidor; la UI no envía `companyId` en la query.
- No cambios de esquema, DDL ni reglas de escritura de compras.
- Fechas: `YYYY-MM-DD`; rango inclusivo sobre `invoice_date`.
- Estado de pago: `balance_due <= 0` → `PAID`; `0 < balance_due < total` → `PARTIAL`; `balance_due >= total` → `PENDING`.
- `is_credit` se deriva de la fila transformada; no es columna física.
- `npm run lint` está roto de forma preexistente; no usarlo como gate.
- Antes de tocar `route.ts` o `page.tsx`, leer `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/route.md` y `page.md`.
- Baseline de `tsc` ya capturado en `/tmp/opencode/contab-filters-tsc-baseline.txt` con `409` líneas.
- Seguir TDD: test que falla, implementación mínima, test que pasa, commit por task.

## Review Focus

- `endDate` inclusivo: una compra fechada el mismo día debe incluirse; se fija en `filtrarCompras` con la fixture `c2` en Task 1.
- Estado derivado de saldo: `balance_due` manda sobre `status`; se fija con los casos `PAID`/`PARTIAL`/`PENDING` en Task 1.
- Parámetros inválidos: no deben filtrar silenciosamente distinto; se fija con `400` en Task 2.
- Aislamiento por empresa: el filtro por proveedor no debe eliminar el `eq('company_id', ...)`; se fija en Task 3.
- Filtros combinados y búsqueda no duplicada: `supplierId` + `search` deben resolverse en servidor; se fija en Task 1 y se verifica la eliminación del `.filter` local en Task 4.

---

### Task 1: Helper puro de filtros

**Files:**
- Create: `lib/purchase-filters.ts`
- Test: `lib/purchase-filters.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces:
  - `type EstadoDePagoCompra = 'PAID' | 'PARTIAL' | 'PENDING'`
  - `interface FiltrosDeCompras { supplierId?: string; search?: string; startDate?: string; endDate?: string; is_credit?: boolean; paymentStatus?: EstadoDePagoCompra }`
  - `type ResultadoFiltrosDeCompras = { ok: true; filtros: FiltrosDeCompras } | { ok: false; error: string }`
  - `parsearFiltrosDeCompras(params: URLSearchParams): ResultadoFiltrosDeCompras`
  - `parametrosDeFiltrosDeCompras(filtros: FiltrosDeCompras): URLSearchParams`
  - `filtrarCompras<T extends RegistroCompraFiltrable>(compras: T[], filtros: FiltrosDeCompras): T[]`
  - `interface RegistroCompraFiltrable` con `invoice_date: string`, `invoice_number?: string`, `supplier_name?: string`, `supplier_id?: string`, `is_credit?: boolean`, `total?: number`, `balance_due?: number`, `status?: string`.

- [ ] **Step 1: Write the failing test**

```ts
import assert from 'node:assert/strict';
import {
  filtrarCompras,
  parametrosDeFiltrosDeCompras,
  parsearFiltrosDeCompras,
} from './purchase-filters';

const compras = [
  { id: 'c1', invoice_date: '2026-11-30', invoice_number: 'FAC-1', supplier_name: 'Proveedor Uno', supplier_id: 's1', total: 100, balance_due: 0, is_credit: false },
  { id: 'c2', invoice_date: '2026-11-01T10:00:00.000Z', invoice_number: 'FAC-2', supplier_name: 'Proveedor Dos', supplier_id: 's2', total: 100, balance_due: 40, is_credit: true },
  { id: 'c3', invoice_date: '2026-12-01', invoice_number: 'FAC-3', supplier_name: 'Proveedor Uno', supplier_id: 's1', total: 100, balance_due: 100, is_credit: true },
];

assert.deepEqual(
  parsearFiltrosDeCompras(new URLSearchParams('startDate=2026-11-01&endDate=2026-11-30&is_credit=false&paymentStatus=PAID&supplierId=s1&search=abc')),
  { ok: true, filtros: { startDate: '2026-11-01', endDate: '2026-11-30', is_credit: false, paymentStatus: 'PAID', supplierId: 's1', search: 'abc' } }
);
assert.equal(parsearFiltrosDeCompras(new URLSearchParams('paymentStatus=PAGADA')).ok, false, 'estado inválido se rechaza');
assert.equal(parsearFiltrosDeCompras(new URLSearchParams('is_credit=1')).ok, false, 'is_credit inválido se rechaza');
assert.equal(parsearFiltrosDeCompras(new URLSearchParams('startDate=2026-02-30')).ok, false, 'fecha inexistente se rechaza');
assert.equal(parsearFiltrosDeCompras(new URLSearchParams('startDate=2026-11-30&endDate=2026-11-01')).ok, false, 'rango invertido se rechaza');

const params = parametrosDeFiltrosDeCompras({ supplierId: 's1', endDate: '2026-11-30', paymentStatus: 'PAID', search: '' });
assert.equal(params.get('supplierId'), 's1');
assert.equal(params.get('endDate'), '2026-11-30');
assert.equal(params.get('paymentStatus'), 'PAID');
assert.equal(params.has('search'), false, 'búsqueda vacía se omite');
assert.equal(params.has('companyId'), false, 'la empresa nunca viaja en la query');

assert.deepEqual(filtrarCompras(compras, { endDate: '2026-11-30' }).map((c) => c.id), ['c1', 'c2'], 'endDate es inclusivo');
assert.deepEqual(filtrarCompras(compras, { paymentStatus: 'PARTIAL' }).map((c) => c.id), ['c2'], 'estado se deriva del saldo');
assert.deepEqual(filtrarCompras(compras, { is_credit: false }).map((c) => c.id), ['c1'], 'tipo usa is_credit transformado');
assert.deepEqual(filtrarCompras(compras, { supplierId: 's1', search: 'fac-1' }).map((c) => c.id), ['c1'], 'filtros se combinan');
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/purchase-filters.test.ts`
Expected: FAIL porque `lib/purchase-filters.ts` no existe.

- [ ] **Step 3: Implement `lib/purchase-filters.ts`**

Definir los tipos y funciones de Interfaces. Reglas exactas:
- `parsearFiltrosDeCompras`: ignora valores vacíos; recorta `search`; valida fecha con `/^\d{4}-\d{2}-\d{2}$/` más roundtrip `Date`; rechaza `endDate < startDate`; acepta solo `true`/`false` para `is_credit` y solo `PAID`/`PARTIAL`/`PENDING` para `paymentStatus`.
- Mensajes de error exactos: `startDate debe tener formato YYYY-MM-DD`, `endDate debe tener formato YYYY-MM-DD`, `endDate no puede ser menor que startDate`, `is_credit debe ser true o false`, `paymentStatus debe ser PAID, PARTIAL o PENDING`.
- `parametrosDeFiltrosDeCompras`: agrega solo valores definidos/no vacíos; usa las claves `supplierId`, `search`, `startDate`, `endDate`, `is_credit`, `paymentStatus`.
- `filtrarCompras`: compara `String(invoice_date).slice(0, 10)` contra `startDate`/`endDate`; búsqueda insensible a mayúsculas sobre `invoice_number` y `supplier_name`; estado derivado por saldo según Global Constraints; conserva el orden original.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/purchase-filters.test.ts`
Expected: PASS con `purchase filters OK` impreso por el test.

- [ ] **Step 5: Commit**

```bash
git add lib/purchase-filters.ts lib/purchase-filters.test.ts
git commit -m "feat(purchases): add purchase filter helpers"
```

### Task 2: API GET parsea y valida filtros

**Files:**
- Modify: `app/api/purchases/route.ts:17-31`
- Test: `lib/purchase-filters-route.test.ts`

**Interfaces:**
- Consumes: `parsearFiltrosDeCompras` de Task 1; `fetchPurchases(supabase, empresa, PurchaseFilters)` existente.
- Produces: `GET` devuelve `400` para filtros inválidos y pasa `filtros` válidos a `fetchPurchases`.

- [ ] **Step 1: Write the failing test**

Crear el test con el mismo patrón de stubbing de módulos de `lib/purchase-payments-route.test.ts`: interceptar `Module._load` para `@/lib/purchase-db`, `@/lib/tenant-resolver` y `@/lib/supabase/server-lazy`, y hacer `require('../app/api/purchases/route')` después de los stubs. Capturar el tercer argumento de `fetchPurchases` en `filtrosCapturados`.

```ts
const valida = await GET(new Request('http://localhost/api/purchases?supplierId=s1&startDate=2026-11-01&endDate=2026-11-30&is_credit=false&paymentStatus=PAID&search=abc'));
assert.equal(valida.status, 200);
assert.deepEqual(filtrosCapturados, {
  supplierId: 's1', startDate: '2026-11-01', endDate: '2026-11-30',
  is_credit: false, paymentStatus: 'PAID', search: 'abc',
});

const invalida = await GET(new Request('http://localhost/api/purchases?paymentStatus=PAGADA'));
assert.equal(invalida.status, 400);
assert.deepEqual(await invalida.json(), { error: 'paymentStatus debe ser PAID, PARTIAL o PENDING' });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/purchase-filters-route.test.ts`
Expected: FAIL porque la ruta aún no valida ni reenvía los filtros.

- [ ] **Step 3: Implement the route**

En `GET`, después de `exigirEmpresa(await contextoDeEmpresa(request))`, llamar a `parsearFiltrosDeCompras(searchParams)`. Si `ok === false`, devolver `NextResponse.json({ error: resultado.error }, { status: 400 })`. Si `ok === true`, pasar `resultado.filtros` como tercer argumento de `fetchPurchases`. No leer `companyId` de la query.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/purchase-filters-route.test.ts`
Expected: PASS con `purchase filters route OK` impreso por el test.

- [ ] **Step 5: Commit**

```bash
git add app/api/purchases/route.ts lib/purchase-filters-route.test.ts
git commit -m "feat(purchases): parse history filters in API"
```

### Task 3: `fetchPurchases` aplica filtros en Supabase y en memoria

**Files:**
- Modify: `lib/purchase-db.ts:31-36`, `lib/purchase-db.ts:350-393`
- Test: `lib/purchase-db-filters.test.ts`

**Interfaces:**
- Consumes: `FiltrosDeCompras` y `filtrarCompras` de Task 1.
- Produces: `fetchPurchases` devuelve solo compras que pasan todos los filtros, manteniendo `eq('company_id', empresa.companyId)`.

- [ ] **Step 1: Write the failing test**

Crear un fake Supabase con un builder que registre `select`, `eq`, `gte`, `lte` y `order`, devuelva las filas `Purchase` de la fixture y `[]` para `supplier_payments`. Usar las mismas tres compras de Task 1 como filas crudas (`notes: '{}'`, `status: 'PENDING'`, `items: []`).

```ts
const { data, error } = await fetchPurchases(supabase as never, empresa, {
  supplierId: 's1', startDate: '2026-11-01', endDate: '2026-11-30', paymentStatus: 'PAID',
});
assert.equal(error, null);
assert.deepEqual((data || []).map((p: any) => p.id), ['c1']);
assert.ok(filtros.some((f: any) => f.column === 'company_id' && f.value === 'company_1'), 'aislamiento por empresa intacto');
assert.ok(filtros.some((f: any) => f.method === 'gte' && f.column === 'invoice_date' && f.value === '2026-11-01'));
assert.ok(filtros.some((f: any) => f.method === 'lte' && f.column === 'invoice_date' && f.value === '2026-11-30T23:59:59.999Z'));
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/purchase-db-filters.test.ts`
Expected: FAIL porque `fetchPurchases` ignora los filtros nuevos.

- [ ] **Step 3: Implement `fetchPurchases`**

- Extender `PurchaseFilters` con `startDate?`, `endDate?`, `is_credit?` y `paymentStatus?` reutilizando `FiltrosDeCompras`.
- Si hay `filters.startDate`, agregar `.gte('invoice_date', filters.startDate)`.
- Si hay `filters.endDate`, agregar `.lte('invoice_date', `${filters.endDate}T23:59:59.999Z`)`.
- Reemplazar el `.filter` inline de `search` por `filtrarCompras(attachPaymentAudit(rows, payments), filters)` en el `return` final.
- No eliminar `.eq('company_id', empresa.companyId)`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/purchase-db-filters.test.ts`
Expected: PASS con `purchase-db filters OK` impreso por el test.

- [ ] **Step 5: Commit**

```bash
git add lib/purchase-db.ts lib/purchase-db-filters.test.ts
git commit -m "feat(purchases): filter history in fetchPurchases"
```

### Task 4: Barra de filtros en el Historial de Compras

**Files:**
- Modify: `app/companies/[id]/purchases/page.tsx:3`, `app/companies/[id]/purchases/page.tsx:75-84`, `app/companies/[id]/purchases/page.tsx:139-143`, `app/companies/[id]/purchases/page.tsx:221-235`, `app/companies/[id]/purchases/page.tsx:665-708`

**Interfaces:**
- Consumes: `parametrosDeFiltrosDeCompras` y `FiltrosDeCompras` de Task 1; `GET /api/purchases` de Task 2.
- Produces: UI que recarga el listado con los filtros activos, sin filtro local duplicado.

- [ ] **Step 1: Add filter state and server-driven loader**

Importar `parametrosDeFiltrosDeCompras` y `FiltrosDeCompras`. Agregar `const [filtros, setFiltros] = useState<FiltrosDeCompras>({})`. Mover `loadPurchases` por encima del `useEffect` de carga y convertirlo en `useCallback` que construya la URL con:

```ts
const params = parametrosDeFiltrosDeCompras({ ...filtros, search: searchTerm.trim() || undefined });
const url = params.size ? `/api/purchases?${params.toString()}` : '/api/purchases';
```

Quitar `loadPurchases()` del `useEffect` de `[companyId]` y agregar un efecto con `setTimeout(() => void loadPurchases(), 300)` y `clearTimeout`, dependiente de `loadPurchases`.

- [ ] **Step 2: Replace the search block with the filter bar**

Sustituir el bloque actual de búsqueda por una barra que use `Input` y `Select` ya importados:
- Buscar: `searchTerm`.
- Proveedor: `value={filtros.supplierId || 'all'}`, opciones `all` + `suppliers`.
- Desde/Hasta: `type="date"`, valores `filtros.startDate`/`filtros.endDate`.
- Tipo: valores `all | cash | credit`, mapeados a `is_credit: undefined | false | true`.
- Estado: valores `all | PENDING | PARTIAL | PAID`, mapeados a `paymentStatus`.
- Botón `Limpiar`: `setFiltros({})` y `setSearchTerm('')`.

Usar `setFiltros((actuales) => ({ ...actuales, ...cambio }))` para cada control.

- [ ] **Step 3: Remove local filtering**

Reemplazar `purchases.filter(...).map(...)` por `purchases.map(...)`; la búsqueda y los filtros ya vienen resueltos del servidor. No cambiar las tarjetas resumen: siguen usando `purchases`, por lo que reflejarán el conjunto filtrado. Verificar que las acciones de crear/editar/eliminar/pagar sigan llamando a `loadPurchases()` para conservar los filtros activos.

- [ ] **Step 4: Verify**

```bash
count=0; for f in lib/*.test.ts; do npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' "$f" >/tmp/opencode/contab-filters-final-test.txt || exit 1; count=$((count+1)); done; printf 'TOTAL_TEST_SCRIPTS=%s\n' "$count"
npx tsc --noEmit --incremental false > /tmp/opencode/contab-filters-tsc-final.txt 2>&1; diff -u /tmp/opencode/contab-filters-tsc-baseline.txt /tmp/opencode/contab-filters-tsc-final.txt || true
git diff --check
```

Expected: `TOTAL_TEST_SCRIPTS=17`; `tsc` con `409` líneas y diff vacío o solo cambios de número de línea en `app/companies/[id]/purchases/page.tsx`; `git diff --check` limpio.

- [ ] **Step 5: Commit**

```bash
git add app/companies/[id]/purchases/page.tsx
git commit -m "feat(purchases): add history filter controls"
```
