import assert from 'node:assert/strict';
import 'tsconfig-paths/register';
import type { SupabaseClient } from '@supabase/supabase-js';
import { deletePurchase, recomputePurchase } from './purchase-db';

const empresa = { tenantId: 'tenant-1', companyId: 'company-1' };
const purchase = { id: 'purchase-1', total_amount: 100, notes: '{}', status: 'PENDING' };

function fakeSupabase(
  amounts: number[],
  purchaseRow: any = purchase,
  errores: { pagos?: { message: string } | null; update?: { message: string } | null } = {}
) {
  const tables: string[] = [];
  const updates: any[] = [];
  const deletes: string[] = [];
  const filters: Array<{ table: string; column: string; value: unknown }> = [];

  function builderFor(table: string) {
    let isUpdate = false;
    let single = false;
    const builder: any = {
      select() {
        return builder;
      },
      update(payload: any) {
        isUpdate = true;
        updates.push(payload);
        return builder;
      },
      delete() {
        deletes.push(table);
        return builder;
      },
      eq(column: string, value: unknown) {
        filters.push({ table, column, value });
        return builder;
      },
      single() {
        single = true;
        return builder;
      },
      maybeSingle() {
        single = true;
        return builder;
      },
      then(resolve: any, reject: any) {
        const error =
          table === 'supplier_payments' && !isUpdate
            ? errores.pagos || null
            : table === 'Purchase' && isUpdate
              ? errores.update || null
              : null;
        const data =
          error ? null :
          table === 'supplier_payments'
            ? amounts.map((amount) => ({ amount }))
            : table === 'Purchase'
              ? isUpdate
                ? null
                : single
                  ? { ...purchaseRow, items: [] }
                  : [purchaseRow]
              : [];
        return Promise.resolve({ data, error }).then(resolve, reject);
      },
    };
    return builder;
  }

  const supabase = {
    from(table: string) {
      tables.push(table);
      return builderFor(table);
    },
  } as unknown as SupabaseClient;

  return { supabase, tables, updates, deletes, filters };
}

function assertEmpresaFilter(result: ReturnType<typeof fakeSupabase>) {
  for (const table of new Set(result.tables)) {
    assert.ok(
      result.filters.some(
        (filter) =>
          filter.table === table && filter.column === 'company_id' && filter.value === empresa.companyId
      ),
      `${table} filtrado por company_id`
    );
  }
}

async function run() {
  const total = fakeSupabase([10000]);
  await recomputePurchase(total.supabase, empresa, 'purchase-1');

  assert.ok(total.tables.includes('supplier_payments'), 'recompute consulta supplier_payments');
  assert.equal(total.updates.length, 1, 'recompute actualiza Purchase');
  assert.equal(total.updates[0].status, 'PAID', 'pago total marca PAID');
  assert.equal(total.updates[0].amount_paid, 100, 'centavos convertidos a unidades');
  assert.equal(total.updates[0].balance_due, 0, 'saldo cero tras pago total');
  assertEmpresaFilter(total);
  console.log('recompute pago total OK');

  const partial = fakeSupabase([5000]);
  await recomputePurchase(partial.supabase, empresa, 'purchase-1');

  assert.ok(partial.tables.includes('supplier_payments'), 'recompute consulta supplier_payments');
  assert.equal(partial.updates.length, 1, 'recompute actualiza Purchase');
  assert.equal(partial.updates[0].status, 'PARTIAL', 'pago parcial marca PARTIAL');
  assert.equal(partial.updates[0].amount_paid, 50, 'centavos convertidos a unidades');
  assert.equal(partial.updates[0].balance_due, 50, 'saldo pendiente tras pago parcial');
  assertEmpresaFilter(partial);
  console.log('recompute pago parcial OK');

  const sinPagos = fakeSupabase([], { ...purchase, status: 'PAID' });
  await recomputePurchase(sinPagos.supabase, empresa, 'purchase-1');

  assert.equal(sinPagos.updates.length, 1, 'recompute actualiza Purchase sin pagos');
  assert.equal(sinPagos.updates[0].status, 'PAID', 'compra PAID sigue PAID sin pagos');
  assert.equal(sinPagos.updates[0].amount_paid, 100, 'sin pagos se conserva el total como pagado');
  assert.equal(sinPagos.updates[0].balance_due, 0, 'sin pagos en compra PAID el saldo es cero');
  assertEmpresaFilter(sinPagos);
  console.log('recompute sin pagos OK');

  const errorPagos = fakeSupabase([10000], purchase, { pagos: { message: 'RLS denegado' } });
  await assert.rejects(
    () => recomputePurchase(errorPagos.supabase, empresa, 'purchase-1'),
    /RLS denegado/,
    'error al consultar pagos se propaga'
  );
  assert.equal(errorPagos.updates.length, 0, 'error al consultar pagos no sobrescribe la compra');
  console.log('recompute error al consultar pagos OK');

  const errorUpdate = fakeSupabase([10000], purchase, { update: { message: 'update rechazado' } });
  await assert.rejects(
    () => recomputePurchase(errorUpdate.supabase, empresa, 'purchase-1'),
    /update rechazado/,
    'error al actualizar Purchase se propaga'
  );
  assert.equal(errorUpdate.updates.length, 1, 'error de update ocurre tras calcular el pago');
  console.log('recompute error de update OK');

  const borrado = fakeSupabase([]);
  await deletePurchase(borrado.supabase, empresa, 'purchase-1');

  assert.ok(borrado.deletes.includes('supplier_payments'), 'delete elimina pagos de supplier_payments');
  assert.equal(borrado.tables.includes('SupplierPayment'), false, 'delete no consulta SupplierPayment');
  assert.ok(
    borrado.filters.some(
      (filter) =>
        filter.table === 'supplier_payments' &&
        filter.column === 'company_id' &&
        filter.value === empresa.companyId
    ),
    'delete de pagos filtrado por company_id'
  );
  assert.ok(
    borrado.filters.some(
      (filter) =>
        filter.table === 'supplier_payments' && filter.column === 'purchase_id' && filter.value === 'purchase-1'
    ),
    'delete de pagos filtrado por purchase_id'
  );
  console.log('delete purchase borra pagos OK');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
