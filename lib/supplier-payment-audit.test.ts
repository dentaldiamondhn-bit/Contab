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

assert.deepEqual(
  latestPaymentAudit([]),
  { paidBy: '', recordedBy: '', paymentDate: '' },
  'sin pagos'
);
assert.deepEqual(
  latestPaymentAudit([
    { paid_by: 'Viejo', recorded_by: 'A', created_at: '2026-01-01', payment_date: '2026-01-01' },
    { paid_by: 'Banco', recorded_by: 'Sully Chieza', created_at: '2026-02-01', payment_date: '2026-02-01' }
  ]),
  { paidBy: 'Banco', recordedBy: 'Sully Chieza', paymentDate: '2026-02-01' },
  'pago más reciente por created_at'
);
assert.deepEqual(
  latestPaymentAudit([
    { paid_by: 'Temprano', recorded_by: 'A', created_at: '2026-02-01', payment_date: '2026-02-01' },
    { paid_by: 'Tarde', recorded_by: 'B', created_at: '2026-02-01', payment_date: '2026-02-02' }
  ]),
  { paidBy: 'Tarde', recordedBy: 'B', paymentDate: '2026-02-02' },
  'desempate por payment_date'
);
assert.deepEqual(
  latestPaymentAudit([{ created_at: '2026-02-01', amount: 100 }]),
  { paidBy: '', recordedBy: '', paymentDate: '2026-02-01' },
  'pago sin columnas nuevas'
);

const auditoriaReciente = latestPaymentAudit([
  {
    created_at: '2026-11-27T10:00:00.000Z',
    payment_date: '2026-11-27',
    paid_by: 'Efectivo',
    recorded_by: 'Otro Usuario'
  },
  {
    created_at: '2026-11-28T10:00:00.000Z',
    payment_date: '2026-11-28',
    paid_by: 'Banco Popular',
    recorded_by: 'Sully Chieza'
  }
]);
assert.equal(auditoriaReciente.paidBy, 'Banco Popular', 'pagador del pago reciente');
assert.equal(auditoriaReciente.recordedBy, 'Sully Chieza', 'registrador del pago reciente');
assert.equal(auditoriaReciente.paymentDate, '2026-11-28', 'fecha del pago reciente');
assert.equal(latestPaymentAudit([]).paymentDate, '', 'sin pagos: fecha vacía');

assert.deepEqual(
  resolveRecordedByOrError(
    { userId: 'user_1', email: 'otro@mail.com' },
    [{ auth_id: 'user_1', email: 'sully@mail.com', first_name: 'Sully', last_name: 'Chieza' }],
    null
  ),
  { ok: true, recordedBy: 'Sully Chieza' },
  'resolución correcta de usuario'
);
const warnOriginal = console.warn;
console.warn = () => {};
try {
  assert.deepEqual(
    resolveRecordedByOrError({ userId: 'user_1', email: 'sully@mail.com' }, [], { message: 'RLS denegado' }),
    { ok: true, recordedBy: 'sully@mail.com' },
    'error de consulta de usuario usa x-user-email'
  );
  assert.deepEqual(
    resolveRecordedByOrError({}, [], { message: 'RLS denegado' }),
    { ok: true, recordedBy: 'system' },
    'error de consulta sin identidad usa system'
  );
} finally {
  console.warn = warnOriginal;
}

console.log('supplier payment audit OK');
