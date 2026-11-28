# Compras: pago marcado como pagado y auditoría en la vista previa Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hacer que los pagos registrados desde Compras usen `supplier_payments`, marquen la compra como `PAID`/`PARTIAL` según corresponda y muestren fecha, pagador externo y usuario registrador en la vista previa de la factura.

**Architecture:** Se elimina el uso de la tabla inexistente `SupplierPayment` en el flujo de Compras y se unifica con `public.supplier_payments`, ya usada por Cuentas por Pagar. El estado de `Purchase` se recalcula desde esa tabla, y la auditoría del pago más reciente se propaga al helper de vista previa y al modal de Compras.

**Tech Stack:** Next.js App Router, TypeScript, Supabase JS, scripts de prueba con `ts-node`.

**Spec:** `docs/superpowers/specs/2026-11-28-purchase-payment-preview-design.md`

## Global Constraints

- La tabla `SupplierPayment` NO existe en el schema real; usar solo `public.supplier_payments`.
- `paid_by` y `recorded_by` aún no existen en la BD real; `supabase/add-supplier-payment-audit-columns.sql` es la migración requerida, pero el código debe conservar el fallback actual para no romper pagos mientras no se aplique.
- El middleware propaga `x-user-id` y `x-user-email`; resolver `recorded_by` desde `users.auth_id = x-user-id`, luego email, luego `system`.
- `Purchase.total_amount` está en unidades (lempiras); `supplier_payments.amount` está en centavos.
- El modal de pagos envía montos en unidades; la API debe convertir a centavos al insertar/actualizar y a unidades al leer.
- Toda consulta debe estar filtrada por `company_id` del contexto de empresa; un `purchase_id` de otra empresa debe dar 404.
- Typecheck: comparar contra el baseline de 365 errores; no introducir errores nuevos.
- No hacer commit ni push sin autorización explícita.

## Review Focus

- Pago total hecho desde Cuentas por Pagar debe marcar la compra como `PAID` en Compras — cubierto por Task 2, test de `recomputePurchase()` con 10000 centavos contra total 100.
- Pago parcial no debe marcar `PAID` prematuramente — cubierto por Task 2, test con 5000 centavos contra total 100, esperando `PARTIAL`, `amount_paid=50`, `balance_due=50`.
- Confusión de unidades entre formulario, API y BD — cubierto por Task 3, test POST con monto `100` esperando insert `amount=10000`, y test GET con `10000` esperando respuesta `100`.
- Falta de columnas de auditoría en la BD — cubierto por Task 1, test de auditoría vacía, y Task 3, test de fallback de insert sin `paid_by`/`recorded_by`.
- Múltiples pagos parciales: la vista previa debe usar el pago más reciente — cubierto por Task 1, test de orden por `created_at`/`payment_date`, y Task 4, test de adjuntar auditoría a la compra.

---

### Task 1: Extender auditoría de pagos con fecha

**Files:**
- Modify: `lib/supplier-payment-audit.ts:6-9,57-70`
- Test: `lib/supplier-payment-audit.test.ts`

**Interfaces:**
- Consumes: pagos con `payment_date`, `created_at`, `paid_by`, `recorded_by`.
- Produces: `latestPaymentAudit(payments: any[]): { paidBy: string; recordedBy: string; paymentDate: string }`.

- [ ] **Step 1: Write the failing test**

En `lib/supplier-payment-audit.test.ts`, agregar un caso con dos pagos:
- pago viejo: `created_at: '2026-11-27T10:00:00.000Z'`, `payment_date: '2026-11-27'`, `paid_by: 'Efectivo'`, `recorded_by: 'Otro Usuario'`.
- pago reciente: `created_at: '2026-11-28T10:00:00.000Z'`, `payment_date: '2026-11-28'`, `paid_by: 'Banco Popular'`, `recorded_by: 'Sully Chieza'`.
- Asserts exactos: `paidBy === 'Banco Popular'`, `recordedBy === 'Sully Chieza'`, `paymentDate === '2026-11-28'`.
- Agregar caso sin pagos: `paymentDate === ''`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/supplier-payment-audit.test.ts`
Expected: FAIL porque `paymentDate` no existe en el resultado.

- [ ] **Step 3: Implement `paymentDate` en `latestPaymentAudit()`**

Ampliar `PaymentAudit` con `paymentDate: string`. Devolver `String(pago?.payment_date || pago?.created_at || '')` para el pago más reciente. No cambiar el criterio de ordenamiento existente.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/supplier-payment-audit.test.ts`
Expected: PASS con `supplier payment audit OK`.

