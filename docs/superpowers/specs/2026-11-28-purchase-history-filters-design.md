# Filtros del Historial de Compras

## Intent

El usuario necesita filtrar el `Historial de Compras` de una empresa por fecha, tipo, estado de pago y proveedor, además de la búsqueda libre actual. Hoy la pantalla solo filtra en cliente por número de factura o nombre del proveedor, y `GET /api/purchases` ya acepta `supplierId` y `search` pero no expone los demás criterios.

## Goals

- Filtrar compras en servidor por:
  - proveedor,
  - rango de fechas sobre `invoice_date`,
  - tipo `Crédito`/`Contado`,
  - estado de pago `Pagada`/`Parcial`/`Pendiente`.
- Mantener la búsqueda libre por número de factura o proveedor.
- Mostrar los filtros en una barra sobre la tabla, con un botón `Limpiar`.
- Recargar el listado cuando cambian los filtros.
- Mantener el aislamiento por empresa que ya hace `contextoDeEmpresa`.

## Non-goals

- No agregar filtros de CAI, monto, items ni número de factura independiente.
- No cambiar `Facturas Emitidas`, `Facturas Recibidas`, cuentas por pagar ni el listado de admin.
- No modificar el esquema de Supabase ni las reglas de `createPurchase`/`updatePurchase`.
- No alterar cómo se calcula `status`, `amount_paid` o `balance_due`.

## Constraints

- La empresa se resuelve en servidor; la UI no debe depender de `?companyId`.
- `is_credit` no es columna física: se deriva en `transformPurchase` desde `notes.is_credit`, con fallback a `status !== 'PAID'`.
- El estado que ve el usuario se deriva de saldo, no solo de `status`:
  - `balance_due <= 0` → `Pagada`
  - `0 < balance_due < total` → `Parcial`
  - `balance_due >= total` → `Pendiente`
- `supplierId` ya funciona en `fetchPurchases`; `search` ya se aplica sobre datos transformados.
- Next 16 en este repo: cualquier código de ruta/página debe seguir las guías locales de `node_modules/next/dist/docs/`.
- `npm run lint` está roto de forma preexistente porque `next lint` fue removido; verificar con los scripts `lib/*.test.ts`, `tsc` y `git diff --check`.

## Approaches

1. **Filtrar solo en cliente**, sobre las compras ya cargadas. Es el cambio más pequeño, pero descarga todas las compras y deja la regla de estado repetida en la página.
2. **Filtrar en servidor (elegido)**: ampliar `GET /api/purchases` y `fetchPurchases`, y que la página envíe los criterios como query params. Escala mejor, centraliza el cálculo de estado donde ya están los pagos agregados, y reutiliza el `supplierId` existente.
3. **Enfoque mixto**: proveedor/fecha/tipo en servidor y estado en cliente. Tiene menos cambios de API, pero parte la lógica y obliga a cargar los mismos datos; se descarta.

Se elige la opción 2. El costo es tocar API, helper de filtros, página y tests.

## How

- `GET /api/purchases` aceptará:
  - `supplierId`: UUID del proveedor.
  - `search`: texto libre existente.
  - `startDate` / `endDate`: fechas `YYYY-MM-DD`, rango inclusivo.
  - `is_credit`: `true` o `false`.
  - `paymentStatus`: `PAID`, `PARTIAL` o `PENDING`.
  - Valores inválidos/enumeraciones desconocidas responderán `400` en vez de filtrar silenciosamente distinto.
- `PurchaseFilters` se ampliará con esos campos. `fetchPurchases` aplicará proveedor y fecha en la consulta Supabase, y aplicará búsqueda, tipo y estado sobre filas ya transformadas. El filtro de estado usará la misma regla que el badge de la tabla.
- La página tendrá estados para los cinco filtros y construirá la URL con `URLSearchParams`. La búsqueda seguirá siendo server-side con un debounce corto; se eliminará el `.filter` local duplicado.
- La barra quedará así:

  ```text
  [Buscar...] [Proveedor ▾] [Desde] [Hasta] [Tipo ▾] [Estado ▾] [Limpiar]
  ```

- `Limpiar` dejará todos los filtros vacíos y recargará el historial completo.
- Después de crear, editar, eliminar o registrar pagos, la recarga conservará los filtros activos.
- Las tarjetas resumen seguirán calculándose sobre el conjunto actualmente cargado, igual que hoy; por tanto reflejarán el conjunto filtrado. Esta es una decisión de implementación, no un requisito del usuario.

## Decisions taken by the builder

- Rango de fechas con dos inputs `date`, no selector de mes/año, porque el usuario pidió “fecha” sin precisar granularidad y el listado ya ordena por `invoice_date`.
- Nombres de parámetro alineados con el modelo: `is_credit` y `paymentStatus` en mayúsculas.
- Sin paginación: el listado actual no la tiene y agregarla cambiaría demasiado el alcance.

## Testing

- Tests unitarios para el predicado de filtros: proveedor, rango inclusivo, tipo, estado y combinación de varios filtros.
- Test de ruta para parseo de query params y rechazo `400` de valores inválidos.
- Verificación final con loop de `lib/*.test.ts`, `git diff --check` y `tsc --noEmit`, comparando `tsc` contra el baseline del worktree.

## Left to the builder

- Convertir esto en un plan con tasks pequeñas, empezando por tests fallidos del helper y de la ruta.
- Ejecutar el plan, revisar el diff y no hacer push/merge sin autorización.
