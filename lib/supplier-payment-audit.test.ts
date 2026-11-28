import assert from 'node:assert/strict';
import {
  applyAuditHeaders,
  latestPaymentAudit,
  paidByRequerido,
  resolveRecordedBy,
  resolveRecordedByOrError
} from './supplier-payment-audit';

assert.equal(paidByRequerido('  '), false, 'pagador vacío');
assert.equal(paidByRequerido(''), false, 'pagador ausente');
assert.equal(paidByRequerido('Banco Popular'), true, 'pagador válido');
assert.equal(paidByRequerido('Transferencia Banco Popular'), true, 'pagador con detalle');

const headers = new Headers();
applyAuditHeaders(headers, { userId: 'user_1', email: 'sully@mail.com' });
assert.equal(headers.get('x-user-id'), 'user_1', 'propagar x-user-id');
assert.equal(headers.get('x-user-email'), 'sully@mail.com', 'propagar x-user-email');

assert.equal(
  resolveRecordedBy(
    { userId: 'user_1', email: 'otro@mail.com' },
    [
      { auth_id: 'user_2', email: 'otro@mail.com', first_name: 'Otro', last_name: 'Usuario' },
      { auth_id: 'user_1', email: 'sully@mail.com', first_name: 'Sully', last_name: 'Chieza' }
    ]
  ),
  'Sully Chieza',
  'resolver por auth_id'
);
assert.equal(
  resolveRecordedBy(
    { userId: null, email: 'sully@mail.com' },
    [{ auth_id: 'user_1', email: 'sully@mail.com', first_name: 'Sully', last_name: 'Chieza' }]
  ),
  'sully@mail.com',
  'resolver por email devuelve el email del usuario'
);
assert.equal(resolveRecordedBy({}, []), 'system', 'sin identidad');

assert.deepEqual(latestPaymentAudit([]), { paidBy: '', recordedBy: '' }, 'sin pagos');
assert.deepEqual(
  latestPaymentAudit([
    { paid_by: 'Viejo', recorded_by: 'A', created_at: '2026-01-01', payment_date: '2026-01-01' },
    { paid_by: 'Banco', recorded_by: 'Sully Chieza', created_at: '2026-02-01', payment_date: '2026-02-01' }
  ]),
  { paidBy: 'Banco', recordedBy: 'Sully Chieza' },
  'pago más reciente por created_at'
);
assert.deepEqual(
  latestPaymentAudit([
    { paid_by: 'Temprano', recorded_by: 'A', created_at: '2026-02-01', payment_date: '2026-02-01' },
    { paid_by: 'Tarde', recorded_by: 'B', created_at: '2026-02-01', payment_date: '2026-02-02' }
  ]),
  { paidBy: 'Tarde', recordedBy: 'B' },
  'desempate por payment_date'
);
assert.deepEqual(
  latestPaymentAudit([{ created_at: '2026-02-01', amount: 100 }]),
  { paidBy: '', recordedBy: '' },
  'pago sin columnas nuevas'
);

assert.deepEqual(
  resolveRecordedByOrError(
    { userId: 'user_1', email: 'otro@mail.com' },
    [{ auth_id: 'user_1', email: 'sully@mail.com', first_name: 'Sully', last_name: 'Chieza' }],
    null
  ),
  { ok: true, recordedBy: 'Sully Chieza' },
  'resolución correcta de usuario'
);
assert.deepEqual(
  resolveRecordedByOrError({}, [], { message: 'RLS denegado' }),
  { ok: false, error: 'No se pudo resolver el usuario que registra el pago' },
  'error de consulta de usuario'
);

console.log('supplier payment audit OK');
