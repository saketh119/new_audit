-- =================================================================
-- EMERGENCY FIX SCRIPT (V100 - REDUNDANT SAFEGUARDS)
-- =================================================================
-- Fixes "null value in column order_number" by implementing redundant
-- checks: DEFAULT constraint AND Before Insert Trigger.
-- This catches cases where 'null' is explicitly sent by the client.
-- =================================================================

-- 1. FORCE RELOAD TO CLEAR CACHES
NOTIFY pgrst, 'reload schema';

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;

-- =================================================================
-- PART 1: ROBUST GENERATOR FUNCTION
-- =================================================================

CREATE OR REPLACE FUNCTION generate_dynamic_order_number()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_number TEXT;
  sequence_num INT;
  date_part TEXT;
BEGIN
  date_part := TO_CHAR(NOW(), 'YYYYMMDD');

  -- Lock is not strictly necessary for low volume but good practice
  -- LOCK TABLE dynamic_warehouse_orders IN SHARE ROW EXCLUSIVE MODE;

  SELECT COALESCE(MAX(
    CASE 
      WHEN order_number ~ ('^DYN-' || date_part || '-[0-9]{4}$')
      THEN CAST(SUBSTRING(order_number FROM 14 FOR 4) AS INT)
      ELSE 0
    END
  ), 0) + 1
  INTO sequence_num
  FROM dynamic_warehouse_orders
  WHERE order_number LIKE 'DYN-' || date_part || '%';
  
  new_number := 'DYN-' || date_part || '-' || LPAD(sequence_num::TEXT, 4, '0');
  
  RETURN new_number;
END;
$$;

GRANT EXECUTE ON FUNCTION generate_dynamic_order_number TO authenticated;
GRANT EXECUTE ON FUNCTION generate_dynamic_order_number TO service_role;

-- =================================================================
-- PART 2: ATTACH TO TABLE (DEFAULT CONSTRAINT)
-- =================================================================

-- Ensure table exists (Partial Create from 099)
CREATE TABLE IF NOT EXISTS public.dynamic_warehouse_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT UNIQUE NOT NULL,
  warehouse_id UUID,
  warehouse_name TEXT,
  order_date DATE DEFAULT CURRENT_DATE,
  upload_date TIMESTAMPTZ DEFAULT NOW(),
  notes TEXT,
  status TEXT DEFAULT 'Ordered',
  created_by UUID REFERENCES auth.users(id),
  received_type TEXT,
  courier_name TEXT,
  lr_toi_number TEXT,
  dispatch_date DATE,
  received_date DATE,
  stock_checked_date DATE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Force columns
DO $$
BEGIN
    ALTER TABLE public.dynamic_warehouse_orders ADD COLUMN IF NOT EXISTS warehouse_name TEXT;
EXCEPTION
    WHEN duplicate_column THEN RAISE NOTICE 'Column already exists';
END $$;

-- Policies
ALTER TABLE public.dynamic_warehouse_orders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all access for authenticated users" ON public.dynamic_warehouse_orders;
CREATE POLICY "Enable all access for authenticated users" ON public.dynamic_warehouse_orders FOR ALL USING (auth.role() = 'authenticated');

-- 2.1 Set Default (Handles missing keys)
ALTER TABLE public.dynamic_warehouse_orders 
ALTER COLUMN order_number SET DEFAULT generate_dynamic_order_number();

-- =================================================================
-- PART 3: TRIGGER (SAFETY NET)
-- =================================================================
-- Catches cases where client sends explicit 'null' which bypasses DEFAULT

CREATE OR REPLACE FUNCTION trg_func_ensure_order_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.order_number IS NULL OR NEW.order_number = '' THEN
    NEW.order_number := generate_dynamic_order_number();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_ensure_order_number ON public.dynamic_warehouse_orders;
CREATE TRIGGER trg_ensure_order_number
  BEFORE INSERT ON public.dynamic_warehouse_orders
  FOR EACH ROW
  EXECUTE FUNCTION trg_func_ensure_order_number();

-- =================================================================
-- PART 4: CLEANUP OLD FUNCTIONS
-- =================================================================
DROP FUNCTION IF EXISTS create_dynamic_order(UUID, TEXT, DATE, TEXT, UUID);
DROP FUNCTION IF EXISTS create_dynamic_order(TEXT, TEXT, DATE, TEXT, TEXT);
DROP FUNCTION IF EXISTS create_dynamic_order(JSONB);
DROP FUNCTION IF EXISTS create_dynamic_order_v2(JSONB);

NOTIFY pgrst, 'reload schema';

SELECT 'EMERGENCY FIX APPLIED: DEFAULT + TRIGGER' as result;
