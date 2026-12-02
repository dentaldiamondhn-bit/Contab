-- Create employees table
-- Used by HR module and PaymentManager for "Pagado por" dropdown

CREATE TABLE IF NOT EXISTS employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  company_id TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  identity_number TEXT,
  position TEXT,
  department TEXT,
  status TEXT DEFAULT 'active',
  hire_date DATE,
  phone TEXT,
  email TEXT,
  address TEXT,
  civil_status TEXT,
  contract_type TEXT,
  supervisor UUID REFERENCES employees(id) ON DELETE SET NULL,
  reports_to UUID REFERENCES employees(id) ON DELETE SET NULL,
  role TEXT DEFAULT 'empleado',
  schedule_id UUID, -- FK to work_schedules (table may not exist yet)
  modality TEXT,
  education_level TEXT,
  university TEXT,
  degree TEXT,
  languages TEXT,
  certifications TEXT,
  other_skills TEXT,
  doc_identity TEXT,
  doc_contract TEXT,
  photo TEXT,
  cv TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_employees_tenant ON employees (tenant_id);
CREATE INDEX IF NOT EXISTS idx_employees_company ON employees (company_id);
CREATE INDEX IF NOT EXISTS idx_employees_identity ON employees (identity_number);
CREATE INDEX IF NOT EXISTS idx_employees_status ON employees (status);

-- RLS
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;

-- Policy: Service role full access
CREATE POLICY "Service role full access" ON employees
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Policy: Tenants can view their own employees
CREATE POLICY "Tenants can view own employees" ON employees
  FOR SELECT USING (tenant_id = (SELECT "tenantId" FROM "User" WHERE authid = auth.uid()::TEXT));

-- Policy: Tenants can insert their own employees
CREATE POLICY "Tenants can insert own employees" ON employees
  FOR INSERT WITH CHECK (tenant_id = (SELECT "tenantId" FROM "User" WHERE authid = auth.uid()::TEXT));

-- Policy: Tenants can update their own employees
CREATE POLICY "Tenants can update own employees" ON employees
  FOR UPDATE USING (tenant_id = (SELECT "tenantId" FROM "User" WHERE authid = auth.uid()::TEXT))
  WITH CHECK (tenant_id = (SELECT "tenantId" FROM "User" WHERE authid = auth.uid()::TEXT));

-- Policy: Tenants can delete their own employees
CREATE POLICY "Tenants can delete own employees" ON employees
  FOR DELETE USING (tenant_id = (SELECT "tenantId" FROM "User" WHERE authid = auth.uid()::TEXT));

-- Grant permissions
GRANT ALL ON employees TO service_role;
GRANT SELECT ON employees TO authenticated;