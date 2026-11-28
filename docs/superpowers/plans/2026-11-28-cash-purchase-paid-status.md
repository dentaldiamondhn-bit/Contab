# Cash Purchases Paid Status Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make cash purchases recorded and displayed as fully paid by storing `amount_paid = total_amount`, `balance_due = 0`, and `status = PAID`.

**Architecture:** Fix `purchaseRecomputeDe()` so `isCredit = false` always yields a paid purchase, then backfill existing cash purchases in Supabase through REST using the service role from `.env`. The UI badge needs no change because it already derives “Pagada” from `balance_due <= 0`.

**Tech Stack:** TypeScript, Node `ts-node` tests without a framework, Supabase REST API via `urllib`/`fetch`, existing Next.js app.

**Spec:** `docs/superpowers/specs/2026-11-28-cash-purchase-paid-status-design.md`

## Global Constraints

- Work from `/home/dentaldiamond/Contab`.
- Do not commit or push unless explicitly asked.
- Use `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' <test-file>` for tests.
- `tsc --noEmit --incremental false` has a baseline of 365 errors; green means `TS_ERRORS <= 365`.
- `npm run lint` is broken because `next lint` was removed in Next 16; do not use it as a gate.
- Load Supabase URL/key from `.env`; never print secret values.
- `Purchase.total_amount` is in units; `supplier_payments.amount` is in cents.
- `is_credit` lives in `Purchase.notes` JSON, not in a physical column.

## Review Focus

- Cash purchase with no payment must be `PAID` with balance zero — pinned in Task 1 by `purchaseRecomputeDe(0, 1150, false, ahora)`.
- Cash purchase with legacy partial payment must still be fully paid — pinned in Task 1 by `purchaseRecomputeDe(500, 1150, false, ahora)`.
- Cash purchase with zero total must not produce a negative or non-zero balance — pinned in Task 1 by `purchaseRecomputeDe(0, 0, false, ahora)`.
- Credit purchases must keep their existing payment-derived states — pinned in Task 1 by the unchanged `isCredit = true` assertions.
- Existing cash purchase `a239442e-b200-4c57-ad18-db8055725217` had stale `amount_paid = 0` / `balance_due = 500` — pinned in Task 2 by the post-backfill REST verification.

---

### Task 1: Treat cash purchases as paid in recompute

**Files:**
- Modify: `lib/purchase-db.ts:247-255`
- Test: `lib/purchase-schema-map.test.ts:186-191`

**Interfaces:**
- Consumes: nothing new.
- Produces: `purchaseRecomputeDe(paid: number, total: number, isCredit: boolean, ahora?: string)` returning `{ status, amount_paid, balance_due, updated_at }`; cash path must ignore `paid` and use `total`.

- [ ] **Step 1: Write the failing test**

Replace the current cash assertion in `lib/purchase-schema-map.test.ts` and add two cases so lines 186-191 contain:

```ts
assert.deepEqual(purchaseRecomputeDe(1150, 1150, false, ahora), { status: 'PAID', amount_paid: 1150, balance_due: 0, updated_at: ahora });
assert.deepEqual(purchaseRecomputeDe(500, 1150, true, ahora), { status: 'PARTIAL', amount_paid: 500, balance_due: 650, updated_at: ahora });
assert.deepEqual(purchaseRecomputeDe(0, 1150, true, ahora), { status: 'PENDING', amount_paid: 0, balance_due: 1150, updated_at: ahora });
assert.deepEqual(purchaseRecomputeDe(0, 1150, false, ahora), { status: 'PAID', amount_paid: 1150, balance_due: 0, updated_at: ahora });
assert.deepEqual(purchaseRecomputeDe(500, 1150, false, ahora), { status: 'PAID', amount_paid: 1150, balance_due: 0, updated_at: ahora });
assert.deepEqual(purchaseRecomputeDe(0, 0, false, ahora), { status: 'PAID', amount_paid: 0, balance_due: 0, updated_at: ahora });
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/purchase-schema-map.test.ts`

Expected: FAIL on the cash-without-payment assertion because current code returns `status: 'PARTIAL'`, `amount_paid: 0`, `balance_due: 1150`.

- [ ] **Step 3: Implement the minimal code change**

