import { buildPurchaseInvoicePreview } from './purchase-invoice-preview';
import { latestPaymentAudit } from './supplier-payment-audit';

function notasDe(purchase: any): any {
  if (purchase?.notes && typeof purchase.notes === 'object') return purchase.notes;
  if (typeof purchase?.notes !== 'string' || purchase.notes.trim() === '') return {};
  try {
    return JSON.parse(purchase.notes);
  } catch {
    return {};
  }
}

function esCredito(purchase: any, notas: any): boolean {
  if (purchase?.is_credit !== undefined && purchase?.is_credit !== null) {
    return Boolean(purchase.is_credit);
  }
  if (notas.is_credit !== undefined && notas.is_credit !== null) {
    return Boolean(notas.is_credit);
  }
  return Boolean(purchase?.due_date || purchase?.payment_terms);
}

export function buildAccountsPayable(purchases: any[], payments: any[], suppliers: any[] = [], items: any[] = []): any[] {
  const pagosPorCompra = new Map<string, number>();
  const pagosDetallePorCompra = new Map<string, any[]>();
  for (const pago of payments || []) {
    if (!pago?.purchase_id) continue;
    const actual = pagosPorCompra.get(pago.purchase_id) || 0;
    pagosPorCompra.set(pago.purchase_id, actual + Number(pago.amount || 0));
    const detalles = pagosDetallePorCompra.get(pago.purchase_id) || [];
    detalles.push(pago);
    pagosDetallePorCompra.set(pago.purchase_id, detalles);
  }

  const proveedoresPorId = new Map<string, any>();
  for (const proveedor of suppliers || []) {
    if (proveedor?.id) proveedoresPorId.set(proveedor.id, proveedor);
  }

  const itemsPorCompra = new Map<string, any[]>();
  for (const item of items || []) {
    const purchaseId = item?.purchase_order_id || item?.purchase_id;
    if (!purchaseId) continue;
    const actuales = itemsPorCompra.get(purchaseId) || [];
    actuales.push(item);
    itemsPorCompra.set(purchaseId, actuales);
  }

  return (purchases || [])
    .map((purchase: any) => {
      const notas = notasDe(purchase);
      const estado = String(purchase?.status || '').toLowerCase();
      const proveedor = proveedoresPorId.get(purchase?.supplier_id) || {};
      const total = Math.round(Number(purchase?.total_amount ?? purchase?.total ?? 0) * 100);
      const amountPaid = pagosPorCompra.get(purchase?.id) || 0;
      const balanceDue = Math.max(0, total - amountPaid);

      return {
        purchase_id: purchase?.id || '',
        invoice_number: purchase?.invoice_number || '',
        invoice_date: purchase?.invoice_date || '',
        due_date: purchase?.due_date || purchase?.invoice_date || purchase?.purchase_date || '',
        total,
        amount_paid: amountPaid,
        balance_due: balanceDue,
        status: balanceDue <= 0 ? 'completed' : amountPaid > 0 ? 'partial' : 'pending',
        paymentAudit: latestPaymentAudit(pagosDetallePorCompra.get(purchase?.id) || []),
        supplier_id: purchase?.supplier_id || '',
        supplier_name: purchase?.supplier_name || proveedor.name || 'Desconocido',
        supplier_rtn: purchase?.supplier_rtn || proveedor.rtn || '',
        company_id: purchase?.company_id || '',
        tenant_id: purchase?.tenant_id || purchase?.tenantId || '',
        invoicePreview: buildPurchaseInvoicePreview({
          ...purchase,
          items: itemsPorCompra.get(purchase?.id) || [],
        }),
        _incluir:
          esCredito(purchase, notas) &&
          !['paid', 'completed', 'canceled', 'cancelled'].includes(estado) &&
          balanceDue > 0,
      };
    })
    .filter((payable: any) => payable._incluir)
    .map(({ _incluir, ...payable }: any) => payable)
    .sort((a: any, b: any) => String(a.due_date).localeCompare(String(b.due_date)));
}
