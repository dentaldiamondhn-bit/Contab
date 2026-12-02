-- Add soft delete columns to Purchase table
ALTER TABLE "Purchase" 
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS deleted_by TEXT,
ADD COLUMN IF NOT EXISTS deleted_by_role TEXT;

-- Index for deleted purchases
CREATE INDEX IF NOT EXISTS idx_purchase_deleted ON "Purchase" (deleted_at) WHERE deleted_at IS NOT NULL;

-- Verify
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'Purchase' AND table_schema = 'public'
AND column_name IN ('deleted_at', 'deleted_by', 'deleted_by_role');