### Task 2: Recalcular estado de Purchase desde `supplier_payments`

**Files:**
- Modify: `lib/purchase-db.ts:246-254,628-686`
- Modify: `lib/purchase-schema-map.test.ts:186-189`
- Test: `lib/purchase-recompute-payments.test.ts`

**Interfaces:**
- Consumes: `recomputePurchase(supabase, empresa, purchaseId, overrides?)`, `purchaseRecomputeDe(paidUnits, totalUnits, isCredit, ahora?)`.
- Produces: `purchaseRecomputeDe(...)` devuelve `{ status, amount_paid, balance_due, updated_at }`; `recomputePurchase()` actualiza esas tres columnas en `Purchase` usando pagos de `supplier_payments`.

- [ ] **Step 1: Write the failing tests**

Crear `lib/purchase-recompute-payments.test.ts` con un cliente Supabase falso que registre los nombres de tabla consultados y el payload de `Purchase.update`.
Caso total:
- `supplier_payments` devuelve `[{ amount: 10000 }]`.
- `Purchase` devuelve `{ total_amount: 100, notes: '{}', status: 'PENDING' }`.
- Asserts: se consultó `supplier_payments`, update de `Purchase` tiene `status: 'PAID'`, `amount_paid: 100`, `balance_due: 0`.
Caso parcial:
- `supplier_payments` devuelve `[{ amount: 5000 }]`.
- Asserts: `status: 'PARTIAL'`, `amount_paid: 50`, `balance_due: 50`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/purchase-recompute-payments.test.ts`
Expected: FAIL porque `recomputePurchase()` consulta `SupplierPayment` y `purchaseRecomputeDe()` no devuelve `amount_paid`/`balance_due`.

- [ ] **Step 3: Implement el cambio mínimo**

En `purchaseRecomputeDe()`, devolver también `amount_paid: paid` y `balance_due: Math.max(total - paid, 0)`; mantener la regla actual de `status`.
En `recomputePurchase()`, reemplazar `.from('SupplierPayment')` por `.from('supplier_payments')`, sumar los importes en centavos, convertir a unidades con `/ 100` antes de llamar a `purchaseRecomputeDe()`. Si no hay pagos, conservar el comportamiento actual de `PAID` según `purchase.status`.

- [ ] **Step 4: Update existing assertions**

En `lib/purchase-schema-map.test.ts:186-189`, ampliar los `deepEqual` para incluir `amount_paid` y `balance_due` con los valores correspondientes a los argumentos existentes.

- [ ] **Step 5: Run focused tests to verify they pass**

Run:
`npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/purchase-recompute-payments.test.ts && npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/purchase-schema-map.test.ts`
Expected: PASS.

### Task 3: Migrar `/api/purchases/payments` a `supplier_payments`

**Files:**
- Modify: `app/api/purchases/payments/route.ts`
- Test: `lib/purchase-payments-route.test.ts`

**Interfaces:**
- Consumes: `resolveRecordedByOrError(headers, users, lookupError)`, `paidByRequerido(valor)`, `recomputePurchase(supabase, empresa, purchaseId)`.
- Produces: POST/GET/PUT/DELETE sobre `supplier_payments`; `transformPayment()` devuelve `amount` en unidades e incluye `payment_date`, `paid_by`, `recorded_by`.

- [ ] **Step 1: Write the failing tests**

Crear `lib/purchase-payments-route.test.ts` con `globalThis.fetch` falso, igual patrón que `lib/supplier-payment-route.test.ts`.
Caso POST:
- Request con `headers: { 'content-type':'application/json', 'x-user-id':'user_1' }` y body `{ purchase_id:'purchase_1', amount:100, payment_method:'transferencia', payment_date:'2026-11-28', paid_by:'Banco Popular', reference:'REF-1' }`.
- `users` devuelve `[{ auth_id:'user_1', email:'sully@mail.com', first_name:'Sully', last_name:'Chieza' }]`.
- `Purchase` devuelve fila de `company_1` con `supplier_id:'supplier_1'`.
- Asserts: respuesta 201; URL de insert contiene `/rest/v1/supplier_payments`; body de insert tiene `amount:10000`, `paid_by:'Banco Popular'`, `recorded_by:'Sully Chieza'`, `payment_date:'2026-11-28'`, `company_id:'company_1'`.
Caso GET:
- `supplier_payments` devuelve fila con `amount:10000`, `paid_by:'Banco Popular'`, `recorded_by:'Sully Chieza'`, `payment_date:'2026-11-28'`.
- Asserts: JSON devuelto tiene `amount === 100`, `paidBy === 'Banco Popular'`, `recordedBy === 'Sully Chieza'`, `paymentDate === '2026-11-28'`.
Caso otra empresa:
- `Purchase` devuelve fila con `company_id:'otra'`.
- Asserts: POST 404 y no hay insert en `supplier_payments`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/purchase-payments-route.test.ts`
Expected: FAIL porque la ruta consulta `SupplierPayment`, no guarda auditoría y no convierte unidades.

