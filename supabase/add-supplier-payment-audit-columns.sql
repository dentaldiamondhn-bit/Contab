ALTER TABLE public.supplier_payments ADD COLUMN IF NOT EXISTS paid_by text;
ALTER TABLE public.supplier_payments ADD COLUMN IF NOT EXISTS recorded_by text;
