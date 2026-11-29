import assert from 'node:assert/strict';
import {
  filtrarCompras,
  parametrosDeFiltrosDeCompras,
  parsearFiltrosDeCompras,
} from './purchase-filters';

const compras = [
  { id: 'c1', invoice_date: '2026-11-30', invoice_number: 'FAC-1', supplier_name: 'Proveedor Uno', supplier_id: 's1', total: 100, balance_due: 0, is_credit: false },
  { id: 'c2', invoice_date: '2026-11-01T10:00:00.000Z', invoice_number: 'FAC-2', supplier_name: 'Proveedor Dos', supplier_id: 's2', total: 100, balance_due: 40, is_credit: true },
  { id: 'c3', invoice_date: '2026-12-01', invoice_number: 'FAC-3', supplier_name: 'Proveedor Uno', supplier_id: 's1', total: 100, balance_due: 100, is_credit: true },
];

assert.deepEqual(
  parsearFiltrosDeCompras(new URLSearchParams('startDate=2026-11-01&endDate=2026-11-30&is_credit=false&paymentStatus=PAID&supplierId=s1&search=abc')),
  { ok: true, filtros: { startDate: '2026-11-01', endDate: '2026-11-30', is_credit: false, paymentStatus: 'PAID', supplierId: 's1', search: 'abc' } }
);
assert.equal(parsearFiltrosDeCompras(new URLSearchParams('paymentStatus=PAGADA')).ok, false, 'estado inválido se rechaza');
assert.equal(parsearFiltrosDeCompras(new URLSearchParams('is_credit=1')).ok, false, 'is_credit inválido se rechaza');
assert.equal(parsearFiltrosDeCompras(new URLSearchParams('startDate=2026-02-30')).ok, false, 'fecha inexistente se rechaza');
assert.equal(parsearFiltrosDeCompras(new URLSearchParams('startDate=2026-11-30&endDate=2026-11-01')).ok, false, 'rango invertido se rechaza');

const params = parametrosDeFiltrosDeCompras({ supplierId: 's1', endDate: '2026-11-30', paymentStatus: 'PAID', search: '' });
assert.equal(params.get('supplierId'), 's1');
assert.equal(params.get('endDate'), '2026-11-30');
assert.equal(params.get('paymentStatus'), 'PAID');
assert.equal(params.has('search'), false, 'búsqueda vacía se omite');
assert.equal(params.has('companyId'), false, 'la empresa nunca viaja en la query');

assert.deepEqual(filtrarCompras(compras, { endDate: '2026-11-30' }).map((c) => c.id), ['c1', 'c2'], 'endDate es inclusivo');
assert.deepEqual(filtrarCompras(compras, { paymentStatus: 'PARTIAL' }).map((c) => c.id), ['c2'], 'estado se deriva del saldo');
assert.deepEqual(filtrarCompras(compras, { is_credit: false }).map((c) => c.id), ['c1'], 'tipo usa is_credit transformado');
assert.deepEqual(filtrarCompras(compras, { supplierId: 's1', search: 'fac-1' }).map((c) => c.id), ['c1'], 'filtros se combinan');

console.log('purchase filters OK');
