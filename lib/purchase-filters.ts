export type EstadoDePagoCompra = 'PAID' | 'PARTIAL' | 'PENDING';

export interface FiltrosDeCompras {
  supplierId?: string;
  search?: string;
  startDate?: string;
  endDate?: string;
  is_credit?: boolean;
  paymentStatus?: EstadoDePagoCompra;
}

export type ResultadoFiltrosDeCompras =
  | { ok: true; filtros: FiltrosDeCompras }
  | { ok: false; error: string };

export interface RegistroCompraFiltrable {
  invoice_date: string;
  invoice_number?: string;
  supplier_name?: string;
  supplier_id?: string;
  is_credit?: boolean;
  total?: number;
  balance_due?: number;
  status?: string;
}

function esFechaValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const fecha = new Date(`${valor}T00:00:00.000Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
}

function estadoDePago(compra: RegistroCompraFiltrable): EstadoDePagoCompra {
  const total = Number(compra.total) || 0;
  const balance =
    compra.balance_due === null || compra.balance_due === undefined
      ? compra.status === 'PAID'
        ? 0
        : total
      : Number(compra.balance_due);

  if (balance <= 0) return 'PAID';
  if (balance < total) return 'PARTIAL';
  return 'PENDING';
}

export function parsearFiltrosDeCompras(params: URLSearchParams): ResultadoFiltrosDeCompras {
  const filtros: FiltrosDeCompras = {};

  const supplierId = params.get('supplierId')?.trim();
  if (supplierId) filtros.supplierId = supplierId;

  const search = params.get('search')?.trim();
  if (search) filtros.search = search;

  const startDate = params.get('startDate')?.trim();
  if (startDate) {
    if (!esFechaValida(startDate)) {
      return { ok: false, error: 'startDate debe tener formato YYYY-MM-DD' };
    }
    filtros.startDate = startDate;
  }

  const endDate = params.get('endDate')?.trim();
  if (endDate) {
    if (!esFechaValida(endDate)) {
      return { ok: false, error: 'endDate debe tener formato YYYY-MM-DD' };
    }
    filtros.endDate = endDate;
  }

  if (filtros.startDate && filtros.endDate && filtros.endDate < filtros.startDate) {
    return { ok: false, error: 'endDate no puede ser menor que startDate' };
  }

  const isCredit = params.get('is_credit')?.trim();
  if (isCredit) {
    if (isCredit === 'true') filtros.is_credit = true;
    else if (isCredit === 'false') filtros.is_credit = false;
    else return { ok: false, error: 'is_credit debe ser true o false' };
  }

  const paymentStatus = params.get('paymentStatus')?.trim();
  if (paymentStatus) {
    if (paymentStatus === 'PAID' || paymentStatus === 'PARTIAL' || paymentStatus === 'PENDING') {
      filtros.paymentStatus = paymentStatus;
    } else {
      return { ok: false, error: 'paymentStatus debe ser PAID, PARTIAL o PENDING' };
    }
  }

  return { ok: true, filtros };
}

export function parametrosDeFiltrosDeCompras(filtros: FiltrosDeCompras): URLSearchParams {
  const params = new URLSearchParams();

  if (filtros.supplierId) params.set('supplierId', filtros.supplierId);
  if (filtros.search?.trim()) params.set('search', filtros.search.trim());
  if (filtros.startDate) params.set('startDate', filtros.startDate);
  if (filtros.endDate) params.set('endDate', filtros.endDate);
  if (filtros.is_credit !== undefined) params.set('is_credit', String(filtros.is_credit));
  if (filtros.paymentStatus) params.set('paymentStatus', filtros.paymentStatus);

  return params;
}

export function filtrarCompras<T extends RegistroCompraFiltrable>(
  compras: T[],
  filtros: FiltrosDeCompras
): T[] {
  return compras.filter((compra) => {
    if (filtros.supplierId && compra.supplier_id !== filtros.supplierId) return false;

    const fecha = String(compra.invoice_date || '').slice(0, 10);
    if (filtros.startDate && fecha < filtros.startDate) return false;
    if (filtros.endDate && fecha > filtros.endDate) return false;

    if (filtros.is_credit !== undefined && compra.is_credit !== filtros.is_credit) return false;
    if (filtros.paymentStatus && estadoDePago(compra) !== filtros.paymentStatus) return false;

    if (filtros.search) {
      const termino = filtros.search.toLowerCase();
      const factura = String(compra.invoice_number || '').toLowerCase();
      const proveedor = String(compra.supplier_name || '').toLowerCase();
      if (!factura.includes(termino) && !proveedor.includes(termino)) return false;
    }

    return true;
  });
}
