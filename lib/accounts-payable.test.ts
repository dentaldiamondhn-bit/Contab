import assert from 'node:assert/strict';
import { buildAccountsPayable } from './accounts-payable';

const payables = buildAccountsPayable(
  [
    {
      id: 'compra-1',
      company_id: 'c1-test1',
      supplier_id: 'prov-1',
      supplier_name: 'Dicosa',
      invoice_number: 'F-001',
      invoice_date: '2026-11-28',
      due_date: '2026-12-05',
      total_amount: 50,
      status: 'PENDING',
      notes: JSON.stringify({ is_credit: true }),
    },
    {
      id: 'compra-2',
      company_id: 'c1-test1',
      supplier_id: 'prov-1',
      supplier_name: 'Dicosa',
      invoice_number: 'F-002',
      invoice_date: '2026-11-28',
      total_amount: 90,
      status: 'PAID',
      notes: JSON.stringify({ is_credit: true }),
    },
    {
      id: 'compra-3',
      company_id: 'c1-test1',
      supplier_id: 'prov-2',
      supplier_name: '',
      invoice_number: 'F-003',
      invoice_date: '2026-11-20',
      due_date: '2026-11-25',
      total_amount: 100,
      status: 'PARTIAL',
      notes: JSON.stringify({ is_credit: true }),
    },
  ],
  [
    {
      purchase_id: 'compra-3',
      amount: 2500,
      paid_by: 'Banco Popular',
      recorded_by: 'Sully Chieza',
      created_at: '2026-11-27'
    }
  ],
  [
    { id: 'prov-1', name: 'Dicosa', rtn: 'RTN-1' },
    { id: 'prov-2', name: 'Lubricantes SA', rtn: 'RTN-2' },
  ],
  [
    { purchase_order_id: 'compra-1', product_name: 'Aceite', quantity: 1, unit_price: 50, total: 50 },
  ]
);

assert.equal(payables.length, 2, 'solo compras pendientes/parciales a crédito');
assert.deepEqual(
  payables.map((p: any) => p.purchase_id),
  ['compra-3', 'compra-1'],
  'ordenadas por fecha de vencimiento'
);
assert.equal(payables[0].supplier_name, 'Lubricantes SA', 'nombre del proveedor');
assert.equal(payables[0].supplier_rtn, 'RTN-2', 'RTN del proveedor');
assert.equal(payables[0].total, 10000, 'total convertido a centavos');
assert.equal(payables[0].amount_paid, 2500, 'pagos acumulados');
assert.equal(payables[0].balance_due, 7500, 'saldo pendiente');
assert.equal(payables[0].paymentAudit.paidBy, 'Banco Popular', 'pagador del último pago');
assert.equal(payables[0].paymentAudit.recordedBy, 'Sully Chieza', 'usuario que registró el último pago');
assert.equal(payables[1].supplier_name, 'Dicosa', 'nombre guardado en la compra');
assert.equal(payables[1].total, 5000, 'total convertido a centavos');
assert.equal(payables[1].balance_due, 5000, 'saldo completo sin pagos');
assert.deepEqual(
  payables[1].paymentAudit,
  { paidBy: '', recordedBy: '', paymentDate: '' },
  'sin pagos'
);
assert.equal(payables[1].invoicePreview.invoiceNumber, 'F-001');
assert.equal(payables[1].invoicePreview.items[0].description, 'Aceite');
assert.equal(payables[1].invoicePreview.total, 50);

console.log('accounts payable mapping OK');
