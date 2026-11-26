ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "isFavorite" BOOLEAN DEFAULT false;

-- Verificar
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'Supplier'
ORDER BY ordinal_position;
