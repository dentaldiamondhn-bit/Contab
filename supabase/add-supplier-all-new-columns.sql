DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'Supplier' AND column_name = 'creditlimit')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'Supplier' AND column_name = 'creditLimit') THEN
    ALTER TABLE "Supplier" RENAME COLUMN creditlimit TO "creditLimit";
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'Supplier' AND column_name = 'currentbalance')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'Supplier' AND column_name = 'currentBalance') THEN
    ALTER TABLE "Supplier" RENAME COLUMN currentbalance TO "currentBalance";
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'Supplier' AND column_name = 'isactive')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'Supplier' AND column_name = 'isActive') THEN
    ALTER TABLE "Supplier" RENAME COLUMN isactive TO "isActive";
  END IF;
END $$;

ALTER TABLE "Supplier"
  ADD COLUMN IF NOT EXISTS cai TEXT,
  ADD COLUMN IF NOT EXISTS commercial_name TEXT,
  ADD COLUMN IF NOT EXISTS "isFavorite" BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS "creditLimit" BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "currentBalance" BIGINT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS contact_name TEXT,
  ADD COLUMN IF NOT EXISTS contact_phone TEXT,
  ADD COLUMN IF NOT EXISTS supplier_type TEXT,
  ADD COLUMN IF NOT EXISTS payment_type TEXT,
  ADD COLUMN IF NOT EXISTS payment_terms INTEGER,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'HN',
  ADD COLUMN IF NOT EXISTS languages TEXT,
  ADD COLUMN IF NOT EXISTS freight_type TEXT;

UPDATE "Supplier" SET "isActive" = true WHERE "isActive" IS NULL;
UPDATE "Supplier" SET "creditLimit" = 0 WHERE "creditLimit" IS NULL;
UPDATE "Supplier" SET "currentBalance" = 0 WHERE "currentBalance" IS NULL;
UPDATE "Supplier" SET country = 'HN' WHERE country IS NULL;

NOTIFY pgrst, 'reload schema';

SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'Supplier' AND table_schema = 'public'
ORDER BY ordinal_position;
