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

const insertBodies: string[] = [];
const json = (data: any, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  const method = String(init?.method || 'GET').toUpperCase();
  const body = String(init?.body || '');

  if (url.includes('/rest/v1/users')) return json([]);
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
      insertBodies.push(body);
      if (body.includes('paid_by')) {
        return json({ code: '42703', message: 'column supplier_payments.paid_by does not exist' }, 400);
      }
      return json({ id: 'payment_1', purchase_id: 'purchase_1', amount: 1000 });
    }
    return json([{ purchase_id: 'purchase_1', company_id: 'company_1', tenant_id: 'tenant_1', amount: 2500 }]);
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
      amount: 1000,
      payment_method: 'transferencia',
      paid_by: 'Banco Popular',
    }),
  }));

  assert.equal(response.status, 201, 'POST reintenta sin columnas de auditoría');
  assert.equal(insertBodies.length, 2, 'insert original y fallback');
  assert.equal(insertBodies[0].includes('paid_by'), true, 'primer insert incluye paid_by');
  assert.equal(insertBodies[1].includes('paid_by'), false, 'fallback omite paid_by');
  console.log('supplier payment fallback OK');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
