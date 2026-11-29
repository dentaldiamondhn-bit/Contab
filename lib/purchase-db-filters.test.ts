import assert from 'node:assert/strict';
import 'tsconfig-paths/register';
import { fetchPurchases } from './purchase-db';

type Filtro = { table: string; method: string; column?: string; value?: unknown };

const empresa = { tenantId: 't1', companyId: 'company_1' };
const filas = [
  { id: 'c1', company_id: 'company_1', invoice_date: '2026-11-30', invoice_number: 'FAC-1', supplier_name: 'Proveedor Uno', supplier_id: 's1', total_amount: 100, balance_due: 0, notes: '{}', status: 'PENDING', items: [] },
  { id: 'c2', company_id: 'company_1', invoice_date: '2026-11-01T10:00:00.000Z', invoice_number: 'FAC-2', supplier_name: 'Proveedor Dos', supplier_id: 's2', total_amount: 100, balance_due: 40, notes: '{}', status: 'PENDING', items: [] },
  { id: 'c3', company_id: 'company_1', invoice_date: '2026-12-01', invoice_number: 'FAC-3', supplier_name: 'Proveedor Uno', supplier_id: 's1', total_amount: 100, balance_due: 100, notes: '{}', status: 'PENDING', items: [] },
];

function fakeSupabase() {
  const filtros: Filtro[] = [];

  function builderFor(table: string) {
    const builder: any = {
      select() {
        return builder;
      },
      eq(columna: string, valor: unknown) {
        filtros.push({ table, method: 'eq', column: columna, value: valor });
        return builder;
      },
      gte(columna: string, valor: unknown) {
        filtros.push({ table, method: 'gte', column: columna, value: valor });
        return builder;
      },
      lte(columna: string, valor: unknown) {
        filtros.push({ table, method: 'lte', column: columna, value: valor });
        return builder;
      },
      order() {
        return builder;
      },
      then(resolve: any, reject: any) {
        let data: any[] = table === 'Purchase' ? filas : [];
        for (const filtro of filtros) {
          if (filtro.table !== table || filtro.method !== 'eq' || filtro.column === undefined) continue;
          data = data.filter((fila: any) => fila[filtro.column as string] === filtro.value);
        }
        return Promise.resolve({ data, error: null }).then(resolve, reject);
      },
    };
    return builder;
  }

  return { supabase: { from: (table: string) => builderFor(table) }, filtros };
}

async function run() {
  const { supabase, filtros } = fakeSupabase();
  const { data, error } = await fetchPurchases(supabase as never, empresa, {
    supplierId: 's1', startDate: '2026-11-01', endDate: '2026-11-30', paymentStatus: 'PAID',
  });

  assert.equal(error, null);
  assert.deepEqual((data || []).map((p: any) => p.id), ['c1']);
  assert.ok(filtros.some((f) => f.column === 'company_id' && f.value === 'company_1'), 'aislamiento por empresa intacto');
  assert.ok(filtros.some((f) => f.method === 'gte' && f.column === 'invoice_date' && f.value === '2026-11-01'));
  assert.ok(filtros.some((f) => f.method === 'lte' && f.column === 'invoice_date' && f.value === '2026-11-30T23:59:59.999Z'));

  console.log('purchase-db filters OK');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
