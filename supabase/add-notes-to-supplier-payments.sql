-- Add notes column to supplier_payments
ALTER TABLE "supplier_payments" 
ADD COLUMN IF NOT EXISTS notes TEXT;

-- Verify
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'supplier_payments' AND table_schema = 'public'
AND column_name = 'notes';