- [ ] **Step 3: Implement POST/GET/PUT/DELETE sobre `supplier_payments`**

Reemplazar todos los `.from('SupplierPayment')` por `.from('supplier_payments')`.
POST: validar `paid_by` con `paidByRequerido()`, resolver `recorded_by` con `resolveRecordedByOrError()` usando headers de la request, insertar `amount: Math.round(Number(amount) * 100)`, `payment_date` recibido o fecha actual, y aplicar el mismo fallback de insert sin columnas de auditoría usado en `app/api/supplier-payments/route.ts:198-217`.
PUT: si `body.amount !== undefined`, guardar `Math.round(Number(amount) * 100)`; aceptar `paid_by` y `payment_date`.
GET/PUT: `transformPayment()` debe devolver `amount` como `Number(p.amount) / 100` y exponer `paidBy`, `recordedBy`, `paymentDate`.
DELETE: sin cambios de payload, pero debe apuntar a `supplier_payments` y seguir llamando a `recomputePurchase()`.
Mantener la validación de empresa existente: la compra se consulta por `id` y `company_id` del contexto; si no existe, 404.

- [ ] **Step 4: Run focused test to verify it passes**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/purchase-payments-route.test.ts`
Expected: PASS con `purchase payments route OK`.

### Task 4: Adjuntar auditoría del pago más reciente a `GET /api/purchases`

**Files:**
- Modify: `lib/purchase-db.ts:325-351`
- Test: `lib/purchase-attached-audit.test.ts`

**Interfaces:**
- Consumes: `latestPaymentAudit(payments)` de Task 1.
- Produces: `attachPaymentAudit(purchases: any[], payments: any[]): any[]`; `fetchPurchases()` devuelve compras con `paymentAudit`.

- [ ] **Step 1: Write the failing test**

Crear `lib/purchase-attached-audit.test.ts`:
- Una compra `{ id:'purchase_1' }`.
- Pagos: pago viejo y pago reciente con fechas distintas y auditoría distinta.
- Asserts: `attachPaymentAudit(...)[0].paymentAudit` es el pago reciente, con `paymentDate`, `paidBy`, `recordedBy`.
- Segundo caso: compra sin pagos tiene `paymentAudit` con los tres campos vacíos.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/purchase-attached-audit.test.ts`
Expected: FAIL porque `attachPaymentAudit` no existe.

- [ ] **Step 3: Implement helper y consulta en `fetchPurchases()`**

Exportar `attachPaymentAudit(purchases, payments)` desde `lib/purchase-db.ts`; usar `latestPaymentAudit()` para construir `paymentAudit`.
En `fetchPurchases()`, consultar `supplier_payments` filtrando por `company_id`, con select `purchase_id,payment_date,created_at,paid_by,recorded_by`. Si la consulta falla por columnas de auditoría ausentes, reintentar sin `paid_by,recorded_by`. Devolver `attachPaymentAudit(rows, payments)`.

- [ ] **Step 4: Run focused test to verify it passes**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/purchase-attached-audit.test.ts`
Expected: PASS con `purchase attached audit OK`.

### Task 5: Exponer auditoría en la vista previa de factura

**Files:**
- Modify: `lib/purchase-invoice-preview.ts:58-72`
- Test: `lib/purchase-invoice-preview.test.ts`

**Interfaces:**
- Consumes: `purchase.paymentAudit` de Task 4.
- Produces: `buildPurchaseInvoicePreview(purchase)` incluye `paymentDate`, `paidBy`, `recordedBy`.

- [ ] **Step 1: Write the failing test**

En `lib/purchase-invoice-preview.test.ts`, agregar caso con `paymentAudit: { paymentDate:'2026-11-28', paidBy:'Banco Popular', recordedBy:'Sully Chieza' }`.
Asserts exactos en el preview para esos tres valores.
Agregar caso sin `paymentAudit` esperando tres cadenas vacías.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/purchase-invoice-preview.test.ts`
Expected: FAIL porque el preview no expone esos campos.