In `lib/purchase-db.ts`, keep the existing credit logic but return early when `isCredit` is false: `status = 'PAID'`, `amount_paid = total`, `balance_due = 0`, `updated_at = ahora || new Date().toISOString()`.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' lib/purchase-schema-map.test.ts`

Expected: PASS with `purchase schema mapping OK` and `purchase recompute schema mapping OK`.

- [ ] **Step 5: Do not commit**

Leave the working tree changed. No commit or push.

### Task 2: Backfill existing cash purchases in Supabase

**Files:**
- Modify: Supabase `public."Purchase"` rows only. No repo file changes.

**Interfaces:**
- Consumes: `Purchase.id`, `Purchase.total_amount`, `Purchase.status`, `Purchase.notes`.
- Produces: cash purchases with `amount_paid = total_amount`, `balance_due = 0`, `status = PAID`.

- [ ] **Step 1: Identify cash purchases to backfill**

Run a read-only Python REST query using `.env`:

- GET `/rest/v1/Purchase?select=id,total_amount,status,amount_paid,balance_due,notes&limit=1000`.
- Parse `notes` as JSON.
- Compute `isCredit = notes.is_credit !== undefined ? Boolean(notes.is_credit) : status !== 'PAID'`.
- Select rows where `isCredit === false` and any of `amount_paid !== total_amount`, `balance_due !== 0`, or `status !== 'PAID'`.

Expected: row `a239442e-b200-4c57-ad18-db8055725217` is selected with `total_amount = 500`, `amount_paid = 0`, `balance_due = 500`.

- [ ] **Step 2: Apply the backfill**

Run a one-off Python REST script using `.env`:

- For each selected row, PATCH `/rest/v1/Purchase?id=eq.<id>` with `amount_paid = Number(total_amount)`, `balance_due = 0`, `status = 'PAID'`, `updated_at = current UTC ISO timestamp`.
- Use headers `apikey`, `Authorization: Bearer <service role key>`, `Content-Type: application/json`, `Prefer: return=minimal`.
- Print only counts and errors; never print keys.

Expected: selected rows patched, `FAILED=0`.

- [ ] **Step 3: Verify the affected purchase**

Run a REST GET for `id=eq.a239442e-b200-4c57-ad18-db8055725217` selecting `id,total_amount,amount_paid,balance_due,status`.

Expected: `total_amount = 500`, `amount_paid = 500`, `balance_due = 0`, `status = 'PAID'`.

- [ ] **Step 4: Verify no cash purchase remains stale**

Re-run the read-only query from Step 1.

Expected: zero rows selected.

- [ ] **Step 5: Do not commit**

Leave data changed in Supabase. No repo code change.

### Task 3: Full verification

**Files:**
- No files.

**Interfaces:**
- Consumes: Task 1 code change and Task 2 data backfill.
- Produces: final verification status.

- [ ] **Step 1: Run all focused tests**

Run:

```bash
for f in lib/supplier-payment-audit.test.ts lib/supplier-payment-payable.test.ts lib/supplier-payment-route.test.ts lib/supplier-payment-route-fallback.test.ts lib/purchase-recompute-payments.test.ts lib/purchase-payments-route.test.ts lib/purchase-attached-audit.test.ts lib/purchase-invoice-preview.test.ts lib/accounts-payable.test.ts lib/purchase-display.test.ts lib/purchase-db-tenant-validation.test.ts lib/purchase-schema-map.test.ts lib/purchase-totals.test.ts lib/purchase-summary-totals.test.ts; do npx ts-node --compiler-options '{"module":"commonjs","moduleResolution":"node"}' "$f" || exit 1; done
```

Expected: every script prints `OK` and the loop exits 0.

- [ ] **Step 2: Check the tree**

Run: `git diff --check`

Expected: no output, exit 0.

- [ ] **Step 3: Typecheck against baseline**

Run: `npx tsc --noEmit --incremental false`, count lines containing `error TS`.

Expected: `TS_ERRORS <= 365`.

- [ ] **Step 4: Confirm UI source data**

Confirm `app/companies/[id]/purchases/page.tsx:728` still calls `getPaymentStatusBadge(purchase.status, purchase.balance_due, purchase.total)` and `getPaymentStatusBadge()` returns “Pagada” when `balanceDue <= 0`.

Expected: no UI code change is required after the backfill.

- [ ] **Step 5: Do not commit**

Leave all changes uncommitted unless explicitly asked.
