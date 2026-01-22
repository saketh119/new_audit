-- FIX: Disable warehouse_due sync trigger that references non-existent order_reference column
-- This fixes the error: column "order_reference" does not exist

-- Drop the existing trigger
DROP TRIGGER IF EXISTS trg_sync_to_warehouse_due ON public.dynamic_order_products;

-- Replace the function with a no-op version
CREATE OR REPLACE FUNCTION sync_dynamic_orders_to_warehouse_due()
RETURNS TRIGGER AS $$
BEGIN
  -- DISABLED: Old sync logic used order_reference column which no longer exists
  -- in the warehouse_due table (see 026_warehouse_due_comprehensive.sql)
  -- TODO: Reimplement this sync if needed using the new warehouse_due schema
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Note: Trigger is NOT recreated. If you need this sync functionality,
-- reimplement the function to work with the new warehouse_due schema
-- which uses: due_type, warehouse_id, warehouse_name, dispatch_date, etc.
