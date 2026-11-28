# Cash purchases paid status — design

## Intent
Las compras al contado deben quedar registradas y mostrarse como pagadas. Hoy se crean con `status = PAID`, pero `amount_paid = 0` y `balance_due = total`, por lo que el badge “Estado Pago” muestra Pendiente y los reportes siguen contando saldo.

## Goals
- Tratar `is_credit = false` como pago completo en el modelo de compras.
- Guardar `amount_paid = total_amount`, `balance_due = 0` y `status = PAID` para compras al contado nuevas y existentes.
- Mantener sin cambios el cálculo de compras a crédito a partir de `supplier_payments`.

## Non-goals
- No crear filas artificiales en `supplier_payments` para compras al contado.
- No modificar asientos contables ni el flujo de pagos a crédito.

## Constraints
- `Purchase.total_amount` está en unidades; `supplier_payments.amount` está en centavos.
- `is_credit` vive en `notes` JSON; la tabla `Purchase` no tiene columna física `is_credit`.
- Las columnas `amount_paid` y `balance_due` ya existen en Supabase.

## Approaches
1. Dato consistente (elegido): ajustar `purchaseRecomputeDe()` para que una compra al contado siempre quede pagada y backfillear las compras actuales. Corrige BD, badge, dashboards y cuentas por pagar desde la misma fuente.
2. Solo visual: pasar `is_credit` al badge y mostrar “Pagada” para contado. Más pequeño, pero deja saldo pendiente falso en BD y reportes.
3. Ambos: dato consistente más guardia visual. Seguro, pero duplica la corrección para un mismo caso.

## Implementation
- Cambiar `purchaseRecomputeDe(paid, total, isCredit)` para que, cuando `isCredit` sea falso, devuelva `status = PAID`, `amount_paid = total` y `balance_due = 0`; conservar la lógica actual para crédito.
- Actualizar el test existente que hoy espera `PARTIAL` para contado sin pagos, y agregar cobertura para contado con un pago parcial heredado.
- Backfillear en Supabase las compras con `notes.is_credit = false`: `amount_paid = total_amount`, `balance_due = 0`, `status = PAID`.
- No tocar el badge: una vez corregido el dato, `getPaymentStatusBadge()` mostrará “Pagada”.

## Verification
- Test de `purchaseRecomputeDe`: contado sin pagos y contado con pago parcial heredado deben quedar `PAID` con saldo cero; crédito mantiene `PENDING`/`PARTIAL`/`PAID` según pagos.
- Correr todos los scripts de test del repo y `tsc --noEmit --incremental false`, comparando contra el baseline de 365 errores.
- Consultar vía REST la compra `00052029384`: debe quedar con `total_amount = 500`, `amount_paid = 500`, `balance_due = 0`, `status = PAID`.
