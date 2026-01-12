-- AUDIT FORMULA FIX
-- Formula: 
--   Physical Stock = Stock in Store (user input) + Unbilled + Staff Usage + Warehouse Due
--   Final Physical Stock = Physical Stock - Customer Due
--   Audit Difference = System Stock (Opening) - Final Physical Stock
--
-- Run this in Supabase SQL Editor

-- Drop old function if exists
DROP FUNCTION IF EXISTS start_new_audit(DATE, TEXT, TEXT, JSONB, UUID, TEXT);

CREATE OR REPLACE FUNCTION start_new_audit(
  p_audit_date DATE,
  p_financial_year TEXT,
  p_audit_period TEXT,
  p_physical_quantities JSONB, -- [{"product_id": "uuid", "physical_qty": 10, "system_stock": 20}]
  p_created_by UUID,
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_audit_id UUID;
  v_item JSONB;
  v_product_id UUID;
  v_system_stock DECIMAL;        -- Opening from Excel
  v_physical_input DECIMAL;       -- Stock in Store (user input)
  v_unbilled_qty DECIMAL;         -- From unbilled_stock table
  v_staff_usage_qty DECIMAL;      -- From staff_usage table
  v_warehouse_due_qty DECIMAL;    -- From warehouse_due table
  v_customer_due_qty DECIMAL;     -- From customer_due_stock table
  v_physical_stock DECIMAL;       -- = physical_input + unbilled + staff_usage + warehouse_due
  v_final_physical_stock DECIMAL; -- = physical_stock - customer_due
  v_audit_difference DECIMAL;     -- = system_stock - final_physical_stock
  v_distributor_price DECIMAL;
  v_difference_value DECIMAL;
  
  -- Totals
  v_total_system_qty DECIMAL := 0;
  v_total_physical_qty DECIMAL := 0;
  v_total_system_value DECIMAL := 0;
  v_total_physical_value DECIMAL := 0;
  v_shortage_qty DECIMAL := 0;
  v_shortage_value DECIMAL := 0;
  v_excess_qty DECIMAL := 0;
  v_excess_value DECIMAL := 0;
  v_net_loss DECIMAL := 0;
BEGIN
  -- Create audit history record
  INSERT INTO audit_history (
    audit_date,
    financial_year,
    audit_period,
    total_system_stock_qty,
    total_physical_stock_qty,
    total_system_value,
    total_physical_value,
    shortage_qty,
    shortage_value,
    excess_qty,
    excess_value,
    net_loss,
    audit_status,
    notes,
    created_by
  ) VALUES (
    p_audit_date,
    p_financial_year,
    p_audit_period,
    0, 0, 0, 0, 0, 0, 0, 0, 0,
    'completed',
    p_notes,
    p_created_by
  ) RETURNING id INTO v_audit_id;

  -- Process each product
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_physical_quantities)
  LOOP
    v_product_id := (v_item->>'product_id')::UUID;
    
    -- Get system stock from Excel (passed as system_stock) or from products table
    v_system_stock := COALESCE(
      (v_item->>'system_stock')::DECIMAL,
      (SELECT COALESCE(current_stock, 0) FROM products WHERE id = v_product_id)
    );
    
    -- Get physical input (Stock in Store - what user counted)
    v_physical_input := COALESCE((v_item->>'physical_qty')::DECIMAL, 0);
    
    -- Get distributor price for value calculations
    SELECT COALESCE(distributor_price, cost_price, 0)
    INTO v_distributor_price
    FROM products
    WHERE id = v_product_id;
    
    IF v_distributor_price IS NULL THEN
      v_distributor_price := 0;
    END IF;

    -- ==========================================
    -- FORMULA IMPLEMENTATION
    -- ==========================================
    
    -- Get Unbilled Stock (pending unbilled items for this product)
    -- Check if status column exists, otherwise get all
    BEGIN
      SELECT COALESCE(SUM(quantity), 0) INTO v_unbilled_qty
      FROM unbilled_stock
      WHERE product_id = v_product_id AND status = 'pending';
    EXCEPTION WHEN undefined_column THEN
      SELECT COALESCE(SUM(quantity), 0) INTO v_unbilled_qty
      FROM unbilled_stock
      WHERE product_id = v_product_id;
    END;

    -- Get Staff Usage (using quantity_used column from updated schema)
    BEGIN
      SELECT COALESCE(SUM(quantity_used), 0) INTO v_staff_usage_qty
      FROM staff_usage
      WHERE product_id = v_product_id AND status IN ('pending', 'approved');
    EXCEPTION WHEN undefined_column THEN
      -- Fallback if using old schema with 'quantity' column or no status
      BEGIN
        SELECT COALESCE(SUM(quantity), 0) INTO v_staff_usage_qty
        FROM staff_usage
        WHERE product_id = v_product_id;
      EXCEPTION WHEN undefined_column THEN
        v_staff_usage_qty := 0;
      END;
    END;

    -- Get Warehouse Due (pending warehouse receipts)
    BEGIN
      SELECT COALESCE(SUM(quantity), 0) INTO v_warehouse_due_qty
      FROM warehouse_due
      WHERE product_id = v_product_id AND status = 'pending';
    EXCEPTION WHEN undefined_column THEN
      SELECT COALESCE(SUM(quantity), 0) INTO v_warehouse_due_qty
      FROM warehouse_due
      WHERE product_id = v_product_id;
    END;

    -- Get Customer Due (due stock given to customers - not yet delivered)
    -- Uses is_delivered column instead of status
    BEGIN
      SELECT COALESCE(SUM(quantity), 0) INTO v_customer_due_qty
      FROM customer_due_stock
      WHERE product_id = v_product_id AND is_delivered = FALSE;
    EXCEPTION WHEN undefined_column THEN
      -- Fallback: try with status column or get all
      BEGIN
        SELECT COALESCE(SUM(quantity), 0) INTO v_customer_due_qty
        FROM customer_due_stock
        WHERE product_id = v_product_id AND status = 'pending';
      EXCEPTION WHEN undefined_column THEN
        SELECT COALESCE(SUM(quantity), 0) INTO v_customer_due_qty
        FROM customer_due_stock
        WHERE product_id = v_product_id;
      END;
    END;

    -- Step 1: Calculate Physical Stock
    -- Physical Stock = Stock in Store + Unbilled + Staff Usage + Warehouse Due
    v_physical_stock := v_physical_input + v_unbilled_qty + v_staff_usage_qty + v_warehouse_due_qty;

    -- Step 2: Deduct Customer Due
    -- Final Physical Stock = Physical Stock - Customer Due
    v_final_physical_stock := v_physical_stock - v_customer_due_qty;

    -- Step 3: Calculate Audit Difference
    -- Audit Difference = System Stock - Final Physical Stock
    v_audit_difference := v_system_stock - v_final_physical_stock;
    v_difference_value := v_audit_difference * v_distributor_price;

    -- Insert audit detail with all component breakdowns
    INSERT INTO audit_details (
      audit_id,
      product_id,
      system_qty,           -- Opening from Excel
      physical_qty,         -- Final Physical Stock (after formula)
      unbilled_qty,
      staff_usage_qty,
      warehouse_due_qty,
      dynamic_qty,          -- Store Customer Due here for tracking
      courier_qty,          -- Store Stock in Store (user input) here
      expired_damaged_qty,  -- Not used in this formula
      variance_qty,         -- Audit Difference
      variance_value,
      distributor_price
    ) VALUES (
      v_audit_id,
      v_product_id,
      v_system_stock,
      v_final_physical_stock,
      v_unbilled_qty,
      v_staff_usage_qty,
      v_warehouse_due_qty,
      v_customer_due_qty,     -- Customer Due stored in dynamic_qty
      v_physical_input,       -- Stock in Store stored in courier_qty
      0,
      v_audit_difference,
      v_difference_value,
      v_distributor_price
    );

    -- Accumulate totals
    v_total_system_qty := v_total_system_qty + v_system_stock;
    v_total_physical_qty := v_total_physical_qty + v_final_physical_stock;
    v_total_system_value := v_total_system_value + (v_system_stock * v_distributor_price);
    v_total_physical_value := v_total_physical_value + (v_final_physical_stock * v_distributor_price);
    
    -- Positive difference = shortage, Negative = excess
    IF v_audit_difference > 0 THEN
      v_shortage_qty := v_shortage_qty + v_audit_difference;
      v_shortage_value := v_shortage_value + v_difference_value;
    ELSE
      v_excess_qty := v_excess_qty + ABS(v_audit_difference);
      v_excess_value := v_excess_value + ABS(v_difference_value);
    END IF;
  END LOOP;

  -- Calculate net loss
  v_net_loss := v_shortage_value - v_excess_value;

  -- Update audit history with totals
  UPDATE audit_history SET
    total_system_stock_qty = v_total_system_qty,
    total_physical_stock_qty = v_total_physical_qty,
    total_system_value = v_total_system_value,
    total_physical_value = v_total_physical_value,
    shortage_qty = v_shortage_qty,
    shortage_value = v_shortage_value,
    excess_qty = v_excess_qty,
    excess_value = v_excess_value,
    net_loss = v_net_loss
  WHERE id = v_audit_id;

  RETURN v_audit_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION start_new_audit TO authenticated;

-- Add comment explaining the formula
COMMENT ON FUNCTION start_new_audit IS 'Creates audit with formula:
  Physical Stock = Stock in Store + Unbilled + Staff Usage + Warehouse Due
  Final Physical Stock = Physical Stock - Customer Due  
  Audit Difference = System Stock (Opening) - Final Physical Stock';

-- Success message
DO $$
BEGIN
  RAISE NOTICE 'Audit function updated with correct formula!';
  RAISE NOTICE 'Formula: Physical Stock = Store Stock + Unbilled + Staff Usage + Warehouse Due';
  RAISE NOTICE 'Final Physical = Physical Stock - Customer Due';
  RAISE NOTICE 'Audit Difference = System Stock - Final Physical Stock';
END $$;
