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

type Llamada = { url: string; method: string; body: any };

const llamadas: Llamada[] = [];
const json = (data: any, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

let purchaseCompany = 'company_1';
let fallarAuditoria = false;
let fallarAuditoriaUpdate = false;
let fallarUsuarios = false;
let insertAttempts = 0;
let patchAttempts = 0;

const pago = {
  id: 'payment_1',
  purchase_id: 'purchase_1',
  supplier_id: 'supplier_1',
  company_id: 'company_1',
  amount: 10000,
  payment_date: '2026-11-28',
  payment_method: 'transferencia',
  reference_number: 'REF-1',
  notes: null,
  created_at: '2026-11-28T10:00:00.000Z',
  paid_by: 'Banco Popular',
  recorded_by: 'Sully Chieza',
};

const bodyPago = {
  purchase_id: 'purchase_1',
  amount: 100,
  payment_method: 'transferencia',
  payment_date: '2026-11-28',
  paid_by: 'Banco Popular',
  reference: 'REF-1',
};

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  const method = String(init?.method || 'GET').toUpperCase();
  const body = typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body || null;
  llamadas.push({ url, method, body });

  if (url.includes('/rest/v1/Company')) {
    return json([{ id: 'company_1', tenantId: 'tenant_1', name: 'Compañía 1' }]);
  }
  if (url.includes('/rest/v1/users')) {
    if (fallarUsuarios) return json({ message: 'RLS denegado' }, 500);
    return json([{
      auth_id: 'user_1',
      email: 'sully@mail.com',
      first_name: 'Sully',
      last_name: 'Chieza',
    }]);
  }
  if (url.includes('/rest/v1/Purchase?')) {
    const select = new URL(url).searchParams.get('select') || '';
    if (select.includes('total_amount')) {
      return json({ total_amount: 100, notes: '{}', status: 'PENDING' });
    }
    if (select.includes('items')) {
      return json({
        id: 'purchase_1',
        supplier_id: 'supplier_1',
        company_id: 'company_1',
        total_amount: 100,
        amount_paid: 100,
        balance_due: 0,
        status: 'PENDING',
        items: [],
      });
    }
    if (purchaseCompany !== 'company_1') return json([]);
    return json([{ id: 'purchase_1', supplier_id: 'supplier_1', company_id: purchaseCompany }]);
  }
  if (url.includes('/rest/v1/supplier_payments')) {
    if (method === 'POST') {
      insertAttempts += 1;
      if (fallarAuditoria && insertAttempts === 1) {
        return json({ message: 'column paid_by of relation supplier_payments does not exist' }, 400);
      }
      return json({ ...pago, ...body }, 201);
    }
    if (method === 'PATCH') {
      patchAttempts += 1;
      if (fallarAuditoriaUpdate && patchAttempts === 1) {
        return json({ message: 'column paid_by of relation supplier_payments does not exist' }, 400);
      }
      return json({ ...pago, ...body });
    }
    if (method === 'DELETE') return json([]);
    const select = new URL(url).searchParams.get('select') || '';
    if (select === 'amount') return json([{ amount: 10000 }]);
    return json([pago]);
  }
  return json([]);
}) as typeof fetch;

function request(path: string, init?: RequestInit) {
  return new Request(`http://localhost${path}`, init);
}

const POST_URL = '/api/purchases/payments?companyId=company_1';
const GET_URL = `${POST_URL}&purchaseId=purchase_1`;

