import assert from 'node:assert/strict';
import { buildPurchaseInvoicePreview } from './purchase-invoice-preview';

const preview = buildPurchaseInvoicePreview({
  invoice_number: '001129293847752',
  invoice_date: '2026-11-28',
  supplier_name: 'Dicosa',
  supplier_id: 'prov-1',
  net_amount: 43,
  tax_amount: 7,
  total_amount: 50,
  status: 'PENDING',
  notes: JSON.stringify({
    cai: 'A1B2C3-D4E5F6-G7H8I9-J0K1L2-M3N4O5-P6',
    document_url: 'https://example.com/factura.pdf',
    tax_rate: 15,
  }),
  items: [
    {
      product_name: 'Aceite',
      description: 'Aceite 1L',
      quantity: 2,
      unit_price: 20,
      subtotal: 40,
      tax_amount: 6,
      total: 46,
    },
  ],
});

assert.equal(preview.invoiceNumber, '001129293847752');
assert.equal(preview.supplierName, 'Dicosa');
assert.equal(preview.cai, 'A1B2C3-D4E5F6-G7H8I9-J0K1L2-M3N4O5-P6');
assert.equal(preview.documentUrl, 'https://example.com/factura.pdf');
assert.equal(preview.items.length, 1);
assert.equal(preview.items[0].description, 'Aceite 1L');
assert.equal(preview.subtotal, 43);
assert.equal(preview.taxAmount, 7);
assert.equal(preview.total, 50);

const sinAdjunto = buildPurchaseInvoicePreview({
  invoice_number: 'F-2',
  supplier: { name: 'Proveedor embebido' },
  total: 100,
  items: [{ product_name: 'Servicio', quantity: 1, unit_price: 100, total_cost: 100 }],
});
assert.equal(sinAdjunto.supplierName, 'Proveedor embebido');
assert.equal(sinAdjunto.documentUrl, '');
assert.equal(sinAdjunto.total, 100);
assert.equal(sinAdjunto.items[0].total, 100);

const sinItems = buildPurchaseInvoicePreview({
  invoice_number: 'F-3',
  supplier_name: 'Sin artículos',
  net_amount: 43,
  tax_amount: 7,
  total_amount: 50,
  notes: '{}',
});
assert.equal(sinItems.items.length, 1, 'línea de respaldo cuando no hay artículos guardados');
assert.equal(sinItems.items[0].description, 'Factura');
assert.equal(sinItems.items[0].subtotal, 43);
assert.equal(sinItems.items[0].taxAmount, 7);
assert.equal(sinItems.items[0].total, 50);

const conAuditoria = buildPurchaseInvoicePreview({
  invoice_number: 'F-4',
  supplier_name: 'Proveedor con auditoría',
  total: 10,
  paymentAudit: {
    paymentDate: '2026-11-28',
    paidBy: 'Banco Popular',
    recordedBy: 'Sully Chieza',
  },
}) as any;
assert.equal(conAuditoria.paymentDate, '2026-11-28');
assert.equal(conAuditoria.paidBy, 'Banco Popular');
assert.equal(conAuditoria.recordedBy, 'Sully Chieza');

const sinAuditoria = buildPurchaseInvoicePreview({
  invoice_number: 'F-5',
  supplier_name: 'Proveedor sin auditoría',
  total: 10,
}) as any;
assert.equal(sinAuditoria.paymentDate, '');
assert.equal(sinAuditoria.paidBy, '');
assert.equal(sinAuditoria.recordedBy, '');

console.log('purchase invoice preview OK');
