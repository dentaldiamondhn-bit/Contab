type AuditHeaders = {
  userId?: string | null;
  email?: string | null;
};

type PaymentAudit = {
  paidBy: string;
  recordedBy: string;
  paymentDate: string;
};

function nombreUsuario(usuario: any): string {
  const nombre = typeof usuario?.first_name === 'string' ? usuario.first_name.trim() : '';
  const apellido = typeof usuario?.last_name === 'string' ? usuario.last_name.trim() : '';
  return [nombre, apellido].filter(Boolean).join(' ');
}

export function paidByRequerido(valor: unknown): boolean {
  return typeof valor === 'string' && valor.trim().length > 0;
}

export function resolveRecordedBy(headers: AuditHeaders, users: any[]): string {
  const userId = headers.userId?.trim() || '';
  const email = headers.email?.trim() || '';

  if (userId) {
    const usuario = users.find((fila) => fila?.auth_id === userId);
    if (usuario) {
      return nombreUsuario(usuario) || usuario.email || email || 'system';
    }
  }

  if (email) {
    return email;
  }

  return 'system';
}

export function applyAuditHeaders(headers: Headers, identity: AuditHeaders): void {
  const userId = identity.userId?.trim() || '';
  const email = identity.email?.trim() || '';
  if (userId) headers.set('x-user-id', userId);
  if (email) headers.set('x-user-email', email);
}

export function resolveRecordedByOrError(
  headers: AuditHeaders,
  users: any[],
  lookupError: { message?: string } | null | undefined
): { ok: true; recordedBy: string } {
  if (lookupError) {
    console.warn('No se pudo resolver el usuario que registra el pago:', lookupError.message || lookupError);
  }
  return { ok: true, recordedBy: resolveRecordedBy(headers, users) };
}

export function latestPaymentAudit(payments: any[]): PaymentAudit {
  const ordenados = [...payments].sort((a, b) => {
    const porCreado =
      new Date(b?.created_at || 0).getTime() - new Date(a?.created_at || 0).getTime();
    if (porCreado !== 0) return porCreado;
    return new Date(b?.payment_date || 0).getTime() - new Date(a?.payment_date || 0).getTime();
  });
  const pago = ordenados[0];

  return {
    paidBy: typeof pago?.paid_by === 'string' ? pago.paid_by : '',
    recordedBy: typeof pago?.recorded_by === 'string' ? pago.recorded_by : '',
    paymentDate: String(pago?.payment_date || pago?.created_at || '')
  };
}
