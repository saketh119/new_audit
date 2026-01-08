-- Test if warehouse_dispatch tables exist
SELECT EXISTS (
  SELECT FROM information_schema.tables 
  WHERE table_schema = 'public' 
  AND table_name = 'warehouse_dispatch'
) as warehouse_dispatch_exists;

SELECT EXISTS (
  SELECT FROM information_schema.tables 
  WHERE table_schema = 'public' 
  AND table_name = 'warehouse_dispatch_items'
) as warehouse_dispatch_items_exists;

-- Check products table structure
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'products' 
AND column_name IN ('current_stock', 'quantity')
ORDER BY ordinal_position;

-- Check if decrement_stock function exists
SELECT EXISTS (
  SELECT FROM pg_proc 
  WHERE proname = 'decrement_stock'
) as decrement_stock_exists;
