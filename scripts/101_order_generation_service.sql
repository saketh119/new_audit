-- =================================================================
-- SCRIPT 101: EXPLICIT ORDER NUMBER GENERATOR SERVICE
-- =================================================================
-- Solves "Function Not Found" and "Null Value" errors by:
-- 1. Exposing a simple, no-argument RPC function to get the next number.
-- 2. Removing reliance on hidden Triggers/Defaults that are failing.
-- =================================================================

-- 1. FORCE SCHEMA RELOAD
NOTIFY pgrst, 'reload schema';

-- 2. CREATE GENERATOR FUNCTION (Simple Signature)
CREATE OR REPLACE FUNCTION get_next_order_number()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER -- Run as owner to see all orders
SET search_path = public
AS $$
DECLARE
  new_number TEXT;
  sequence_num INT;
  date_part TEXT;
BEGIN
  date_part := TO_CHAR(NOW(), 'YYYYMMDD');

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

-- 3. EXPLICITLY COMMENT TO EXPOSE TO API
COMMENT ON FUNCTION get_next_order_number IS 'Returns the next available order number (e.g. DYN-20250130-0001)';

-- 4. GRANT PERMISSIONS
GRANT EXECUTE ON FUNCTION get_next_order_number TO authenticated;
GRANT EXECUTE ON FUNCTION get_next_order_number TO service_role;

-- 5. ENSURE TABLE ALLOWS MANUAL INSERT (Remove strict dependency if any)
-- We keep the NOT NULL constraint, but we trust the frontend to provide it now.

NOTIFY pgrst, 'reload schema';

SELECT 'GENERATOR FUNCTION READY' as status;
