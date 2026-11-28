import assert from 'node:assert/strict';
import { supplierDisplayName } from './purchase-display';

assert.equal(
  supplierDisplayName({ supplier_name: 'Dicosa', supplier: null }),
  'Dicosa',
  'supplier_name guardado en la compra'
);
assert.equal(
  supplierDisplayName({ supplier_name: '', supplier: { name: 'Proveedor embebido' } }),
  'Proveedor embebido',
  'nombre del supplier embebido'
);
assert.equal(supplierDisplayName({ supplier_name: '', supplier: null }), 'N/A', 'fallback');

console.log('purchase supplier display OK');
