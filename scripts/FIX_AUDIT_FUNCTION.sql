-- FIX: Update start_new_audit function to use correct column names
-- The staff_usage table was updated to use 'quantity_used' instead of 'quantity'
-- Run this in Supabase SQL Editor

CREATE OR REPLACE FUNCTION start_new_audit(
  p_audit_date DATE,
  p_financial_year TEXT,
  p_audit_period TEXT,
  p_physical_quantities JSONB, -- [{"product_id": "uuid", "physical_qty": 10}]
  p_created_by UUID,
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_audit_id UUID;
  v_item JSONB;
  v_system_qty DECIMAL;
  v_unbilled_qty DECIMAL;
  v_staff_usage_qty DECIMAL;
  v_warehouse_due_qty DECIMAL;
  v_courier_qty DECIMAL;
  v_dynamic_qty DECIMAL;
  v_expired_damaged_qty DECIMAL;
  v_physical_qty DECIMAL;
  v_variance_qty DECIMAL;
  v_variance_value DECIMAL;
  v_distributor_price DECIMAL;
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
    -- Get product details
    SELECT 
      COALESCE(current_stock, 0),
      COALESCE(distributor_price, cost_price, 0)
    INTO 
      v_system_qty,
      v_distributor_price
    FROM products
    WHERE id = (v_item->>'product_id')::UUID;

    -- Handle case where product not found
    IF v_system_qty IS NULL THEN
      v_system_qty := 0;
      v_distributor_price := 0;
    END IF;

    -- Get physical quantity from input
    v_physical_qty := COALESCE((v_item->>'physical_qty')::DECIMAL, 0);

    -- Get component quantities (using correct column names)
    
    -- Unbilled stock uses 'quantity'
    SELECT COALESCE(SUM(quantity), 0) INTO v_unbilled_qty
    FROM unbilled_stock
    WHERE product_id = (v_item->>'product_id')::UUID AND status = 'pending';

    -- Staff usage uses 'quantity_used' (updated schema)
    SELECT COALESCE(SUM(quantity_used), 0) INTO v_staff_usage_qty
    FROM staff_usage
    WHERE product_id = (v_item->>'product_id')::UUID 
    AND status IN ('pending', 'approved');

    -- Warehouse due uses 'quantity'
    SELECT COALESCE(SUM(quantity), 0) INTO v_warehouse_due_qty
    FROM warehouse_due
    WHERE product_id = (v_item->>'product_id')::UUID AND status = 'pending';

    -- Courier qty (placeholder for now)
    v_courier_qty := 0;

    -- Dynamic qty (from closing stock adjustments)
    SELECT COALESCE(SUM(adjustment_qty), 0) INTO v_dynamic_qty
    FROM closing_stock
    WHERE product_id = (v_item->>'product_id')::UUID 
    AND closing_date >= p_audit_date - INTERVAL '30 days';

    -- Expired/Damaged
    SELECT COALESCE(SUM(quantity), 0) INTO v_expired_damaged_qty
    FROM expired_damaged_stock
    WHERE product_id = (v_item->>'product_id')::UUID AND status = 'approved';

    -- Calculate variance
    v_variance_qty := v_system_qty - v_physical_qty;
    v_variance_value := v_variance_qty * v_distributor_price;

    -- Insert audit detail
    INSERT INTO audit_details (
      audit_id,
      product_id,
      system_qty,
      physical_qty,
      unbilled_qty,
      staff_usage_qty,
      warehouse_due_qty,
      dynamic_qty,
      courier_qty,
      expired_damaged_qty,
      variance_qty,
      variance_value,
      distributor_price
    ) VALUES (
      v_audit_id,
      (v_item->>'product_id')::UUID,
      v_system_qty,
      v_physical_qty,
      v_unbilled_qty,
      v_staff_usage_qty,
      v_warehouse_due_qty,
      v_dynamic_qty,
      v_courier_qty,
      v_expired_damaged_qty,
      v_variance_qty,
      v_variance_value,
      v_distributor_price
    );

    -- Accumulate totals
    v_total_system_qty := v_total_system_qty + v_system_qty;
    v_total_physical_qty := v_total_physical_qty + v_physical_qty;
    v_total_system_value := v_total_system_value + (v_system_qty * v_distributor_price);
    v_total_physical_value := v_total_physical_value + (v_physical_qty * v_distributor_price);
    
    IF v_variance_qty > 0 THEN
      v_shortage_qty := v_shortage_qty + v_variance_qty;
      v_shortage_value := v_shortage_value + v_variance_value;
    ELSE
      v_excess_qty := v_excess_qty + ABS(v_variance_qty);
      v_excess_value := v_excess_value + ABS(v_variance_value);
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

-- Success message
DO $$
BEGIN
  RAISE NOTICE 'start_new_audit function updated successfully!';
END $$;
