# Compras: pago marcado como pagado y auditoría en la vista previa

## Intento
Cuando se registre un pago desde la página de Compras, la compra debe quedar en estado `PAID` y la vista previa de la factura debe mostrar la fecha del pago y quién lo realizó.

## Alcance
- El modal “Gestionar pagos” capturará `payment_date` y `paid_by`.
- Los pagos de Compras se guardarán en `public.supplier_payments`, la única tabla de pagos que existe en la BD real.
- `recomputePurchase()` sumará `supplier_payments` para actualizar `amount_paid`, `balance_due` y `status`.
- `purchaseRecomputeDe()` ya marca `PAID` cuando `balance <= 0`; se reutilizará sin cambiar esa regla.
- `GET /api/purchases` adjuntará a cada compra la auditoría del pago más reciente.
- `buildPurchaseInvoicePreview()` expondrá `paymentDate`, `paidBy` y `recordedBy`.
- La vista previa mostrará:
  - `Fecha de pago`: fecha del pago más reciente.
  - `Pagado por`: pagador externo capturado en el modal.
  - `Registrado por`: usuario de la app que registró el pago.

## No incluido
- Migrar pagos históricos sin información de pagador/usuario.
- Cambiar el flujo contable de asientos o transacciones.
- Borrar o reemplazar la página de Cuentas por Pagar.
- Mostrar auditoría en impresión/PDF fuera del modal de vista previa.

## Restricciones
- La tabla `SupplierPayment` no existe en el schema real: las consultas actuales de `recomputePurchase()` y `/api/purchases/payments` fallan o no devuelven pagos.
- `supplier_payments` sí existe y ya es usada por Cuentas por Pagar.
- `paid_by` y `recorded_by` aún no existen en `supplier_payments` en la BD real; el código actual tiene fallback para permitir pagos sin esas columnas, pero la auditoría no persistirá hasta aplicar `supabase/add-supplier-payment-audit-columns.sql`.
- El middleware ya propaga `x-user-id` y `x-user-email`; se usarán para resolver `recorded_by` desde `users`, con fallback a email o `system`.
- Los montos de `Purchase.total_amount` están en unidades; los pagos se almacenan en centavos, como en el flujo actual de Cuentas por Pagar.

## Enfoques considerados
1. **Extender `SupplierPayment` (descartado):** era la opción inicial, pero la tabla no existe en la BD real. Obligaría a crearla y a migrar los pagos que ya están en `supplier_payments`.
2. **Unificar Compras a `supplier_payments` (elegido):** cambiar el modal y `recomputePurchase()` para usar la tabla existente. Evita dos fuentes de verdad y hace que los pagos de Cuentas por Pagar también actualicen el estado de Compras.
3. **Solo reflejar pagos de Cuentas por Pagar (descartado):** no permitiría registrar desde Compras el pagador ni la fecha con el mismo flujo del usuario.

## Implementación prevista
- `components/purchases/PaymentManager.tsx`: agregar campos “Fecha de pago” y “Pagado por *”; enviarlos en POST/PUT; mostrar esos datos en el historial.
- `app/api/purchases/payments/route.ts`: reemplazar `SupplierPayment` por `supplier_payments`; resolver `recorded_by` con los helpers de auditoría; mantener validación de empresa; llamar a `recomputePurchase()` después de crear/editar/borrar pagos.
- `lib/purchase-db.ts`: `recomputePurchase()` sumará pagos de `supplier_payments`; `fetchPurchases()` adjuntará `paymentAudit` del pago más reciente.
- `lib/supplier-payment-audit.ts`: reutilizar `latestPaymentAudit()` y `resolveRecordedByOrError()`; extraer solo lo necesario si el pago más reciente debe incluir `payment_date`.
- `lib/purchase-invoice-preview.ts`: agregar `paymentDate`, `paidBy` y `recordedBy` al objeto de vista previa.
- `app/companies/[id]/purchases/page.tsx`: mostrar las tres líneas nuevas en el modal de vista previa.
- Pruebas: Redux no aplica; se usarán los scripts `ts-node` existentes para helper de pagos, mapping de compras, vista previa y rutas.

## Pendiente para el constructor
- Aplicar la migración de columnas de auditoría en Supabase para que `Pagado por` y `Registrado por` persistan.
- Ejecutar tests y `tsc` contra el baseline actual de 365 errores; no introducir errores nuevos.
