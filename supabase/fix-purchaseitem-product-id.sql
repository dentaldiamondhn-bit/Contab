-- Fix: PurchaseItem.product_id should be TEXT to match product.id (TEXT)
-- Current error: invalid input syntax for type uuid: "prod-006"

ALTER TABLE "PurchaseItem" ALTER COLUMN product_id TYPE text;

-- Verify
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'PurchaseItem' AND table_schema = 'public';