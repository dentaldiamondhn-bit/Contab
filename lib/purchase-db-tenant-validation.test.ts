import assert from 'node:assert/strict';
import 'tsconfig-paths/register';
import { idsDeEstaEmpresa } from './purchase-db';

const empresa = { tenantId: 'tenant-activa', companyId: 'empresa-activa' };

function fakeSupabase(rows: Array<Record<string, unknown>>, validColumns: string[]) {
  const filtros: Array<[string, unknown]> = [];
  const query: any = {
    select() {
      return query;
    },
    eq(columna: string, valor: unknown) {
      filtros.push([columna, valor]);
      return query;
    },
    in(columna: string, valores: unknown[]) {
      filtros.push([columna, valores]);
      return query;
    },
    then(resolve: (result: unknown) => unknown) {
      const columnaInvalida = filtros.some(([columna]) => !validColumns.includes(columna));
      if (columnaInvalida) {
        return resolve({ data: [], error: { message: 'columna inexistente' } });
      }
      let filtradas = rows;
      for (const [columna, valor] of filtros) {
        if (columna === 'id') continue;
        if (Array.isArray(valor)) {
          filtradas = filtradas.filter((fila) => valor.includes(fila[columna]));
        } else {
          filtradas = filtradas.filter((fila) => fila[columna] === valor);
        }
      }
      return resolve({ data: filtradas, error: null });
    },
  };
  return { from: () => query };
}

async function main() {
  const supabase = fakeSupabase(
    [
      { id: 'supplier-activa', companyId: 'empresa-activa', company_id: null },
      { id: 'supplier-ajena', companyId: 'empresa-ajena', company_id: null },
    ],
    ['id', 'companyId']
  );

  const propios = await idsDeEstaEmpresa(
    supabase as never,
    empresa,
    'Supplier',
    ['supplier-activa', 'supplier-ajena']
  );

  assert.deepEqual([...propios], ['supplier-activa'], 'Supplier debe validarse por companyId');
  console.log('purchase-db Supplier tenant validation OK');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
