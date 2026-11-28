# Pagos a proveedores: pagador y usuario que registró Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mostrar en Cuentas por Pagar quién pagó externamente y qué usuario de la app registró cada pago.

**Architecture:** Agregar dos columnas a `supplier_payments`, capturar `paid_by` desde el modal y resolver `recorded_by` desde `users` usando el header `x-user-id`, agregar los datos a la respuesta de Cuentas por Pagar y mostrar el pago más reciente en la tabla.

**Tech Stack:** Next.js App Router, TypeScript, Supabase REST, React client components, `node:assert` con `ts-node`.

**Spec:** `docs/superpowers/specs/2026-11-27-supplier-payment-payer-design.md`

## Global Constraints

- No usar `git add -A`; no hacer commit ni push sin permiso explícito.
- Preservar cambios ajenos sin commit en el árbol de trabajo.
- La migración SQL debe ejecutarse en Supabase antes de probar guardado real de los campos nuevos.
- `x-user-id` y `x-user-email` vienen del middleware; usarlos solo para auditoría, no como autorización.
- Para pagos parciales con varios registros, mostrar el pago más reciente.
- Verificación estándar: tests con `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}'`, `npx tsc --noEmit --incremental false` contra `/tmp/opencode/unit-price-summary-baseline-tsc.log`, y `git diff --check`.
- `npm run lint` está roto preexistente; no usarlo como gate.

## Review Focus

- `x-user-id` ausente: debe resolverse `x-user-email` y, si falta, `system`. Test: `resolveRecordedBy` con headers vacíos.
- `x-user-id` presente pero no coincide con `users`: debe preferirse `auth_id`, nunca otra fila. Test: `resolveRecordedBy` con dos usuarios.
- Múltiples pagos parciales: debe elegirse el más reciente por `created_at` y desempatar con `payment_date`. Test: `latestPaymentAudit`.
- Pagos antiguos sin columnas nuevas: no debe lanzar; debe devolver cadenas vacías. Test: `latestPaymentAudit` con registros sin `paid_by`/`recorded_by`.
- `paid_by` vacío: el backend debe rechazarlo con 400 y el modal debe exigirlo. Test: validación pura `paidByRequerido` y step de verificación del POST.

---

### Task 1: Migración de columnas de auditoría

**Files:**
- Create: `supabase/add-supplier-payment-audit-columns.sql`

**Interfaces:**
- Produces: columnas `supplier_payments.paid_by text` y `supplier_payments.recorded_by text`, ambas nullable.

- [ ] **Step 1: Crear migración idempotente**

Escribir SQL con `ALTER TABLE public.supplier_payments ADD COLUMN IF NOT EXISTS paid_by text;` y la misma forma para `recorded_by`.

- [ ] **Step 2: Verificar archivo**

Run: `git diff --check`
Expected: sin salida.

- [ ] **Step 3: No commit**

No ejecutar commit; el usuario no lo autorizó.

### Task 2: Helper de auditoría de pagos

**Files:**
- Create: `lib/supplier-payment-audit.ts`
- Test: `lib/supplier-payment-audit.test.ts`

**Interfaces:**
- Consumes: filas de `users` (`auth_id`, `email`, `first_name`, `last_name`) y filas de `supplier_payments` (`paid_by`, `recorded_by`, `payment_date`, `created_at`).
- Produces:
  - `paidByRequerido(valor: unknown): boolean`
  - `resolveRecordedBy(headers: { userId?: string | null; email?: string | null }, users: any[]): string`
  - `latestPaymentAudit(payments: any[]): { paidBy: string; recordedBy: string }`

- [ ] **Step 1: Escribir test fallente**

