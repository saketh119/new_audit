-- Enhanced Audit System - Additional Functions and Tables
-- This script adds functionality for historical audit tracking with filtering and analytics

-- ============================================
-- 1. GET AUDIT HISTORY WITH FILTERS
-- ============================================
CREATE OR REPLACE FUNCTION get_audit_history(
  p_from_date DATE DEFAULT NULL,
  p_to_date DATE DEFAULT NULL,
  p_financial_year TEXT DEFAULT NULL,
  p_product_id UUID DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  audit_date DATE,
  financial_year TEXT,
  audit_period TEXT,
  total_products INTEGER,
  total_system_stock_qty DECIMAL,
  total_physical_stock_qty DECIMAL,
  total_system_value DECIMAL,
  total_physical_value DECIMAL,
  shortage_qty DECIMAL,
  shortage_value DECIMAL,
  excess_qty DECIMAL,
  excess_value DECIMAL,
  net_loss DECIMAL,
  audit_status TEXT,
  zero_loss_count INTEGER,
  mischievous_count INTEGER,
  approved_by UUID,
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    ah.id,
    ah.audit_date,
    ah.financial_year,
    ah.audit_period,
    (SELECT COUNT(*)::INTEGER FROM audit_details WHERE audit_id = ah.id) as total_products,
    ah.total_system_stock_qty,
    ah.total_physical_stock_qty,
    ah.total_system_value,
    ah.total_physical_value,
    ah.shortage_qty,
    ah.shortage_value,
    ah.excess_qty,
    ah.excess_value,
    ah.net_loss,
    ah.audit_status,
    (SELECT COUNT(*)::INTEGER FROM audit_details WHERE audit_id = ah.id AND variance_qty = 0) as zero_loss_count,
    (SELECT COUNT(*)::INTEGER FROM audit_details WHERE audit_id = ah.id AND ABS(variance_qty) > 0) as mischievous_count,
    ah.approved_by,
    ah.notes,
    ah.created_by,
    ah.created_at
  FROM audit_history ah
  WHERE 
    (p_from_date IS NULL OR ah.audit_date >= p_from_date)
    AND (p_to_date IS NULL OR ah.audit_date <= p_to_date)
    AND (p_financial_year IS NULL OR ah.financial_year = p_financial_year)
    AND (p_product_id IS NULL OR EXISTS (
      SELECT 1 FROM audit_details ad 
      WHERE ad.audit_id = ah.id AND ad.product_id = p_product_id
    ))
  ORDER BY ah.audit_date DESC;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 2. GET SPECIFIC AUDIT DETAILS WITH PRODUCT INFO
-- ============================================
CREATE OR REPLACE FUNCTION get_audit_details(p_audit_id UUID)
RETURNS TABLE (
  audit_header JSONB,
  product_details JSONB[]
) AS $$
DECLARE
  v_audit_header JSONB;
  v_product_details JSONB[];
BEGIN
  -- Get audit header
  SELECT jsonb_build_object(
    'id', ah.id,
    'audit_date', ah.audit_date,
    'financial_year', ah.financial_year,
    'audit_period', ah.audit_period,
    'total_system_stock_qty', ah.total_system_stock_qty,
    'total_physical_stock_qty', ah.total_physical_stock_qty,
    'total_system_value', ah.total_system_value,
    'total_physical_value', ah.total_physical_value,
    'shortage_qty', ah.shortage_qty,
    'shortage_value', ah.shortage_value,
    'excess_qty', ah.excess_qty,
    'excess_value', ah.excess_value,
    'net_loss', ah.net_loss,
    'audit_status', ah.audit_status,
    'notes', ah.notes,
    'created_at', ah.created_at
  ) INTO v_audit_header
  FROM audit_history ah
  WHERE ah.id = p_audit_id;

  -- Get product details
  SELECT array_agg(
    jsonb_build_object(
      'id', ad.id,
      'product_id', ad.product_id,
      'product_name', p.name,
      'product_code', p.product_code,
      'category', p.category,
      'system_qty', ad.system_qty,
      'physical_qty', ad.physical_qty,
      'unbilled_qty', ad.unbilled_qty,
      'staff_usage_qty', ad.staff_usage_qty,
      'warehouse_due_qty', ad.warehouse_due_qty,
      'dynamic_qty', ad.dynamic_qty,
      'courier_qty', ad.courier_qty,
      'expired_damaged_qty', ad.expired_damaged_qty,
      'variance_qty', ad.variance_qty,
      'variance_value', ad.variance_value,
      'distributor_price', ad.distributor_price,
      'variance_type', CASE 
        WHEN ad.variance_qty > 0 THEN 'shortage'
        WHEN ad.variance_qty < 0 THEN 'excess'
        ELSE 'match'
      END
    )
  ) INTO v_product_details
  FROM audit_details ad
  JOIN products p ON ad.product_id = p.id
  WHERE ad.audit_id = p_audit_id;

  RETURN QUERY SELECT v_audit_header, v_product_details;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 3. GET PRODUCT AUDIT HISTORY
-- ============================================
CREATE OR REPLACE FUNCTION get_product_audit_history(
  p_product_id UUID,
  p_limit INTEGER DEFAULT 10
)
RETURNS TABLE (
  audit_id UUID,
  audit_date DATE,
  audit_period TEXT,
  system_qty DECIMAL,
  physical_qty DECIMAL,
  variance_qty DECIMAL,
  variance_value DECIMAL,
  variance_type TEXT,
  unbilled_qty DECIMAL,
  staff_usage_qty DECIMAL,
  warehouse_due_qty DECIMAL
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    ah.id as audit_id,
    ah.audit_date,
    ah.audit_period,
    ad.system_qty,
    ad.physical_qty,
    ad.variance_qty,
    ad.variance_value,
    CASE 
      WHEN ad.variance_qty > 0 THEN 'shortage'
      WHEN ad.variance_qty < 0 THEN 'excess'
      ELSE 'match'
    END as variance_type,
    ad.unbilled_qty,
    ad.staff_usage_qty,
    ad.warehouse_due_qty
  FROM audit_details ad
  JOIN audit_history ah ON ad.audit_id = ah.id
  WHERE ad.product_id = p_product_id
  ORDER BY ah.audit_date DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 4. GET AUDIT STATISTICS (FOR GRAPHS)
-- ============================================
CREATE OR REPLACE FUNCTION get_audit_statistics(p_audit_id UUID)
RETURNS TABLE (
  total_products INTEGER,
  audited_items INTEGER,
  zero_loss_items INTEGER,
  mischievous_items INTEGER,
  shortage_items INTEGER,
  excess_items INTEGER,
  total_variance_value DECIMAL,
  total_shortage_value DECIMAL,
  total_excess_value DECIMAL,
  mischievous_products JSONB[]
) AS $$
DECLARE
  v_total_products INTEGER;
  v_audited_items INTEGER;
  v_zero_loss INTEGER;
  v_mischievous INTEGER;
  v_shortage INTEGER;
  v_excess INTEGER;
  v_total_variance DECIMAL;
  v_total_shortage DECIMAL;
  v_total_excess DECIMAL;
  v_mischievous_products JSONB[];
BEGIN
  -- Get counts
  SELECT 
    COUNT(*)::INTEGER,
    COUNT(*)::INTEGER, -- All are audited
    COUNT(CASE WHEN variance_qty = 0 THEN 1 END)::INTEGER,
    COUNT(CASE WHEN ABS(variance_qty) > 0 THEN 1 END)::INTEGER,
    COUNT(CASE WHEN variance_qty > 0 THEN 1 END)::INTEGER,
    COUNT(CASE WHEN variance_qty < 0 THEN 1 END)::INTEGER,
    COALESCE(SUM(variance_value), 0),
    COALESCE(SUM(CASE WHEN variance_qty > 0 THEN variance_value ELSE 0 END), 0),
    COALESCE(ABS(SUM(CASE WHEN variance_qty < 0 THEN variance_value ELSE 0 END)), 0)
  INTO 
    v_total_products,
    v_audited_items,
    v_zero_loss,
    v_mischievous,
    v_shortage,
    v_excess,
    v_total_variance,
    v_total_shortage,
    v_total_excess
  FROM audit_details
  WHERE audit_id = p_audit_id;

  -- Get mischievous products (products with variance)
  SELECT array_agg(
    jsonb_build_object(
      'product_id', ad.product_id,
      'product_name', p.name,
      'product_code', p.product_code,
      'variance_qty', ad.variance_qty,
      'variance_value', ad.variance_value,
      'variance_type', CASE 
        WHEN ad.variance_qty > 0 THEN 'shortage'
        WHEN ad.variance_qty < 0 THEN 'excess'
        ELSE 'match'
      END
    )
  ) INTO v_mischievous_products
  FROM audit_details ad
  JOIN products p ON ad.product_id = p.id
  WHERE ad.audit_id = p_audit_id AND ABS(ad.variance_qty) > 0
  ORDER BY ABS(ad.variance_value) DESC;

  RETURN QUERY SELECT 
    v_total_products,
    v_audited_items,
    v_zero_loss,
    v_mischievous,
    v_shortage,
    v_excess,
    v_total_variance,
    v_total_shortage,
    v_total_excess,
    v_mischievous_products;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 5. START NEW AUDIT (WITH PHYSICAL QUANTITIES)
-- ============================================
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
    0, 0, 0, 0, 0, 0, 0, 0, 0, -- Will update later
    'completed',
    p_notes,
    p_created_by
  ) RETURNING id INTO v_audit_id;

  -- Process each product
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_physical_quantities)
  LOOP
    -- Get product details
    SELECT 
      current_stock,
      COALESCE(distributor_price, cost_price)
    INTO 
      v_system_qty,
      v_distributor_price
    FROM products
    WHERE id = (v_item->>'product_id')::UUID;

    -- Get physical quantity from input
    v_physical_qty := (v_item->>'physical_qty')::DECIMAL;

    -- Get component quantities
    SELECT COALESCE(SUM(quantity), 0) INTO v_unbilled_qty
    FROM unbilled_stock
    WHERE product_id = (v_item->>'product_id')::UUID AND status = 'pending';

    SELECT COALESCE(SUM(quantity), 0) INTO v_staff_usage_qty
    FROM staff_usage
    WHERE product_id = (v_item->>'product_id')::UUID AND status = 'approved';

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
  UPDATE audit_history
  SET 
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
$$ LANGUAGE plpgsql;

-- ============================================
-- 6. GET FINANCIAL YEARS LIST
-- ============================================
CREATE OR REPLACE FUNCTION get_financial_years()
RETURNS TABLE (financial_year TEXT, audit_count INTEGER) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    ah.financial_year,
    COUNT(*)::INTEGER as audit_count
  FROM audit_history ah
  GROUP BY ah.financial_year
  ORDER BY ah.financial_year DESC;
END;
$$ LANGUAGE plpgsql;

-- Add comment
COMMENT ON FUNCTION get_audit_history IS 'Fetch audit history with optional filters for date range, financial year, or specific product';
COMMENT ON FUNCTION get_audit_details IS 'Get complete details of a specific audit including header and all product details';
COMMENT ON FUNCTION get_product_audit_history IS 'Get audit history for a specific product showing variance trends';
COMMENT ON FUNCTION get_audit_statistics IS 'Get statistics for an audit including counts and mischievous products list';
COMMENT ON FUNCTION start_new_audit IS 'Create a new audit with physical quantities, automatically fetching other data from modules';
COMMENT ON FUNCTION get_financial_years IS 'Get list of financial years with audit counts';