- [ ] **Step 3: Implement los campos en `buildPurchaseInvoicePreview()`**

Leer `purchase?.paymentAudit || {}` y devolver `paymentDate`, `paidBy`, `recordedBy` como strings, usando `''` cuando falten.

- [ ] **Step 4: Run focused test to verify it passes**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/purchase-invoice-preview.test.ts`
Expected: PASS con `purchase invoice preview OK`.

### Task 6: Actualizar UI de Compras y vista previa

**Files:**
- Modify: `components/purchases/PaymentManager.tsx:14-23,52-61,92-133,218-307`
- Modify: `app/companies/[id]/purchases/page.tsx:1388-1418`

**Interfaces:**
- Consumes: `paymentAudit` del preview y pagos devueltos por `/api/purchases/payments`.
- Produces: formulario con `payment_date` y `paid_by`; vista previa con `Fecha de pago`, `Pagado por`, `Registrado por`.

- [ ] **Step 1: Update `PaymentManager.tsx`**

- `Payment` incluye `payment_date`, `paid_by`, `recorded_by`.
- `formData` incluye `payment_date` con valor inicial `new Date().toISOString().split('T')[0]` y `paid_by: ''`.
- Reemplazar el campo “Notas” por “Fecha de pago” (input `date`) y “Pagado por *” (input text, required).
- Enviar `payment_date` y `paid_by` en POST/PUT; no enviar `notes`.
- En el historial de pagos mostrar fecha y pagador/registrador cuando existan.
- Al guardar/editar/cancelar, resetear `payment_date` a la fecha actual y `paid_by` a `''`.

- [ ] **Step 2: Update preview modal en `app/companies/[id]/purchases/page.tsx`**

Debajo de la fila con Estado/CAI, mostrar tres líneas:
- `Fecha de pago`: `previewFactura.paymentDate ? new Date(previewFactura.paymentDate).toLocaleDateString() : '-'`
- `Pagado por`: `previewFactura.paidBy || '-'`
- `Registrado por`: `previewFactura.recordedBy || '-'`

- [ ] **Step 3: Verify UI-facing changes**

Run: `npx tsc --noEmit --incremental false > /tmp/opencode/purchase-payment-preview-ui-tsc.log 2>&1 || true; python3 -c 'from pathlib import Path; print(sum("error TS" in line for line in Path("/tmp/opencode/purchase-payment-preview-ui-tsc.log").read_text().splitlines()))'`
Expected: número igual o menor que 365.
Además revisar manualmente que `Gestionar pagos` y `Previsualización de Factura` abran sin error de runtime.

### Task 7: Verificación final

**Files:**
- Ninguno.

- [ ] **Step 1: Run all focused scripts**

Run:
`for f in lib/supplier-payment-audit.test.ts lib/supplier-payment-payable.test.ts lib/supplier-payment-route.test.ts lib/supplier-payment-route-fallback.test.ts lib/purchase-recompute-payments.test.ts lib/purchase-payments-route.test.ts lib/purchase-attached-audit.test.ts lib/purchase-invoice-preview.test.ts lib/accounts-payable.test.ts lib/purchase-display.test.ts lib/purchase-db-tenant-validation.test.ts lib/purchase-schema-map.test.ts lib/purchase-totals.test.ts lib/purchase-summary-totals.test.ts; do npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' "$f" || exit 1; done`
Expected: todos los scripts terminan con `OK`.

- [ ] **Step 2: Run diff and typecheck**

Run:
`git diff --check && npx tsc --noEmit --incremental false > /tmp/opencode/purchase-payment-preview-final-tsc.log 2>&1 || true; python3 -c 'from pathlib import Path; print(sum("error TS" in line for line in Path("/tmp/opencode/purchase-payment-preview-final-tsc.log").read_text().splitlines()))'`
Expected: `git diff --check` sin salida y número de errores TS igual o menor que 365.

- [ ] **Step 3: Report pending external step**

Dejar claro en el reporte final que `supabase/add-supplier-payment-audit-columns.sql` debe aplicarse en Supabase para que `Pagado por` y `Registrado por` persistan; sin esa migración el pago funciona por fallback pero la auditoría queda vacía.