Crear `lib/supplier-payment-audit.test.ts` con `node:assert`:
- `paidByRequerido('  ')` es `false`; `paidByRequerido('Banco Popular')` es `true`.
- `resolveRecordedBy({ userId: 'user_1', email: 'otro@mail.com' }, [{ auth_id: 'user_1', first_name: 'Sully', last_name: 'Chieza', email: 'sully@mail.com' }])` devuelve `Sully Chieza`.
- `resolveRecordedBy({ userId: null, email: 'sully@mail.com' }, [...])` devuelve `sully@mail.com`.
- `resolveRecordedBy({}, [])` devuelve `system`.
- `latestPaymentAudit([])` devuelve `{ paidBy: '', recordedBy: '' }`.
- `latestPaymentAudit([{ paid_by: 'Viejo', recorded_by: 'A', created_at: '2026-01-01' }, { paid_by: 'Banco', recorded_by: 'Sully Chieza', created_at: '2026-02-01' }])` devuelve el segundo.

- [ ] **Step 2: Verificar que falla**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/supplier-payment-audit.test.ts`
Expected: FAIL con `Cannot find module './supplier-payment-audit'`.

- [ ] **Step 3: Implementar helper**

Implementar las tres funciones exportadas. `resolveRecordedBy` debe preferir coincidencia por `auth_id`, luego `email`, y usar `first_name`/`last_name` si existen, si no el email, si no `system`. `latestPaymentAudit` debe ordenar por `created_at` y luego `payment_date`, sin mutar el array de entrada.

- [ ] **Step 4: Verificar que pasa**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/supplier-payment-audit.test.ts`
Expected: PASS con `supplier payment audit OK`.

- [ ] **Step 5: No commit**

No ejecutar commit.

### Task 3: Agregar auditoría a Cuentas por Pagar

**Files:**
- Modify: `lib/accounts-payable.ts`
- Modify: `lib/accounts-payable.test.ts`
- Modify: `app/api/accounts-payable/route.ts`

**Interfaces:**
- Consumes: `latestPaymentAudit(payments: any[]): { paidBy: string; recordedBy: string }` de Task 2.
- Produces: cada payable incluye `paymentAudit: { paidBy: string; recordedBy: string }`.

- [ ] **Step 1: Escribir test fallente**

En `lib/accounts-payable.test.ts`, pasar pagos con:
- `{ purchase_id: 'compra-3', amount: 2500, paid_by: 'Banco Popular', recorded_by: 'Sully Chieza', created_at: '2026-11-27' }`
Agregar assertions:
- `payables[0].paymentAudit.paidBy === 'Banco Popular'`
- `payables[0].paymentAudit.recordedBy === 'Sully Chieza'`
- `payables[1].paymentAudit.paidBy === ''` para la compra sin pagos.

- [ ] **Step 2: Verificar que falla**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/accounts-payable.test.ts`
Expected: FAIL porque `paymentAudit` no existe.

- [ ] **Step 3: Implementar mapeo**

En `buildAccountsPayable`, agrupar pagos por `purchase_id`, usar `latestPaymentAudit` sobre ese grupo y agregar `paymentAudit` al objeto devuelto.

- [ ] **Step 4: Actualizar consulta API**

En `app/api/accounts-payable/route.ts`, cambiar el select de `supplier_payments` para incluir `payment_date,created_at,paid_by,recorded_by`.

- [ ] **Step 5: Verificar que pasa**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/accounts-payable.test.ts`
Expected: PASS con `accounts payable mapping OK`.

- [ ] **Step 6: No commit**

No ejecutar commit.

### Task 4: Capturar auditoría al registrar pago

**Files:**
- Modify: `app/api/supplier-payments/route.ts`
- Test: `lib/supplier-payment-audit.test.ts`

**Interfaces:**
- Consumes:
  - `paidByRequerido` y `resolveRecordedBy` de Task 2.
  - Body con `paid_by: string`.
- Produces: INSERT en `supplier_payments` con `paid_by` y `recorded_by`.

- [ ] **Step 1: Escribir test de validación**

Agregar a `lib/supplier-payment-audit.test.ts` el caso de `paidByRequerido('')` y `paidByRequerido('Transferencia Banco Popular')`.