async function run() {
  const { GET, POST, PUT, DELETE } = await import('../app/api/purchases/payments/route');

  const post = await POST(request(POST_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-user-id': 'user_1' },
    body: JSON.stringify(bodyPago),
  }));
  assert.equal(post.status, 201, 'POST crea el pago');
  const insert = llamadas.find((c) => c.url.includes('/rest/v1/supplier_payments') && c.method === 'POST');
  assert.ok(insert, 'POST inserta en supplier_payments');
  assert.equal(insert.body.amount, 10000, 'POST convierte unidades a centavos');
  assert.equal(insert.body.paid_by, 'Banco Popular', 'POST guarda paid_by');
  assert.equal(insert.body.recorded_by, 'Sully Chieza', 'POST resuelve recorded_by');
  assert.equal(insert.body.payment_date, '2026-11-28', 'POST guarda payment_date');
  assert.equal(insert.body.company_id, 'company_1', 'POST guarda company_id del contexto');

  const get = await GET(request(GET_URL));
  assert.equal(get.status, 200, 'GET responde');
  const pagos = await get.json();
  assert.equal(pagos[0].amount, 100, 'GET convierte centavos a unidades');
  assert.equal(pagos[0].paidBy, 'Banco Popular', 'GET expone paidBy');
  assert.equal(pagos[0].recordedBy, 'Sully Chieza', 'GET expone recordedBy');
  assert.equal(pagos[0].paymentDate, '2026-11-28', 'GET expone paymentDate');

  llamadas.length = 0;
  purchaseCompany = 'otra';
  const getAjena = await GET(request(GET_URL));
  assert.equal(getAjena.status, 404, 'GET rechaza compra de otra empresa');
  assert.equal(
    llamadas.some((c) => c.url.includes('/rest/v1/supplier_payments')),
    false,
    'GET no consulta supplier_payments de otra empresa'
  );
  purchaseCompany = 'company_1';

  llamadas.length = 0;
  purchaseCompany = 'otra';
  const ajena = await POST(request(POST_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-user-id': 'user_1' },
    body: JSON.stringify(bodyPago),
  }));
  assert.equal(ajena.status, 404, 'POST rechaza compra de otra empresa');
  assert.equal(
    llamadas.some((c) => c.url.includes('/rest/v1/supplier_payments') && c.method === 'POST'),
    false,
    'POST no inserta pago de otra empresa'
  );
  purchaseCompany = 'company_1';

  llamadas.length = 0;
  const putBlanco = await PUT(request(`${POST_URL}&id=payment_1`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'x-user-id': 'user_1' },
    body: JSON.stringify({ paid_by: '   ' }),
  }));
  assert.equal(putBlanco.status, 400, 'PUT rechaza paid_by vacío');
  assert.equal(
    llamadas.some((c) => c.url.includes('/rest/v1/supplier_payments') && c.method === 'PATCH'),
    false,
    'PUT no actualiza con paid_by vacío'
  );

  llamadas.length = 0;
  const put = await PUT(request(`${POST_URL}&id=payment_1`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'x-user-id': 'user_1' },
    body: JSON.stringify({ amount: 125.5, paid_by: '  Efectivo  ', payment_date: '2026-11-27' }),
  }));
  assert.equal(put.status, 200, 'PUT actualiza el pago');
  const patch = llamadas.find((c) => c.url.includes('/rest/v1/supplier_payments') && c.method === 'PATCH');
  assert.ok(patch, 'PUT usa supplier_payments');
  assert.equal(patch.body.amount, 12550, 'PUT convierte unidades a centavos');
  assert.equal(patch.body.paid_by, 'Efectivo', 'PUT guarda paid_by sin espacios');
  const actualizado = await put.json();
  assert.equal(actualizado.amount, 125.5, 'PUT devuelve amount en unidades');

  llamadas.length = 0;
  patchAttempts = 0;
  fallarAuditoriaUpdate = true;
  const putFallback = await PUT(request(`${POST_URL}&id=payment_1`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'x-user-id': 'user_1' },
    body: JSON.stringify({ amount: 200, paid_by: 'Efectivo' }),
  }));
  assert.equal(putFallback.status, 200, 'PUT funciona sin columnas de auditoría');
  const patches = llamadas.filter((c) => c.url.includes('/rest/v1/supplier_payments') && c.method === 'PATCH');
  assert.equal(patches.length, 2, 'PUT reintenta sin columnas de auditoría');
  assert.equal('paid_by' in patches[0].body, true, 'primer update incluye paid_by');
  assert.equal('paid_by' in patches[1].body, false, 'update de fallback omite paid_by');
  assert.equal(patches[1].body.amount, 20000, 'fallback conserva amount en centavos');
  fallarAuditoriaUpdate = false;

  llamadas.length = 0;
  const del = await DELETE(request(`${POST_URL}&id=payment_1`, { method: 'DELETE' }));
  assert.equal(del.status, 200, 'DELETE elimina el pago');
  assert.ok(
    llamadas.some((c) => c.url.includes('/rest/v1/supplier_payments') && c.method === 'DELETE'),
    'DELETE usa supplier_payments'
  );

  llamadas.length = 0;
  insertAttempts = 0;
  fallarAuditoria = true;
  const fallback = await POST(request(POST_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-user-id': 'user_1' },
    body: JSON.stringify(bodyPago),
  }));
  assert.equal(fallback.status, 201, 'POST funciona sin columnas de auditoría');
  const inserts = llamadas.filter((c) => c.url.includes('/rest/v1/supplier_payments') && c.method === 'POST');
  assert.equal(inserts.length, 2, 'POST reintenta sin columnas de auditoría');
  assert.equal('paid_by' in inserts[0].body, true, 'primer insert incluye auditoría');
  assert.equal('paid_by' in inserts[1].body, false, 'insert de fallback omite paid_by');
  assert.equal('recorded_by' in inserts[1].body, false, 'insert de fallback omite recorded_by');

  llamadas.length = 0;
  insertAttempts = 0;
  fallarAuditoria = false;
  fallarUsuarios = true;
  const warnOriginal = console.warn;
  console.warn = () => {};
  let usuarioError: Response;
  try {
    usuarioError = await POST(request(POST_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-user-id': 'user_1',
        'x-user-email': 'sully@mail.com',
      },
      body: JSON.stringify(bodyPago),
    }));
  } finally {
    console.warn = warnOriginal;
    fallarUsuarios = false;
  }
  assert.equal(usuarioError.status, 201, 'error al resolver usuario no bloquea el pago');
  const insertConError = llamadas.find((c) => c.url.includes('/rest/v1/supplier_payments') && c.method === 'POST');
  assert.ok(insertConError, 'POST inserta pago aunque falle la búsqueda de usuario');
  assert.equal(insertConError.body.recorded_by, 'sully@mail.com', 'fallback a x-user-email');

  console.log('purchase payments route OK');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
