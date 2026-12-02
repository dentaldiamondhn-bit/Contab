-- Add is_reconciled column to supplier_payments
ALTER TABLE "supplier_payments" 
ADD COLUMN IF NOT EXISTS is_reconciled BOOLEAN NOT NULL DEFAULT false;

-- Verify
SELECT column_name, data_type, column_default
FROM information_schema.columns 
WHERE table_name = 'supplier_payments' AND table_schema = 'public'
AND column_name = 'is_reconciled';