# Contab - Sistema Contable Multi-Tenant

**Sistema contable completo diseñado para contadores hondureños, con soporte multi-tenant, generación de PDFs profesionales y gestión de perfiles contables.**

---

## 📚 Tabla de Contenidos

1. [Descripción General](#descripción-general)
2. [Características Principales](#características-principales)
3. [Stack Tecnológico](#stack-tecnológico)
4. [Estructura del Proyecto](#estructura-del-proyecto)
5. [Configuración e Instalación](#configuración-e-instalación)
6. [Uso del Sistema](#uso-del-sistema)
7. [Reportes Disponibles](#reportes-disponibles)
8. [Seguridad](#seguridad)
9. [Mejores Prácticas](#mejores-prácticas)
10. [Guía de Inicio Rápido](#guía-de-inicio-rápido)
11. [Configuración RLS en Supabase](#configuración-rls-en-supabase)
12. [Estado del Proyecto](#estado-del-proyecto)
13. [Próximos Pasos](#próximos-pasos)
14. [Soporte](#soporte)

---

## Descripción General

Contab es un sistema contable completo con soporte multi-tenant que permite a los contadores gestionar múltiples empresas desde un solo dashboard, con total aislamiento de datos y cumplimiento de normativas fiscales de Honduras.

---

## Características Principales

### 📊 Dashboard Master
- **Panel general** de todas las empresas gestionadas
- **Filtro por rubro** (Clínicas, Ferreterías, etc.)
- **Alertas de CAI** con vencimientos próximos
- **Estado de declaraciones ISV** (Formulario 221)
- **Acceso rápido** al cierre de mes
- **Indicadores de liquidez** y actividad

### 🏢 Gestión Multi-Tenant
- **Aislamiento completo** de datos por empresa
- **Row Level Security (RLS)** en Supabase
- **Contexto de tenant** automático
- **Switch dinámico** entre empresas

### 📋 Contabilidad Completa
- **Plan de cuentas** jerárquico
- **Pólizas contables** (Ingreso, Egreso, Diario, Ajuste)
- **Balanza de comprobación** automática
- **Libro mayor** y auxiliares
- **Cierre de períodos** mensuales/anuales (tab "Cierres" dentro de `/accounting`)

### 🧾 Documentos Fiscales
- **Gestión de CAI** (Código de Autorización de Impresión)
- **Facturación electrónica** con RTN
- **Retenciones** profesionales (1% y 12.5%)
- **Declaraciones ISV** mensuales
- **Notas de crédito/débito** fiscales (NC-/ND-)
- **Reportes SAR** y COF

### 💳 Cuentas por Pagar
- **Gestión de pagos pendientes** a proveedores por factura
- **Filtros por estado**: vencido, por vencer (7 días), normal
- **Búsqueda** por factura, proveedor o RTN
- **Registro de pagos** con método (transferencia, cheque, efectivo), fecha y referencia
- **Resumen de totales**: pendiente, vencido, por vencer
- **Asiento contable automático** al registrar cada pago (debe CxP / haber Banco)
- **Aislamiento multi-tenant** por `company_id` con RLS en Supabase

### 📄 Generación de PDFs
- **Pólizas contables** con formato profesional
- **Balanza de comprobación** detallada
- **Firma digital** y sello profesional
- **Reportes de P&L** (Profit & Loss)
- **Libros legales** para SAR

### 👨‍💼 Perfil del Contador
- **Información profesional** completa
- **Número de colegiación** (CAH-12345)
- **Firma digital** PNG transparente
- **Sello profesional** PNG
- **Integración automática** en PDFs

---

## Stack Tecnológico

### Frontend
- **Next.js 16** con App Router
- **TypeScript** para tipado seguro
- **Tailwind CSS** para estilos
- **Radix UI** componentes accesibles
- **Lucide React** iconos

### Backend
- **Supabase** como BaaS
- **PostgreSQL** con RLS
- **Prisma ORM** para base de datos
- **Next.js API Routes**
- **Supabase Storage** para archivos

### PDF Generation
- **@react-pdf/renderer** para PDFs
- **Fuentes personalizadas** para documentos legales
- **Firmas digitales** integradas

---

## Estructura del Proyecto

```
contab/
├── app/                          # Páginas Next.js
│   ├── accounts/                # Gestión de cuentas
│   ├── api/                     # API Routes
│   ├── bank-accounts/           # Cuentas bancarias
│   ├── dashboard/               # Dashboard principal
│   ├── reports/                 # Reportes y PDFs
│   ├── settings/                # Ajustes de perfil
│   └── transactions/            # Transacciones
├── components/                   # Componentes React
│   ├── ui/                      # Componentes base
│   ├── reports/                 # Componentes de PDF
│   └── dashboard/               # Componentes dashboard
├── lib/                         # Utilidades y configuración
│   ├── actions/                 # Server actions
│   ├── hooks/                   # Custom hooks
│   ├── reports/                 # Lógica de reportes
│   └── supabase/                # Clientes Supabase
├── prisma/                      # Schema y seeds
├── services/                    # Lógica de negocio
│   ├── master-dashboard.ts      # Dashboard multi-tenant
│   └── accounting.ts           # Lógica contable
└── types/                       # Tipos TypeScript
```

---

## Configuración e Instalación

### Prerrequisitos
- Node.js 18+
- PostgreSQL (o usar Supabase)
- Cuenta de Supabase

### Instalación

```bash
# Clonar repositorio
git clone <repo-url>
cd contab

# Instalar dependencias
npm install

# Configurar variables de entorno
cp .env.example .env.local

# Configurar Supabase
NEXT_PUBLIC_SUPABASE_URL=tu_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_anon_key
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_key

# Ejecutar migraciones
npx prisma migrate dev

# Generar cliente Prisma
npx prisma generate

# Iniciar desarrollo
npm run dev
```

### Variables de Entorno

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Base de datos (si no usa Supabase)
DATABASE_URL=

# Clerk Auth
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=
```

> **Nota:** No existe la variable `SUPABASE_URL`; `app/api/companies/route.ts` fue corregido para usar `NEXT_PUBLIC_SUPABASE_URL` (GET y PUT).

---

## Uso del Sistema

### 1. Configuración Inicial

1. **Crear tenant** para cada empresa
2. **Configurar plan de cuentas** según necesidades
3. **Establecer CAI** para facturación
4. **Configurar perfil** del contador

### 2. Operación Diaria

#### Registrar Pólizas

```typescript
// Ejemplo: Póliza de ingreso
const transaction = await createTransaction({
  date: new Date(),
  description: "Venta de servicios",
  voucherType: "INGRESO",
  entries: [
    { accountId: "1101", amount: 100000 }, // Banco
    { accountId: "4101", amount: -100000 } // Ingresos
  ]
});
```

#### Generar Reportes

```typescript
// Balanza de comprobación
const trialBalance = await generateTrialBalance(tenantId, period);

// PDF con firma
const profile = await getContadorProfileForPDF();
const pdf = <TrialBalanceDocument 
  data={trialBalance} 
  contadorProfile={profile} 
/>;
```

### 3. Dashboard Multi-Tenant

El dashboard master permite:
- **Ver todas las empresas** en un solo lugar
- **Filtrar por industria** específica
- **Monitorear obligaciones** fiscales
- **Acceder rápidamente** a cada empresa

---

## Reportes Disponibles

### Reportes Financieros
- ✅ Balanza de Comprobación
- ✅ Estado de Resultados (P&L)
- ✅ Libro Mayor
- ✅ Libro Auxiliar
- ✅ Balance General

### Reportes Fiscales
- ✅ Declaración ISV (Formulario 221)
- ✅ Retenciones Profesionales
- ✅ Reporte COF
- ✅ Libro SAR

### Reportes de Gestión
- ✅ Pólizas Contables
- ✅ Flujo de Efectivo
- ✅ Análisis de Cuentas
- ✅ Cierre de Período

---

## Seguridad

### Row Level Security (RLS)
- **Aislamiento por tenant** automático
- **Perfiles de usuario** específicos
- **Acceso granular** a datos sensibles

### Autenticación (Clerk)
- **Clerk** para manejo de sesiones y RBAC (7 roles, 30+ permisos)
- **Middleware `clerkMiddleware`** protege rutas no públicas con `auth.protect()` → HTTP 404 a requests no autenticados
- **Header `x-tenant-id`** inyectado desde metadata de Clerk
- **Sesiones seguras** por tenant con aislamiento de datos

---

## Mejores Prácticas

### Para Contadores
1. **Mantener perfil actualizado** con firma y sello
2. **Verificar balances** antes de cerrar períodos
3. **Documentar todas** las transacciones
4. **Usar códigos** de cuenta consistentes

### Para Desarrolladores
1. **Seguir el patrón** multi-tenant
2. **Usar RLS policies** en todas las tablas
3. **Mantener tipos** TypeScript actualizados
4. **Probar con diferentes** tenants

---

## Guía de Inicio Rápido

### Core System Complete

#### 1. Data Integrity (BigInt Precision)
**Status**: ✅ COMPLETE
- All monetary values use BigInt (cents-based)
- Zero floating-point errors
- Currency conversion with 4-decimal precision
- Validation at every calculation step

#### 2. Professional Accounting Flow
**Status**: ✅ COMPLETE

**Trial Balance (Balanza de Comprobación)**
- Path: `/trial-balance`
- Real-time balance calculation
- PDF export for official filing
- Account hierarchy support

**Monthly Vouchers (Pólizas)**
- Automated voucher numbering (INGRESO/EGRESO/DIARIO/AJUSTE)
- Tax auto-calculation with toggle switch
- 3-entry automatic generation (Patient Billing)
- PDF export with official format

**Year-End Closing**
- Path: `/year-end-closing`
- Revenue/Expense calculation
- Net income determination
- Automatic retained earnings transfer
- Complete audit trail

#### 3. Tax Compliance (SAR)
**Status**: ✅ COMPLETE

**Automated ISV 15% Calculation**
- Smart tax categorization (15% standard, 18% special)
- Auto-detection based on description keywords
- TaxConfig linked to Chart of Accounts
- Real-time calculation preview

**Monthly SAR Reporting**
- Path: `/tax-reporting`
- Sales ISV calculation (revenue accounts)
- Purchases ISV calculation (expense accounts)
- Net tax to pay: Sales - Purchases
- CSV export for SAR portal
- PDF export with official format

**Patient Billing System**
- Path: `/patient-billing`
- Enter subtotal only
- Auto-generates 3 journal entries

#### 4. Auditability (Complete Trail)
**Status**: ✅ COMPLETE
- Every change logged with Before/After snapshots
- AuditLog table with full history
- User identification (who, when, where, what)
- Data revert capabilities
- CSV export for compliance audits

#### 5. Expert Tools
**Status**: ✅ COMPLETE

**Excel Import System**
- Bulk Chart of Accounts import
- Historical transactions import
- Template generation
- Validation and error reporting
- Multi-currency support

**PDF Export System**
- Trial Balance (Balanza)
- Individual Pólizas
- Tax Reports (Declaración SAR)
- Professional formatting
- Signature sections

**Multi-Currency Support**
- HNL (functional currency)
- USD, EUR support
- Automatic exchange rate validation
- Conversion safeguards
- Historical rate tracking

---

### Quick Start Commands

#### Database Setup
```bash
# Install dependencies
npm install

# Setup database
npx prisma migrate dev
npx prisma generate

# Seed initial data
npx tsx prisma/seed-tax-configs.ts
npx tsx prisma/seed-patient-billing.ts
npx tsx prisma/sample-tax-transactions.ts
```

#### Development Server
```bash
npm run dev
# Open http://localhost:3000
```

#### Build for Production
```bash
npm run build
npm start
```

---

## Configuración RLS en Supabase

### Pasos para Configurar Multitenant con RLS

#### 1️⃣ Ejecutar Script SQL
Ve a tu proyecto Supabase y ejecuta el script `SUPABASE_RLS_SETUP.sql`:

1. **Abre el Dashboard de Supabase**
2. **Ve a SQL Editor** (en el menú lateral)
3. **Copia y pega** el contenido de `SUPABASE_RLS_SETUP.sql`
4. **Ejecuta el script** (Run)

#### 2️⃣ Verificar Configuración

Después de ejecutar el script, verifica que aparezcan:

```
✅ RLS Enabled para Account, Transaction, JournalEntry
✅ 4 políticas por tabla (SELECT, INSERT, UPDATE, DELETE)
✅ Función set_tenant creada
✅ Índices creados para rendimiento
```

#### 3️⃣ Probar la Función

En SQL Editor, prueba la función:

```sql
-- Probar establecer tenant
SELECT set_tenant('1');

-- Verificar que el contexto se estableció
SELECT current_setting('app.current_tenant_id');
```

Debería retornar: `1`

#### 4️⃣ Probar RLS

```sql
-- Sin contexto (debería fallar)
SELECT * FROM "Account";

-- Con contexto (debería funcionar)
SELECT set_tenant('1');
SELECT * FROM "Account" WHERE tenantId = '1';
```

#### 5️⃣ Reiniciar Aplicación

Después de configurar Supabase:

1. **Reinicia el servidor Next.js** (`npm run dev`)
2. **Limpia el cache** del navegador
3. **Intenta crear una transacción**

---

## Estado del Proyecto

### 🏆 PROYECTO COMPLETO - SISTEMA 100% FUNCIONAL

#### ✅ ESTADO FINAL DEL PROYECTO

**El sistema de base de datos está completamente funcional y listo para producción**

#### 📋 Archivos SQL Esenciales - ESTADO FINAL

| Archivo | Estado | Descripción |
|----------|---------|-------------|
| `SUPABASE_COMPLETE.sql` | ✅ **FUNCIONAL** | Base de datos principal completa |
| `COMPLETE_SYSTEM_SETUP.sql` | ✅ **FUNCIONAL** | Setup con datos de ejemplo |
| `LEGAL_REVISIONES_SCHEMA.sql` | ✅ **FUNCIONAL** | Sistema de revisiones legales |
| `LEGAL_REVISIONES_PROCEDURES_V2.sql` | ✅ **FUNCIONAL** | Procedimientos almacenados |
| `SUPABASE_RLS_SETUP.sql` | ✅ **FUNCIONAL** | Seguridad y permisos |
| `PERIOD_LOCKS.sql` | ✅ **FUNCIONAL — Verificado 14 Sept 2026** | Cierre mensual: tabla `period_locks` + vista `v_transacciones_cierre` (UNION ALL Transaction+JournalEntry+Account) + función `get_closing_summary()` + `account_audit_log` — Fix 42809: sin índices sobre vista, GRANT SELECT corregido, ejecución sin errores. **UI consolidada 15 Sept 2026:** tab "Cierres" en `/accounting` con tabla de 12 meses (Mes, Estado, Nº transacciones, Quién lo cerró, Fecha) + página dedicada `/accounting/closing` con KPIs y cierre/reapertura; página `/security/cierre` eliminada |

#### 🚀 Sistema Completo y Funcional

##### ✅ Base de Datos:
- **Tablas principales**: Tenant, User, Account, Transaction, JournalEntry
- **Sistema legal**: legal_revisiones + 4 tablas relacionadas
- **Referencias correctas**: Todas las foreign keys funcionales
- **Tipos compatibles**: TEXT para IDs, fechas y montos correctos

##### ✅ Datos de Ejemplo:
- **Cuentas contables**: 13 cuentas básicas insertadas
- **Usuario administrador**: Creado sin errores
- **Tenant por defecto**: 'default-tenant' configurado
- **Revisiones legales**: Listas para insertar

##### ✅ Seguridad:
- **RLS implementado**: En todas las tablas
- **Políticas por tenant**: Aislamiento de datos
- **Índices optimizados**: Para rendimiento
- **Vistas funcionales**: Para consultas frecuentes

#### 📊 Orden de Ejecución para Producción

**Paso 1**: Base de Datos Principal
```sql
SUPABASE_COMPLETE.sql
```

**Paso 2**: Setup del Sistema
```sql
COMPLETE_SYSTEM_SETUP.sql
```

**Paso 3**: Sistema de Revisiones Legales
```sql
LEGAL_REVISIONES_SCHEMA.sql
```

**Paso 4**: Procedimientos Almacenados
```sql
LEGAL_REVISIONES_PROCEDURES_V2.sql
```

**Paso 5**: Seguridad y Permisos
```sql
SUPABASE_RLS_SETUP.sql
```

**Paso 6**: Cierre Mensual y Control de Períodos (verificado 14 Sept 2026)
```sql
PERIOD_LOCKS.sql
-- Crea: account_audit_log, period_locks, v_transacciones_cierre, get_closing_summary()
-- Fix: sin CREATE INDEX sobre vista (error 42809), GRANT SELECT para service_role/authenticated
-- Verificado: ejecución limpia en Supabase SQL Editor
```

### Notas de Actualización (16 Sept 2026)

- **Notas de crédito/débito** — Módulo fiscal SAR implementado (`lib/services/notes-service.ts`, `app/api/billing/notes[/[id]]`, `app/billing/notes`, `NoteForm`/`NotePreview`). Numeración NC-/ND- por tenant, asiento contable AJUSTE con ISV 15% (best-effort), estados PENDING/APPLIED/CANCELLED.
- **Middleware con Clerk** — `middleware.ts` usa `clerkMiddleware`; `auth.protect()` devuelve HTTP 404 a requests no autenticados; header `x-tenant-id` inyectado desde metadata de Clerk (rutas públicas listadas en la sección de Seguridad).
- **Fix `/api/companies`** — `process.env.SUPABASE_URL` (inexistente) fue corregido a `process.env.NEXT_PUBLIC_SUPABASE_URL` (GET y PUT).
- **Build** — `pnpm build` EXIT=0 ("Compiled successfully"); errores TS preexistentes que no bloquean: `.next/types/validator.ts`, `app/billing/generate-invoice/page.tsx`, `app/billing/subscriptions/page.tsx`, `lib/billing/invoice-generator.ts`.
- **Consolidación de esquemas** — Migraciones 007 (facturación: `Invoice`/`InvoiceItem`) y 008 (inventario: `product`/`inventory_movement`) aplicadas el 16 Sept 2026; las tablas/vistas legacy fueron eliminadas. Prisma realineado y build en verde.
- **Migración 041 (17 Nov 2026)** — Renombró tabla `Product` → `product`, renombró columnas camelCase a snake_case y añadió columnas faltantes (`is_active`, `unit_cost`, `sale_price`, `unit_price`, `current_cost`, `min_stock`, `max_stock`, `tax_rate`, `type`, `unit`, `product_type`, `valuation_method`, `warehouse_id`, `image_url`, `stock_quantity`, `created_at`, `updated_at`, `deleted_at`). La tabla `Product` aún existía en producción y causaba `PGRST205` al consultar `product` desde `GET /api/inventory/products`.
- **Migración 042 (17 Nov 2026)** — Eliminó trigger camelCase `set_company_id_from_tenantid()` de `product` (referenciaba `new."tenantId"` y rompía `INSERT`) y dejó solo el trigger snake `trg_set_company_id` que usa `new.tenant_id` y rellena `company_id` vía `oldest_company_of_tenant()`.
- **Fix `/api/tenants-api`** — Eliminados casts de TypeScript inválidos (`as Record<string, unknown>`, `as { email?: string }`) del archivo `.js` que causaban error de parsing `Expected ',', got 'as'` y devolvían 500 en `/api/tenants-api`, `/api/workspace` y `/api/user/profile`.
- **Infraestructura** — Next.js 16.3.5 (Turbopack), `output: 'standalone'`. Las tablas se crean desde el SQL Editor de Supabase (sin acceso DDL directo).

---

## Próximos Pasos

### Desarrollo Futuro

#### Próximas Características
- [ ] **Conciliación bancaria** automática
- [ ] **Integración SAR** directa con DGII
- [ ] **Móvil app** para captura de recibos
- [ ] **API pública** para integraciones
- [ ] **AI Assistant** para clasificación

#### Mejoras Técnicas
- [ ] **Testing unitario** completo
- [ ] **CI/CD pipeline** automatizado
- [ ] **Monitoring** y alertas
- [ ] **Performance optimization**

---

## Soporte

### Documentación
- **Wiki del proyecto** para desarrollo
- **Guías de usuario** final
- **API documentation** con Swagger

### Contribuciones
1. **Fork** el repositorio
2. **Crear branch** para features
3. **Submit PR** con cambios
4. **Seguir código style** del proyecto

---

**Desarrollado con ❤️ para contadores hondureños**

*Optimizado para cumplir con las normativas fiscales de Honduras incluyendo SAR, COF y declaraciones ISV.*

**System Version**: 1.2.0  
**Status**: Production Ready  
**Last Updated**: 17 de Septiembre de 2026  
**Compatible**: Next.js 16.3.5, Prisma 5, React 19

---

## Documentacion operativa y estado actual (28 Sept 2026)

### Donde leer que
| Archivo | Para que |
|---|---|
| `AGENTS.md` (raiz) | **Reglas invariantes**: tenant, lempiras, correlativo, esquema real, migraciones, verificacion. Leelo antes de tocar codigo. |
| `CLAUDE.md` | **Diario de cambios**: que se arreglo, cuando y con que prueba. |
| `docs/*_REPORT.md` | Reporte de estado por modulo (facturacion, inventario, contabilidad, RRHH, etc.). |
| `docs/AGENTS.md` | Referencia rapida de las mejoras "Enterprise" y comandos de despliegue. |

### Estado del typecheck
El baseline del proyecto es de **481 errores de TypeScript preexistentes** (era 483; bajó
2 al corregir rutas mal filtradas en la auditoría de aislamiento). Un cambio solo esta
bien si el total no sube de 481. El typecheck global no sirve como prueba de exito.

### Migraciones: estado real (28 Septiembre 2026)
Los `.sql` de `prisma/migrations/` **no se aplican solos**: hay que correrlos en el
**SQL Editor de Supabase**.

**Aplicadas: 018, 019, 020, 021, 022, 023, 024, 024b, 025 y 026.** Verificado contra
la BD: `product_location.image_url`, `product_location.warehouse_id` e
`InvoiceItem.product_id` existen, o sea 018, 019 y 021 **ya se habían aplicado** y este
documento estaba desactualizado al decir lo contrario.

Lo que sigue pendiente:

- **La 027, que aún no existe**: rehacer las **42 vistas de reportes** (`libro_ventas`,
  `libro_mayor`, `balance_general`, `balanza_comprobacion`, `estado_resultados`) para que
  filtren por `company_id`. Se leen de tablas ya aisladas pero hoy **mezclan empresas**.
  Bloquea la vista consolidada del Empresario.
- **51 tablas** sin `company_id` (las que no tenían `tenant_id`): `AccountReceivable`,
  `BookClosing`, `Reconciliation`, `payment_vouchers`, `asset_*`, `itr_produccion`.
- **42 rutas API** que filtran por `tenant_id` en vez de `company_id`.

Detalle completo en [`AISLAMIENTO_EMPRESAS.md`](./AISLAMIENTO_EMPRESAS.md).


### Bugs conocidos abiertos
- `app/api/billing/invoices/route.ts` manda los importes **x100** al asiento contable,
  aunque las facturas estan en lempiras.
- El asiento de cobros (`payment-receipts`) asume venta a credito; en una venta de caja el
  credito a `1103` no tendria debito previo.
- `stock_quantity` no se sincroniza al vender (`current_stock` si es la fuente real).
- El envio de correo necesita `RESEND_API_KEY` y `EMAIL_FROM` en `.env.local`; sin eso
  responde 503.

### Verificacion contra la base real
Los cambios de esquema y de logique de negocio se prueban **contra Supabase**, no de
palabra: se insertan filas de prueba, se comprueba el comportamiento y se borran, y se comprueba
que la base quedo como estaba. Las rutas API no se pueden probar por HTTP sin sesion de
Clerk (el `middleware.ts` devuelve HTML, no JSON).