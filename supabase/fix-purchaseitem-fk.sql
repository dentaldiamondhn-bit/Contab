-- Fix: PurchaseItem.purchase_order_id should be UUID to match Purchase.id

-- 1. Drop existing FK if exists
ALTER TABLE "PurchaseItem" DROP CONSTRAINT IF EXISTS "PurchaseItem_purchase_order_id_fkey";

-- 2. Change purchase_order_id to UUID
ALTER TABLE "PurchaseItem" ALTER COLUMN purchase_order_id TYPE uuid USING purchase_order_id::uuid;

-- 3. Add FK to Purchase table
ALTER TABLE "PurchaseItem" 
ADD CONSTRAINT fk_purchase_item_purchase 
FOREIGN KEY (purchase_order_id) REFERENCES "Purchase"(id);

-- Verify
SELECT conname, pg_get_constraintdef(oid) 
FROM pg_constraint 
WHERE conrelid = '"PurchaseItem"'::regclass AND contype = 'f';

SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'PurchaseItem' AND table_schema = 'public' 
AND column_name IN ('purchase_order_id', 'purchase_id');