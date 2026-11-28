import assert from 'node:assert/strict';
import 'tsconfig-paths/register';
import { purchaseInsertDe, purchaseItemInsertDe, purchaseRecomputeDe, purchaseUpdateDe, transformPurchase } from './purchase-db';

const empresa = { tenantId: 'tenant-1', companyId: 'company-1' };
const ahora = '2026-11-27T12:00:00.000Z';

const fila = purchaseInsertDe(
  {
    supplier_id: 'supplier-1',
    supplier_name: 'Proveedor',
    invoice_number: 'F-001',
    cai: 'CAI-001',
    invoice_date: '2026-11-27',
    subtotal: 1000,
    tax_rate: 15,
    tax_amount: 150,
    total: 1150,
    purchase_type: 'expense',
    expense_category: 'administrative',
    document_url: 'https://example.test/factura.pdf',
    is_credit: true,
    due_date: '2026-12-27',
  },
  empresa,
  { total: 1150, isCredit: true, ahora }
);

assert.deepEqual(fila, {
  supplier_id: 'supplier-1',
  supplier_name: 'Proveedor',
  invoice_number: 'F-001',
  invoice_date: '2026-11-27',
  purchase_date: '2026-11-27',
  net_amount: 1000,
  tax_amount: 150,
  total_amount: 1150,
  status: 'PENDING',
  amount_paid: 0,
  balance_due: 1150,
  due_date: '2026-12-27',
  notes: JSON.stringify({
    cai: 'CAI-001',
    tax_rate: 15,
    purchase_type: 'expense',
    expense_category: 'administrative',
    document_url: 'https://example.test/factura.pdf',
    is_credit: true,
  }),
  tenant_id: 'tenant-1',
  company_id: 'company-1',
  created_at: ahora,
  updated_at: ahora,
});

console.log('purchase insert schema mapping OK');

const filaContado: any = purchaseInsertDe(
  {
    supplier_id: 'supplier-1',
    invoice_number: 'F-002',
    invoice_date: '2026-11-27',
    subtotal: 1000,
    tax_amount: 150,
    total: 1150,
    is_credit: false,
  },
  empresa,
  { total: 1150, isCredit: false, ahora }
);
assert.equal(filaContado.status, 'PAID');
assert.equal(filaContado.amount_paid, 1150);
assert.equal(filaContado.balance_due, 0);

console.log('purchase cash insert schema mapping OK');

const transformada = transformPurchase({
  id: 'purchase-1',
  company_id: 'company-1',
  supplier_id: 'supplier-1',
  supplier_name: 'Proveedor',
  invoice_number: 'F-001',
  invoice_date: '2026-11-27',
  net_amount: 1000,
  tax_amount: 150,
  total_amount: 1150,
  status: 'PAID',
  due_date: null,
  notes: JSON.stringify({
    cai: 'CAI-001',
    tax_rate: 15,
    purchase_type: 'expense',
    expense_category: 'administrative',
    document_url: 'https://example.test/factura.pdf',
    is_credit: false,
  }),
  items: [
    {
      id: 'item-1',
      product_id: 'product-1',
      discount_percent: 10,
      unit_factor: 2,
    },
  ],
});

assert.equal(transformada.subtotal, 1000, 'subtotal desde net_amount');
assert.equal(transformada.total, 1150, 'total desde total_amount');
assert.equal(transformada.amount_paid, 1150, 'paid derivado de PAID');
assert.equal(transformada.balance_due, 0, 'balance derivado de PAID');
assert.equal(transformada.status, 'PAID', 'status normalizado');
assert.equal(transformada.cai, 'CAI-001', 'cai desde notes');
assert.equal(transformada.tax_rate, 15, 'tax_rate desde notes');
assert.equal(transformada.purchase_type, 'expense', 'purchase_type desde notes');
assert.equal(transformada.expense_category, 'administrative', 'expense_category desde notes');
assert.equal(transformada.document_url, 'https://example.test/factura.pdf', 'document_url desde notes');
assert.equal(transformada.is_credit, false, 'is_credit desde notes');
assert.equal(transformada.supplier_name, 'Proveedor', 'supplier_name');
assert.equal(transformada.companyId, 'company-1', 'companyId_from_company_id');
assert.equal(transformada.items[0].discount_percentage, 10, 'discount_percentage desde discount_percent');
assert.equal(transformada.items[0].package_quantity, 2, 'package_quantity desde unit_factor');

console.log('purchase transform schema mapping OK');

const item = purchaseItemInsertDe(
  {
    product_id: 'product-1',
    product_code: 'PROD-1',
    product_name: 'Producto',
    description: 'Descripción',
    quantity: 2,
    package_quantity: 2,
    unit_price: 100,
    discount_percentage: 10,
    discount_amount: 20,
    subtotal: 180,
    tax_amount: 27,
    total: 207,
  },
  'purchase-1',
  empresa,
  { taxRate: 15, ahora }
);

assert.deepEqual(item, {
  purchase_order_id: 'purchase-1',
  product_id: 'product-1',
  product_code: 'PROD-1',
  product_name: 'Producto',
  description: 'Descripción',
  quantity: 2,
  unit_price: 100,
  discount_percent: 10,
  discount_amount: 20,
  subtotal: 180,
  tax_rate: 15,
  tax_amount: 27,
  total: 207,
  unit: 'Unidad',
  unit_factor: 2,
  tenant_id: 'tenant-1',
  company_id: 'company-1',
  created_at: ahora,
});

console.log('purchase item schema mapping OK');

const updates = purchaseUpdateDe(
  {
    invoice_number: 'F-002',
    cai: 'CAI-002',
    subtotal: 2000,
    tax_rate: 18,
    tax_amount: 360,
    total: 2360,
    purchase_type: 'expense',
    expense_category: 'administrative',
    document_url: 'https://example.test/nueva.pdf',
    is_credit: true,
    due_date: '2026-12-31',
  },
  { cai: 'anterior', tax_rate: 15, extra: 'conservar' },
  { ahora }
);

assert.deepEqual(updates, {
  invoice_number: 'F-002',
  net_amount: 2000,
  tax_amount: 360,
  total_amount: 2360,
  status: 'PENDING',
  due_date: '2026-12-31',
  notes: JSON.stringify({
    cai: 'CAI-002',
    tax_rate: 18,
    purchase_type: 'expense',
    expense_category: 'administrative',
    document_url: 'https://example.test/nueva.pdf',
    is_credit: true,
    extra: 'conservar',
  }),
  updated_at: ahora,
});

console.log('purchase update schema mapping OK');

assert.deepEqual(purchaseRecomputeDe(1150, 1150, false, ahora), { status: 'PAID', amount_paid: 1150, balance_due: 0, updated_at: ahora });
assert.deepEqual(purchaseRecomputeDe(500, 1150, true, ahora), { status: 'PARTIAL', amount_paid: 500, balance_due: 650, updated_at: ahora });
assert.deepEqual(purchaseRecomputeDe(0, 1150, true, ahora), { status: 'PENDING', amount_paid: 0, balance_due: 1150, updated_at: ahora });
assert.deepEqual(purchaseRecomputeDe(0, 1150, false, ahora), { status: 'PAID', amount_paid: 1150, balance_due: 0, updated_at: ahora });
assert.deepEqual(purchaseRecomputeDe(500, 1150, false, ahora), { status: 'PAID', amount_paid: 1150, balance_due: 0, updated_at: ahora });
assert.deepEqual(purchaseRecomputeDe(0, 0, false, ahora), { status: 'PAID', amount_paid: 0, balance_due: 0, updated_at: ahora });

console.log('purchase recompute schema mapping OK');