- [ ] **Step 2: Verificar que falla si corresponde**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/supplier-payment-audit.test.ts`
Expected: PASS si Task 2 ya cubrió la función; si no, FAIL hasta implementarla.

- [ ] **Step 3: Implementar POST**

En `POST`:
- Leer `paid_by` del body.
- Si `!paidByRequerido(paid_by)`, devolver 400 con mensaje `El campo Pagado por es obligatorio`.
- Obtener `userId = request.headers.get('x-user-id')` y `email = request.headers.get('x-user-email')`.
- Consultar `users` con `.select('auth_id,email,first_name,last_name')`, filtrando por `auth_id` si hay userId, si no por `email` si hay email.
- Llamar `resolveRecordedBy({ userId, email }, users.data || [])`.
- Incluir `paid_by` y `recorded_by` en el objeto insertado en `supplier_payments`.

- [ ] **Step 4: Verificar compile**

Run: `npx tsc --noEmit --incremental false --pretty false`
Expected: solo errores del baseline conocido; comparar con `python3` por firmas normalizadas contra `/tmp/opencode/unit-price-summary-baseline-tsc.log`.

- [ ] **Step 5: Verificar POST manual**

Run: llamada directa al handler con body sin `paid_by`.
Expected: status `400` y mensaje `El campo Pagado por es obligatorio`.

- [ ] **Step 6: No commit**

No ejecutar commit.

### Task 5: Mostrar ambos datos en la UI

**Files:**
- Modify: `app/companies/[id]/accounts-payable/page.tsx`

**Interfaces:**
- Consumes: `payable.paymentAudit: { paidBy: string; recordedBy: string }` de Task 3.
- Produces: input “Pagado por” en el modal y línea de auditoría en cada fila.

- [ ] **Step 1: Agregar estado del formulario**

Agregar `paidBy` state, limpiarlo en `openPaymentModal` y después de registrar pago.

- [ ] **Step 2: Agregar input**

En el modal de pago, agregar `<Label>Pagado por *</Label>` e `<Input>` enlazado a `paidBy`, antes de “Referencia / N° Cheque”.

- [ ] **Step 3: Enviar campo**

En el `fetch` POST, agregar `paid_by: paidBy` al body.

- [ ] **Step 4: Mostrar en tabla**

Debajo de `supplier_rtn`, cuando `payable.paymentAudit.paidBy` o `recordedBy` existan, mostrar dos líneas:
- `Pagado por: <paidBy o ->`
- `Registrado por: <recordedBy o ->`

- [ ] **Step 5: Verificar UI**

Run: `npx tsc --noEmit --incremental false --pretty false`
Expected: sin errores nuevos contra baseline.

- [ ] **Step 6: No commit**

No ejecutar commit.

### Task 6: Verificación final

**Files:**
- Ninguno.

- [ ] **Step 1: Tests enfocados**

Run: cadena de `npx ts-node` para `supplier-payment-audit.test.ts`, `accounts-payable.test.ts`, `purchase-invoice-preview.test.ts`, `purchase-display.test.ts`, `purchase-db-tenant-validation.test.ts`, `purchase-schema-map.test.ts`, `purchase-totals.test.ts`, `purchase-summary-totals.test.ts`.
Expected: todas PASAN.

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit --incremental false` y comparar firmas con `/tmp/opencode/unit-price-summary-baseline-tsc.log`.
Expected: mismos errores del baseline; `added=0 removed=0` o solo la diferencia de path conocida.

- [ ] **Step 3: Diff check**

Run: `git diff --check`
Expected: sin salida.

- [ ] **Step 4: Verificación en vivo**

Run: llamada directa al handler `GET /api/accounts-payable` con `companyId=c1-test1`.
Expected: status 200 y cada payable con `paymentAudit`.

- [ ] **Step 5: No commit**

No ejecutar commit.
