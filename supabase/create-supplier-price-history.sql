-- Create supplier_price_history table
-- Used to track supplier price history for purchase items
-- Supplier.id is TEXT, so supplier_id must be TEXT

CREATE TABLE IF NOT EXISTS "supplier_price_history" (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       TEXT NOT NULL,
  company_id      TEXT NOT NULL,
  supplier_id     TEXT NOT NULL REFERENCES "Supplier"(id) ON DELETE CASCADE,
  product_id      TEXT REFERENCES product(id) ON DELETE SET NULL,
  price           BIGINT NOT NULL DEFAULT 0,
  currency        TEXT NOT NULL DEFAULT 'HNL',
  effective_date  TIMESTAMPTZ NOT NULL DEFAULT now(),
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_supplier_price_history_tenant ON "supplier_price_history" (tenant_id);
CREATE INDEX IF NOT EXISTS idx_supplier_price_history_company ON "supplier_price_history" (company_id);
CREATE INDEX IF NOT EXISTS idx_supplier_price_history_supplier ON "supplier_price_history" (supplier_id);
CREATE INDEX IF NOT EXISTS idx_supplier_price_history_product ON "supplier_price_history" (product_id);
CREATE INDEX IF NOT EXISTS idx_supplier_price_history_effective_date ON "supplier_price_history" (effective_date);

-- RLS
ALTER TABLE "supplier_price_history" ENABLE ROW LEVEL SECURITY;

-- Policy: Tenants can view their own price history (using tenantId from User table)
CREATE POLICY "Tenants can view own supplier price history" ON "supplier_price_history"
  FOR SELECT USING (tenant_id = (SELECT "tenantId" FROM "User" WHERE authid = auth.uid()::TEXT));

-- Policy: Tenants can insert their own price history
CREATE POLICY "Tenants can insert own supplier price history" ON "supplier_price_history"
  FOR INSERT WITH CHECK (tenant_id = (SELECT "tenantId" FROM "User" WHERE authid = auth.uid()::TEXT));

-- Policy: Tenants can update their own price history
CREATE POLICY "Tenants can update own supplier price history" ON "supplier_price_history"
  FOR UPDATE USING (tenant_id = (SELECT "tenantId" FROM "User" WHERE authid = auth.uid()::TEXT))
  WITH CHECK (tenant_id = (SELECT "tenantId" FROM "User" WHERE authid = auth.uid()::TEXT));

-- Policy: Tenants can delete their own price history
CREATE POLICY "Tenants can delete own supplier price history" ON "supplier_price_history"
  FOR DELETE USING (tenant_id = (SELECT "tenantId" FROM "User" WHERE authid = auth.uid()::TEXT));

-- Grant permissions
GRANT ALL ON "supplier_price_history" TO service_role;
GRANT SELECT ON "supplier_price_history" TO authenticated;