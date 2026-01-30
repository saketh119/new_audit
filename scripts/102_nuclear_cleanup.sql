-- =================================================================
-- SCRIPT 102: NUCLEAR CLEANUP & RESET
-- =================================================================
-- Purpose: REMOVE ALL AUTOMAGIC BEHAVIORS to fix "Null Value" error.
-- We will rely 100% on the frontend explicit insert.
-- =================================================================

NOTIFY pgrst, 'reload schema';

-- 1. DROP ALL TRIGGERS (Aggressively)
DROP TRIGGER IF EXISTS trg_set_dynamic_order_number ON public.dynamic_warehouse_orders;
DROP TRIGGER IF EXISTS trg_ensure_order_number ON public.dynamic_warehouse_orders;
DROP TRIGGER IF EXISTS trg_dynamic_order_number ON public.dynamic_warehouse_orders;
DROP TRIGGER IF EXISTS trg_validate_dynamic_order ON public.dynamic_warehouse_orders;

-- 2. DROP ALL RELATED FUNCTIONS
DROP FUNCTION IF EXISTS set_dynamic_order_number();
DROP FUNCTION IF EXISTS trg_func_ensure_order_number();
DROP FUNCTION IF EXISTS generate_dynamic_order_number(); -- Drop the internal one
DROP FUNCTION IF EXISTS create_dynamic_order(UUID, TEXT, DATE, TEXT, UUID);
DROP FUNCTION IF EXISTS create_dynamic_order(TEXT, TEXT, DATE, TEXT, TEXT);
DROP FUNCTION IF EXISTS create_dynamic_order(JSONB);
DROP FUNCTION IF EXISTS create_dynamic_order_v2(JSONB);

-- 3. REMOVE DEFAULT CONSTRAINT (The table must be plain)
ALTER TABLE public.dynamic_warehouse_orders ALTER COLUMN order_number DROP DEFAULT;

-- 4. ENSURE THE EXPLICIT GENERATOR SERVICE EXISTS (The only allowed way)
CREATE OR REPLACE FUNCTION get_next_order_number()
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

GRANT EXECUTE ON FUNCTION get_next_order_number TO authenticated;
GRANT EXECUTE ON FUNCTION get_next_order_number TO service_role;

-- 5. VERIFY PERMISSIONS
GRANT ALL ON public.dynamic_warehouse_orders TO authenticated;
GRANT ALL ON public.dynamic_warehouse_orders TO service_role;

NOTIFY pgrst, 'reload schema';

SELECT 'CLEANUP COMPLETE: No triggers, No defaults, Only Explicit Service.' as status;
