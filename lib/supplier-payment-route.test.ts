import assert from 'node:assert/strict';

process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';

const Module = require('node:module');
const path = require('node:path');
const resolveFilename = Module._resolveFilename;
Module._resolveFilename = function (request: string, parent: any, ...rest: any[]) {
  const mapped = request.startsWith('@/')
    ? path.join(__dirname, '..', request.slice(2))
    : request;
  return resolveFilename.call(this, mapped, parent, ...rest);
};

const calls: string[] = [];
const purchasePatches: any[] = [];
let insertedCents = 0;
const json = (data: any, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  const method = String(init?.method || 'GET').toUpperCase();
  calls.push(url);
  if (url.includes('/rest/v1/Purchase?') && method === 'PATCH') {
    purchasePatches.push(typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body);
  }

  if (url.includes('/rest/v1/users')) return json([]);
  if (url.includes('/rest/v1/cuentas_por_pagar')) return json([]);
  if (url.includes('/rest/v1/Purchase?')) {
    return json([{
      id: 'purchase_1',
      company_id: 'company_1',
      tenant_id: 'tenant_1',
      total_amount: 100,
      notes: '{}',
      status: 'PENDING',
    }]);
  }
  if (url.includes('/rest/v1/supplier_payments')) {
    if (method === 'POST') {
      const body = typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body;
      insertedCents = Number(body?.amount) || 0;
      return json({ id: 'payment_1', purchase_id: 'purchase_1', amount: insertedCents });
    }
    return json([
      { purchase_id: 'purchase_1', company_id: 'company_1', tenant_id: 'tenant_1', amount: 2500 },
      { purchase_id: 'purchase_1', company_id: 'company_1', tenant_id: 'tenant_1', amount: insertedCents },
    ]);
  }
  if (url.includes('/rest/v1/journal_entry') || url.includes('/rest/v1/transaction')) return json([]);
  return json([]);
}) as typeof fetch;

async function run() {
  const { POST } = await import('../app/api/supplier-payments/route');
  const response = await POST(new Request('http://localhost/api/supplier-payments', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-user-id': 'user_1',
    },
    body: JSON.stringify({
      supplier_id: 'supplier_1',
      purchase_id: 'purchase_1',
      company_id: 'company_1',
      tenant_id: 'tenant_1',
      payment_date: '2026-11-28',
      amount: 7500,
      payment_method: 'transferencia',
      paid_by: 'Banco Popular',
    }),
  }));

  const purchaseCall = calls.find((url) => url.includes('/rest/v1/Purchase?'));
  assert.ok(purchaseCall, 'POST consulta Purchase');
  const selectedColumns = new URL(purchaseCall).searchParams.get('select')?.split(',') || [];
  assert.equal(selectedColumns.includes('total'), false, 'POST no consulta columna total inexistente');
  assert.equal(response.status, 201, 'POST crea el pago aun sin vista cuentas_por_pagar');
  assert.equal(calls.some((url) => url.includes('/rest/v1/cuentas_por_pagar')), false, 'POST no consulta la vista vacía');
  const recomputePatch = purchasePatches.find((patch) => patch.status === 'PAID');
  assert.ok(recomputePatch, 'POST de Cuentas por Pagar recalcula la compra como PAID');
  assert.equal(recomputePatch.amount_paid, 100, 'recompute guarda 100 unidades pagadas');
  assert.equal(recomputePatch.balance_due, 0, 'recompute guarda saldo cero');
  console.log('supplier payment route OK');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
