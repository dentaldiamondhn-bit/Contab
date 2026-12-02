-- Add updated_at column to supplier_payments
ALTER TABLE "supplier_payments" 
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- Verify
SELECT column_name, data_type, column_default
FROM information_schema.columns 
WHERE table_name = 'supplier_payments' AND table_schema = 'public'
AND column_name = 'updated_at';