import assert from 'node:assert/strict';

const Module: any = require('node:module');
const path = require('node:path');
const originalLoad = Module._load;
const originalResolveFilename = Module._resolveFilename;
let filtrosCapturados: any = null;

Module._resolveFilename = function (request: string, parent: any, ...rest: any[]) {
  const mapped = request.startsWith('@/')
    ? path.join(__dirname, '..', request.slice(2))
    : request;
  return originalResolveFilename.call(this, mapped, parent, ...rest);
};

Module._load = function (request: string, parent: any, isMain: boolean) {
  if (request === '@/lib/purchase-db') {
    return {
      exigirEmpresa: (empresa: any) => empresa,
      fetchPurchases: async (_supabase: any, _empresa: any, filtros: any) => {
        filtrosCapturados = filtros;
        return { data: [], error: null };
      },
    };
  }
  if (request === '@/lib/tenant-resolver') {
    return {
      contextoDeEmpresa: async () => ({ tenantId: 't1', companyId: 'c1' }),
      respuestaDeErrorDeEmpresa: () => null,
    };
  }
  if (request === '@/lib/supabase/server-lazy') {
    return { getSupabaseServer: () => ({}) };
  }
  return originalLoad.call(this, request, parent, isMain);
};

const { GET } = require('../app/api/purchases/route');

async function run() {
  const valida = await GET(new Request('http://localhost/api/purchases?supplierId=s1&startDate=2026-11-01&endDate=2026-11-30&is_credit=false&paymentStatus=PAID&search=abc'));
  assert.equal(valida.status, 200);
  assert.deepEqual(filtrosCapturados, {
    supplierId: 's1', startDate: '2026-11-01', endDate: '2026-11-30',
    is_credit: false, paymentStatus: 'PAID', search: 'abc',
  });

  const invalida = await GET(new Request('http://localhost/api/purchases?paymentStatus=PAGADA'));
  assert.equal(invalida.status, 400);
  assert.deepEqual(await invalida.json(), { error: 'paymentStatus debe ser PAID, PARTIAL o PENDING' });

  console.log('purchase filters route OK');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
