import { supplierDisplayName } from './purchase-display';

function notasDe(purchase: any): any {
  if (purchase?.notes && typeof purchase.notes === 'object') return purchase.notes;
  if (typeof purchase?.notes !== 'string' || purchase.notes.trim() === '') return {};
  try {
    return JSON.parse(purchase.notes);
  } catch {
    return {};
  }
}

function numero(valor: any): number {
  return Number(valor ?? 0) || 0;
}

export function buildPurchaseInvoicePreview(purchase: any) {
  const notas = notasDe(purchase);
  const paymentAudit = purchase?.paymentAudit || {};
  const items = Array.isArray(purchase?.items) ? purchase.items : [];

  const subtotal = numero(
    purchase?.net_amount ??
      purchase?.subtotal ??
      items.reduce((sum: number, item: any) => sum + numero(item.subtotal), 0)
  );
  const taxAmount = numero(
    purchase?.tax_amount ?? items.reduce((sum: number, item: any) => sum + numero(item.tax_amount), 0)
  );
  const total = numero(purchase?.total_amount ?? purchase?.total ?? subtotal + taxAmount);

  const lineas = items.map((item: any) => {
    const cantidad = numero(item.quantity);
    const precioUnitario = numero(item.unit_price ?? item.unitPrice);
    const subtotalLinea = numero(item.subtotal ?? cantidad * precioUnitario);
    const impuesto = numero(item.tax_amount ?? item.taxAmount);

    return {
      description: String(item.description || item.product_name || item.productName || item.name || ''),
      quantity: cantidad,
      unitPrice: precioUnitario,
      subtotal: subtotalLinea,
      taxAmount: impuesto,
      total: numero(item.total ?? item.total_cost ?? item.line_total ?? subtotalLinea + impuesto),
    };
  });

  if (lineas.length === 0 && total > 0) {
    lineas.push({
      description: 'Factura',
      quantity: 1,
      unitPrice: total,
      subtotal,
      taxAmount,
      total,
    });
  }

  return {
    invoiceNumber: String(purchase?.invoice_number || ''),
    invoiceDate: String(purchase?.invoice_date || purchase?.purchase_date || ''),
    supplierName: supplierDisplayName(purchase),
    supplierRtn: String(purchase?.supplier_rtn || notas.supplier_rtn || ''),
    cai: String(purchase?.cai || notas.cai || ''),
    status: String(purchase?.status || ''),
    documentUrl: String(purchase?.document_url || notas.document_url || ''),
    paymentDate: String(paymentAudit.paymentDate || ''),
    paidBy: String(paymentAudit.paidBy || ''),
    recordedBy: String(paymentAudit.recordedBy || ''),
    taxRate: numero(notas.tax_rate ?? purchase?.tax_rate),
    items: lineas,
    subtotal,
    taxAmount,
    total,
  };
}
