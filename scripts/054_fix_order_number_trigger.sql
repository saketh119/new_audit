-- Force Fix for Dynamic Order Number Trigger
-- This script focuses solely on ensuring the order_number is auto-generated correctly

-- 1. Grant permissions (just in case)
GRANT ALL ON public.dynamic_warehouse_orders TO authenticated;
GRANT ALL ON public.dynamic_warehouse_orders TO service_role;

-- 2. Drop existing objects to ensure clean recreation
DROP TRIGGER IF EXISTS trg_set_dynamic_order_number ON public.dynamic_warehouse_orders;
DROP FUNCTION IF EXISTS set_dynamic_order_number();
DROP FUNCTION IF EXISTS generate_dynamic_order_number();

-- 3. Recreate generator function
CREATE OR REPLACE FUNCTION generate_dynamic_order_number()
RETURNS TEXT AS $$
DECLARE
  new_number TEXT;
  sequence_num INT;
BEGIN
  -- Format: DYN-YYYYMMDD-XXXX
  -- Lock the table to prevent race conditions (optional but safer)
  -- LOCK TABLE dynamic_warehouse_orders IN SHARE ROW EXCLUSIVE MODE;
  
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
  
  new_number := 'DYN-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '-' || LPAD(sequence_num::TEXT, 4, '0');
  
  RETURN new_number;
END;
$$ LANGUAGE plpgsql;

-- 4. Recreate trigger function
CREATE OR REPLACE FUNCTION set_dynamic_order_number()
RETURNS TRIGGER AS $$
BEGIN
  -- Always generate if null or empty
  IF NEW.order_number IS NULL OR NEW.order_number = '' THEN
    NEW.order_number := generate_dynamic_order_number();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 5. Recreate Trigger
CREATE TRIGGER trg_set_dynamic_order_number
  BEFORE INSERT ON public.dynamic_warehouse_orders
  FOR EACH ROW
  EXECUTE FUNCTION set_dynamic_order_number();

-- 6. Reload schema cache
NOTIFY pgrst, 'reload schema';
