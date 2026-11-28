import assert from 'node:assert/strict';
import 'tsconfig-paths/register';
import type { SupabaseClient } from '@supabase/supabase-js';
import { attachPaymentAudit, fetchPurchases } from './purchase-db';

const empresa = { tenantId: 'tenant-1', companyId: 'company-1' };

function fakeSupabase(conAuditoria: boolean) {
  const selects: Array<{ table: string; columns: string }> = [];
  const filtros: Array<{ table: string; column: string; value: unknown }> = [];
  const pagoConAuditoria = {
    purchase_id: 'purchase_1',
    paid_by: 'Banco Popular',
    recorded_by: 'Sully Chieza',
    payment_date: '2026-11-28',
    created_at: '2026-11-28T10:00:00.000Z',
  };
  const pagoSinAuditoria = {
    purchase_id: 'purchase_1',
    payment_date: '2026-11-28',
    created_at: '2026-11-28T10:00:00.000Z',
  };

  function builderFor(table: string) {
    let columnas = '*';
    const builder: any = {
      select(columnasSolicitadas: string) {
        columnas = columnasSolicitadas;
        if (table === 'supplier_payments') {
          selects.push({ table, columns: columnasSolicitadas });
        }
        return builder;
      },
      eq(columna: string, valor: unknown) {
        filtros.push({ table, column: columna, value: valor });
        return builder;
      },
      order() {
        return builder;
      },
      then(resolve: any, reject: any) {
        let error: { message: string } | null = null;
        if (table === 'supplier_payments' && !conAuditoria && columnas.includes('paid_by')) {
          error = { message: 'column paid_by of relation supplier_payments does not exist' };
        }
        const data =
          table === 'Purchase'
            ? [{ id: 'purchase_1', total_amount: 100, notes: '{}', status: 'PENDING', items: [] }]
            : table === 'supplier_payments'
              ? error
                ? null
                : [conAuditoria ? pagoConAuditoria : pagoSinAuditoria]
              : [];
        return Promise.resolve({ data, error }).then(resolve, reject);
      },
    };
    return builder;
  }

  const supabase = {
    from(table: string) {
      return builderFor(table);
    },
  } as unknown as SupabaseClient;

  return { supabase, selects, filtros };
}

async function run() {
  const compras = attachPaymentAudit(
    [{ id: 'purchase_1' }],
    [
      {
        purchase_id: 'purchase_1',
        paid_by: 'Viejo',
        recorded_by: 'Otro Usuario',
        payment_date: '2026-01-01',
        created_at: '2026-01-01T10:00:00.000Z',
      },
      {
        purchase_id: 'purchase_1',
        paid_by: 'Banco Popular',
        recorded_by: 'Sully Chieza',
        payment_date: '2026-02-01',
        created_at: '2026-02-01T10:00:00.000Z',
      },
    ]
  );

  assert.deepEqual(
    compras[0].paymentAudit,
    { paidBy: 'Banco Popular', recordedBy: 'Sully Chieza', paymentDate: '2026-02-01' },
    'adjunta la auditoría del pago más reciente'
  );

  const sinPagos = attachPaymentAudit([{ id: 'purchase_1' }], []);
  assert.deepEqual(
    sinPagos[0].paymentAudit,
    { paidBy: '', recordedBy: '', paymentDate: '' },
    'sin pagos adjunta auditoría vacía'
  );

  const normal = fakeSupabase(true);
  const resultado = await fetchPurchases(normal.supabase, empresa, {});
  assert.equal(resultado.error, null, 'fetchPurchases sin error');
  assert.deepEqual(
    resultado.data?.[0]?.paymentAudit,
    { paidBy: 'Banco Popular', recordedBy: 'Sully Chieza', paymentDate: '2026-11-28' },
    'fetchPurchases adjunta auditoría del pago de la empresa'
  );
  assert.equal(
    normal.filtros.some(
      (filtro) =>
        filtro.table === 'supplier_payments' &&
        filtro.column === 'company_id' &&
        filtro.value === empresa.companyId
    ),
    true,
    'consulta de pagos filtrada por company_id'
  );
  assert.equal(normal.filtros.some((filtro) => filtro.table === 'SupplierPayment'), false, 'sin SupplierPayment');

  const legado = fakeSupabase(false);
  const resultadoLegado = await fetchPurchases(legado.supabase, empresa, {});
  assert.equal(resultadoLegado.error, null, 'fetchPurchases funciona sin columnas de auditoría');
  assert.equal(legado.selects.length, 2, 'reintenta la consulta de pagos');
  assert.equal(legado.selects[0].columns.includes('paid_by'), true, 'primera consulta pide paid_by');
  assert.equal(legado.selects[1].columns.includes('paid_by'), false, 'reintento omite paid_by');
  assert.equal(legado.selects[1].columns.includes('recorded_by'), false, 'reintento omite recorded_by');
  assert.equal(
    legado.filtros.some(
      (filtro) =>
        filtro.table === 'supplier_payments' &&
        filtro.column === 'company_id' &&
        filtro.value === empresa.companyId
    ),
    true,
    'reintento filtrado por company_id'
  );
  assert.deepEqual(
    resultadoLegado.data?.[0]?.paymentAudit,
    { paidBy: '', recordedBy: '', paymentDate: '2026-11-28' },
    'auditoría ausente conserva la fecha del pago'
  );

  console.log('purchase attached audit OK');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
