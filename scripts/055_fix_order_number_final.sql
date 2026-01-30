-- Final Fix for Order Number Generation
-- Using SEARCH_PATH and SECURITY DEFINER to avoid permission/visibility issues

-- 1. Drop existing objects with CASCADE to ensure clean slate
DROP FUNCTION IF EXISTS generate_dynamic_order_number() CASCADE;
DROP FUNCTION IF EXISTS set_dynamic_order_number() CASCADE;

-- 2. CREATE GENERATOR FUNCTION with SECURITY DEFINER
-- This ensures the function runs with owner privileges, bypassing RLS on constraints
CREATE OR REPLACE FUNCTION generate_dynamic_order_number()
RETURNS TEXT 
SECURITY DEFINER 
SET search_path = public
AS $$
DECLARE
  new_number TEXT;
  sequence_num INT;
BEGIN
  -- Format: DYN-YYYYMMDD-XXXX
  
  -- Calculate next sequence number
  SELECT COALESCE(MAX(
    CASE 
      WHEN order_number ~ '^DYN-[0-9]{8}-[0-9]{4}$' 
      THEN CAST(SUBSTRING(order_number FROM 14 FOR 4) AS INT)
      ELSE 0
    END
  ), 0) + 1
  INTO sequence_num
  FROM dynamic_warehouse_orders
  WHERE order_number LIKE 'DYN-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '%';
  
  -- Generate new ID
  new_number := 'DYN-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '-' || LPAD(sequence_num::TEXT, 4, '0');
  
  RETURN new_number;
END;
$$ LANGUAGE plpgsql;

-- 3. CREATE TRIGGER FUNCTION
CREATE OR REPLACE FUNCTION set_dynamic_order_number()
RETURNS TRIGGER 
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only generate if null or empty
  IF NEW.order_number IS NULL OR NEW.order_number = '' THEN
    NEW.order_number := generate_dynamic_order_number();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. CREATE TRIGGER
DROP TRIGGER IF EXISTS trg_set_dynamic_order_number ON public.dynamic_warehouse_orders;

CREATE TRIGGER trg_set_dynamic_order_number
  BEFORE INSERT ON public.dynamic_warehouse_orders
  FOR EACH ROW
  EXECUTE FUNCTION set_dynamic_order_number();

-- 5. RELOAD SCHEMA CACHE
NOTIFY pgrst, 'reload schema';
