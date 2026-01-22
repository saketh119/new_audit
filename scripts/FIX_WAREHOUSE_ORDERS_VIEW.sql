-- ====================================================
-- FIX WAREHOUSE ORDERS VIEW
-- ====================================================
-- Purpose: Fix the view to use warehouse_name directly from orders
-- and add missing columns to dynamic_warehouse_orders table
-- ====================================================

-- 1. Add warehouse_name column to dynamic_warehouse_orders if not exists
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'dynamic_warehouse_orders' 
    AND column_name = 'warehouse_name'
  ) THEN
    ALTER TABLE public.dynamic_warehouse_orders ADD COLUMN warehouse_name TEXT;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'dynamic_warehouse_orders' 
    AND column_name = 'lr_toi_number'
  ) THEN
    ALTER TABLE public.dynamic_warehouse_orders ADD COLUMN lr_toi_number TEXT;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'dynamic_warehouse_orders' 
    AND column_name = 'dispatch_date'
  ) THEN
    ALTER TABLE public.dynamic_warehouse_orders ADD COLUMN dispatch_date DATE;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'dynamic_warehouse_orders' 
    AND column_name = 'stock_checked_date'
  ) THEN
    ALTER TABLE public.dynamic_warehouse_orders ADD COLUMN stock_checked_date DATE;
  END IF;
END $$;

-- 2. Try to add warehouse_name to warehouses table if it only has 'name'
DO $$ 
BEGIN
  -- Check if warehouses has 'name' but not 'warehouse_name'
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'warehouses' 
    AND column_name = 'name'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'warehouses' 
    AND column_name = 'warehouse_name'
  ) THEN
    -- Add warehouse_name column
    ALTER TABLE public.warehouses ADD COLUMN warehouse_name TEXT;
    -- Copy values from name to warehouse_name
    UPDATE public.warehouses SET warehouse_name = name WHERE warehouse_name IS NULL;
  END IF;
END $$;

-- 3. Recreate the view to use warehouse_name from orders first, then fallback
DROP VIEW IF EXISTS vw_dynamic_orders_detail;

CREATE OR REPLACE VIEW vw_dynamic_orders_detail AS
SELECT 
  o.id,
  o.order_number,
  o.warehouse_id,
  -- Use warehouse_name from order directly, then try warehouses table, then 'Unknown'
  COALESCE(
    o.warehouse_name,
    (SELECT COALESCE(w.warehouse_name, w.name) FROM warehouses w WHERE w.id = o.warehouse_id),
    'Unknown Warehouse'
  ) AS warehouse_name,
  o.order_date,
  o.upload_date,
  o.received_type,
  o.courier_name,
  o.lr_toi_number,
  o.dispatch_date,
  o.received_date,
  o.stock_checked_date,
  o.status,
  o.total_products,
  o.total_ordered_qty,
  o.total_received_qty,
  o.total_ordered_value,
  o.total_received_value,
  o.has_mismatch,
  o.mismatch_notes,
  o.notes,
  o.created_by,
  o.created_at,
  o.updated_at,
  -- Calculated fields
  o.total_ordered_qty - o.total_received_qty AS pending_qty,
  o.total_ordered_value - o.total_received_value AS pending_value,
  CASE 
    WHEN o.total_received_qty = 0 THEN 0
    ELSE ROUND((o.total_received_qty / NULLIF(o.total_ordered_qty, 0) * 100)::NUMERIC, 2)
  END AS receipt_percentage
FROM dynamic_warehouse_orders o;

-- 4. Grant access
GRANT SELECT ON vw_dynamic_orders_detail TO authenticated;

SELECT 'Warehouse Orders View Fixed!' as result;
