# Pagos a proveedores: pagador y usuario que registró

## Intento
Mostrar en Cuentas por Pagar dos datos para cada factura con pagos: quién pagó externamente y qué usuario de la app registró el pago.

## Alcance
- Agregar un campo “Pagado por” al modal de registro de pago.
- Guardar `paid_by` y `recorded_by` en `supplier_payments`.
- Resolver `recorded_by` desde `users` usando `auth_id = x-user-id`, con fallback a `x-user-email` o `system`.
- Mostrar ambos datos en la tabla de Cuentas por Pagar, debajo del proveedor, usando el pago más reciente.
- Si no hay pagos, no mostrar la línea.

## No incluido
- Migrar pagos anteriores: no existe información histórica para inferirlos; quedarán sin datos.
- Cambiar el flujo contable de asientos o transacciones.
- Editar pagos ya registrados.

## Restricciones
- `supplier_payments` hoy no tiene columnas de usuario/pagador.
- El middleware ya envía `x-user-id` y `x-user-email`; se usará solo para auditoría, no como autorización.
- La migración SQL debe ejecutarse en Supabase antes de que el guardado funcione.
- Si hay varios pagos parciales, se mostrará el más reciente.

## Enfoques considerados
1. **Columnas nuevas (elegido):** agregar `paid_by` y `recorded_by` a `supplier_payments`, capturarlos en el POST y mostrarlos desde la API. Es consultable y auditable; requiere migración y deja vacíos los pagos antiguos.
2. **Reutilizar `reference_number`:** guardar texto combinado sin migración. Rápido, pero no estructurado y difícil de mostrar con precisión.
3. **Resolver el usuario actual al leer:** sin columnas, pero muestra información incorrecta si consulta otro usuario; descartado.

## Implementación prevista
- Migración: `supabase/add-supplier-payment-audit-columns.sql` con `paid_by text` y `recorded_by text`.
- API `POST /api/supplier-payments`: leer headers, resolver nombre en `users`, insertar ambos campos.
- API `GET /api/accounts-payable`: traer pagos con ambos campos y exponerlos en la respuesta agregada.
- UI `app/companies/[id]/accounts-payable/page.tsx`: input “Pagado por” en el modal y línea de detalle en la tabla.
- Pruebas: helper de mapeo de pagos para resolver nombre y elegir el pago más reciente.

## Pendiente para el constructor
- Aplicar la migración en Supabase.
- Evidenciar con tests y `tsc` contra el baseline existente.
