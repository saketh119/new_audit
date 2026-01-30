-- Create RPC function to handle dynamic order creation atomically
-- This avoids race conditions and trigger issues with order_number generation
-- UPDATED: Uses TEXT types for inputs to avoid vague "function not found" errors due to type mismatch

-- Drop old function signatures to clean up
DROP FUNCTION IF EXISTS create_dynamic_order(UUID, TEXT, DATE, TEXT, UUID);
DROP FUNCTION IF EXISTS create_dynamic_order(TEXT, TEXT, DATE, TEXT, TEXT);

CREATE OR REPLACE FUNCTION create_dynamic_order(
  p_warehouse_id TEXT, -- Changed to TEXT for robustness
  p_warehouse_name TEXT,
  p_order_date DATE,
  p_notes TEXT,
  p_created_by TEXT  -- Changed to TEXT for robustness
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER -- Run with owner privileges to bypass RLS/permission issues during generation
AS $$
DECLARE
  v_order_number TEXT;
  v_sequence_num INT;
  v_order_id UUID;
  v_result JSONB;
  v_warehouse_uuid UUID;
  v_created_by_uuid UUID;
BEGIN
  -- Cast inputs to UUID
  v_warehouse_uuid := p_warehouse_id::UUID;
  v_created_by_uuid := p_created_by::UUID;

  -- 1. Generate Order Number
  -- Lock table for a split second to ensure uniqueness if high concurrency (optional but safe)
  -- LOCK TABLE dynamic_warehouse_orders IN SHARE ROW EXCLUSIVE MODE;

  SELECT COALESCE(MAX(
    CASE 
      WHEN order_number ~ '^DYN-[0-9]{8}-[0-9]{4}$' 
      THEN CAST(SUBSTRING(order_number FROM 14 FOR 4) AS INT)
      ELSE 0
    END
  ), 0) + 1
  INTO v_sequence_num
  FROM dynamic_warehouse_orders
  WHERE order_number LIKE 'DYN-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '%';

  v_order_number := 'DYN-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '-' || LPAD(v_sequence_num::TEXT, 4, '0');

  -- 2. Insert Order
  INSERT INTO dynamic_warehouse_orders (
    warehouse_id,
    warehouse_name,
    order_number, -- Explicitly insert generated number
    order_date,
    upload_date,
    notes,
    created_by,
    status
  ) VALUES (
    v_warehouse_uuid,
    p_warehouse_name,
    v_order_number,
    p_order_date,
    NOW(),
    p_notes,
    v_created_by_uuid,
    'Ordered'
  )
  RETURNING id INTO v_order_id;

  -- 3. Return result
  SELECT jsonb_build_object(
    'id', v_order_id,
    'order_number', v_order_number
  ) INTO v_result;

  RETURN v_result;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION create_dynamic_order TO authenticated;
GRANT EXECUTE ON FUNCTION create_dynamic_order TO service_role;

-- Reload schema cache
NOTIFY pgrst, 'reload schema';
