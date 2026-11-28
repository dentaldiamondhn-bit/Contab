-- Migración: agregar columna CAI a la tabla Supplier
-- Ejecutar en: https://app.supabase.com/project/kudsqsbxbmviesiaesct/sql

ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS cai TEXT;

-- Verificar
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'Supplier'
ORDER BY ordinal_position;
