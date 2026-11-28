import assert from 'node:assert/strict';
import { payableForPurchasePayment } from './supplier-payment-payable';

const payable = payableForPurchasePayment(
  {
    id: 'purchase_1',
    company_id: 'company_1',
    tenant_id: 'tenant_1',
    total_amount: 100,
    status: 'PENDING',
    notes: '{}',
  },
  [
    { purchase_id: 'purchase_1', company_id: 'company_1', tenant_id: 'tenant_1', amount: 2500 },
    { purchase_id: 'purchase_2', company_id: 'company_1', tenant_id: 'tenant_1', amount: 9000 },
    { purchase_id: 'purchase_1', company_id: 'company_1', tenant_id: 'tenant_1', amount: 1000 },
  ]
);

assert.ok(payable, 'purchase existe como cuenta por pagar');
assert.equal(payable.total, 10000, 'total de la compra');
assert.equal(payable.amountPaid, 3500, 'pagos acumulados de la compra');
assert.equal(payable.balanceDue, 6500, 'saldo pendiente de la compra');

console.log('supplier payment payable OK');
