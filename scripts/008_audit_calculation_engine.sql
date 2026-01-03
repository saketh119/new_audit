-- Clear Audit Pro - Core Audit Calculation Engine
-- This file contains the main audit calculation functions

-- ============================================
-- CORE AUDIT CALCULATION FUNCTION
-- ============================================

-- Main function to calculate audit for all products
CREATE OR REPLACE FUNCTION calculate_audit_result(p_audit_date DATE DEFAULT CURRENT_DATE)
RETURNS TABLE (
  product_id UUID,
  product_name TEXT,
  product_code TEXT,
  category TEXT,
  pv DECIMAL,
  distributor_price DECIMAL,
  
  -- System Stock
  system_qty DECIMAL,
  system_value DECIMAL,
  
  -- Physical Stock Components
  shelf_stock_qty DECIMAL,
  unbilled_qty DECIMAL,
  staff_usage_qty DECIMAL,
  warehouse_due_qty DECIMAL,
  courier_qty DECIMAL,
  dynamic_qty DECIMAL,
  expired_damaged_qty DECIMAL,
  total_physical_qty DECIMAL,
  total_physical_value DECIMAL,
  
  -- Audit Result
  variance_qty DECIMAL,
  variance_value DECIMAL,
  variance_type TEXT, -- 'match', 'shortage', 'excess'
  
  -- Financial Classification
  receivable_value DECIMAL, -- Unbilled
  expense_value DECIMAL, -- Staff usage
  loss_value DECIMAL, -- Expired/Damaged
  in_transit_value DECIMAL -- Courier
) AS $$
BEGIN
  RETURN QUERY
  WITH product_data AS (
    SELECT 
      p.id,
      p.name,
      p.product_code,
      p.category,
      p.pv,
      p.distributor_price,
      p.current_stock as system_qty,
      (p.current_stock * p.distributor_price) as system_value
    FROM products p
  ),
  unbilled_summary AS (
    SELECT 
      product_id,
      SUM(quantity) as unbilled_qty,
      SUM(total_value) as unbilled_value
    FROM unbilled_stock
    WHERE status = 'pending'
    GROUP BY product_id
  ),
  staff_summary AS (
    SELECT 
      product_id,
      SUM(quantity) as staff_qty
    FROM staff_usage
    WHERE status IN ('pending', 'approved')
      AND (salary_deduction_status IS NULL OR salary_deduction_status = 'pending')
    GROUP BY product_id
  ),
  warehouse_summary AS (
    SELECT 
      product_id,
      SUM(quantity) as warehouse_qty
    FROM warehouse_due
    WHERE status = 'pending'
    GROUP BY product_id
  ),
  courier_summary AS (
    SELECT 
      product_id,
      SUM(quantity) as courier_qty
    FROM courier_stock
    WHERE status = 'in_transit'
    GROUP BY product_id
  ),
  dynamic_summary AS (
    SELECT 
      product_id,
      SUM(quantity) as dynamic_qty
    FROM dynamic_adjustment_stock
    WHERE status = 'pending'
    GROUP BY product_id
  ),
  expired_summary AS (
    SELECT 
      product_id,
      SUM(quantity) as expired_qty,
      SUM(loss_value) as expired_value
    FROM expired_damaged_stock
    WHERE status IN ('pending', 'approved')
    GROUP BY product_id
  ),
  closing_summary AS (
    SELECT 
      cs.product_id,
      cs.quantity as shelf_qty
    FROM closing_stock cs
    WHERE cs.closing_date = p_audit_date
  )
  SELECT 
    pd.id,
    pd.name,
    pd.product_code,
    pd.category,
    pd.pv,
    pd.distributor_price,
    
    -- System Stock
    pd.system_qty,
    pd.system_value,
    
    -- Physical Stock Components
    COALESCE(cs.shelf_qty, 0) as shelf_stock_qty,
    COALESCE(ub.unbilled_qty, 0) as unbilled_qty,
    COALESCE(su.staff_qty, 0) as staff_usage_qty,
    COALESCE(wd.warehouse_qty, 0) as warehouse_due_qty,
    COALESCE(co.courier_qty, 0) as courier_qty,
    COALESCE(dy.dynamic_qty, 0) as dynamic_qty,
    COALESCE(ex.expired_qty, 0) as expired_damaged_qty,
    
    -- Total Physical = Shelf + Unbilled + Staff + Warehouse + Courier + Dynamic
    (COALESCE(cs.shelf_qty, 0) + COALESCE(ub.unbilled_qty, 0) + COALESCE(su.staff_qty, 0) + 
     COALESCE(wd.warehouse_qty, 0) + COALESCE(co.courier_qty, 0) + COALESCE(dy.dynamic_qty, 0)) as total_physical_qty,
    
    ((COALESCE(cs.shelf_qty, 0) + COALESCE(ub.unbilled_qty, 0) + COALESCE(su.staff_qty, 0) + 
      COALESCE(wd.warehouse_qty, 0) + COALESCE(co.courier_qty, 0) + COALESCE(dy.dynamic_qty, 0)) * pd.distributor_price) as total_physical_value,
    
    -- Audit Variance = System - Total Physical
    (pd.system_qty - (COALESCE(cs.shelf_qty, 0) + COALESCE(ub.unbilled_qty, 0) + COALESCE(su.staff_qty, 0) + 
                      COALESCE(wd.warehouse_qty, 0) + COALESCE(co.courier_qty, 0) + COALESCE(dy.dynamic_qty, 0))) as variance_qty,
    
    ((pd.system_qty - (COALESCE(cs.shelf_qty, 0) + COALESCE(ub.unbilled_qty, 0) + COALESCE(su.staff_qty, 0) + 
                       COALESCE(wd.warehouse_qty, 0) + COALESCE(co.courier_qty, 0) + COALESCE(dy.dynamic_qty, 0))) * pd.distributor_price) as variance_value,
    
    -- Variance Type
    CASE 
      WHEN ABS(pd.system_qty - (COALESCE(cs.shelf_qty, 0) + COALESCE(ub.unbilled_qty, 0) + COALESCE(su.staff_qty, 0) + 
                                COALESCE(wd.warehouse_qty, 0) + COALESCE(co.courier_qty, 0) + COALESCE(dy.dynamic_qty, 0))) < 0.01 
      THEN 'match'
      WHEN pd.system_qty > (COALESCE(cs.shelf_qty, 0) + COALESCE(ub.unbilled_qty, 0) + COALESCE(su.staff_qty, 0) + 
                           COALESCE(wd.warehouse_qty, 0) + COALESCE(co.courier_qty, 0) + COALESCE(dy.dynamic_qty, 0)) 
      THEN 'shortage'
      ELSE 'excess'
    END as variance_type,
    
    -- Financial Classification
    COALESCE(ub.unbilled_value, 0) as receivable_value,
    (COALESCE(su.staff_qty, 0) * pd.distributor_price) as expense_value,
    COALESCE(ex.expired_value, 0) as loss_value,
    (COALESCE(co.courier_qty, 0) * pd.distributor_price) as in_transit_value
    
  FROM product_data pd
  LEFT JOIN unbilled_summary ub ON pd.id = ub.product_id
  LEFT JOIN staff_summary su ON pd.id = su.product_id
  LEFT JOIN warehouse_summary wd ON pd.id = wd.product_id
  LEFT JOIN courier_summary co ON pd.id = co.product_id
  LEFT JOIN dynamic_summary dy ON pd.id = dy.product_id
  LEFT JOIN expired_summary ex ON pd.id = ex.product_id
  LEFT JOIN closing_summary cs ON pd.id = cs.product_id
  ORDER BY pd.name;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- SAVE AUDIT SNAPSHOT
-- ============================================

CREATE OR REPLACE FUNCTION save_audit_snapshot(
  p_audit_date DATE,
  p_financial_year TEXT,
  p_audit_period TEXT,
  p_created_by UUID
)
RETURNS UUID AS $$
DECLARE
  v_audit_id UUID;
  v_total_system_qty DECIMAL := 0;
  v_total_physical_qty DECIMAL := 0;
  v_total_system_value DECIMAL := 0;
  v_total_physical_value DECIMAL := 0;
  v_shortage_qty DECIMAL := 0;
  v_shortage_value DECIMAL := 0;
  v_excess_qty DECIMAL := 0;
  v_excess_value DECIMAL := 0;
BEGIN
  -- Create audit header
  INSERT INTO audit_history (
    audit_date, financial_year, audit_period,
    total_system_stock_qty, total_physical_stock_qty,
    total_system_value, total_physical_value,
    shortage_qty, shortage_value,
    excess_qty, excess_value,
    net_loss, created_by
  )
  SELECT 
    p_audit_date,
    p_financial_year,
    p_audit_period,
    SUM(system_qty),
    SUM(total_physical_qty),
    SUM(system_value),
    SUM(total_physical_value),
    SUM(CASE WHEN variance_type = 'shortage' THEN ABS(variance_qty) ELSE 0 END),
    SUM(CASE WHEN variance_type = 'shortage' THEN ABS(variance_value) ELSE 0 END),
    SUM(CASE WHEN variance_type = 'excess' THEN variance_qty ELSE 0 END),
    SUM(CASE WHEN variance_type = 'excess' THEN variance_value ELSE 0 END),
    SUM(variance_value),
    p_created_by
  FROM calculate_audit_result(p_audit_date)
  RETURNING id INTO v_audit_id;
  
  -- Insert audit details
  INSERT INTO audit_details (
    audit_id, product_id, system_qty, physical_qty,
    unbilled_qty, staff_usage_qty, warehouse_due_qty,
    dynamic_qty, courier_qty, expired_damaged_qty,
    variance_qty, variance_value, distributor_price
  )
  SELECT 
    v_audit_id,
    product_id,
    system_qty,
    total_physical_qty,
    unbilled_qty,
    staff_usage_qty,
    warehouse_due_qty,
    dynamic_qty,
    courier_qty,
    expired_damaged_qty,
    variance_qty,
    variance_value,
    distributor_price
  FROM calculate_audit_result(p_audit_date);
  
  RETURN v_audit_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- AUDIT COMPARISON FUNCTION
-- ============================================

CREATE OR REPLACE FUNCTION compare_audits(
  p_current_audit_id UUID,
  p_previous_audit_id UUID
)
RETURNS TABLE (
  product_id UUID,
  product_name TEXT,
  previous_variance_qty DECIMAL,
  current_variance_qty DECIMAL,
  qty_change DECIMAL,
  qty_change_pct DECIMAL,
  previous_variance_value DECIMAL,
  current_variance_value DECIMAL,
  value_change DECIMAL,
  value_change_pct DECIMAL,
  trend TEXT -- 'improved', 'deteriorated', 'stable'
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COALESCE(curr.product_id, prev.product_id) as product_id,
    p.name as product_name,
    COALESCE(prev.variance_qty, 0) as previous_variance_qty,
    COALESCE(curr.variance_qty, 0) as current_variance_qty,
    (COALESCE(curr.variance_qty, 0) - COALESCE(prev.variance_qty, 0)) as qty_change,
    CASE 
      WHEN prev.variance_qty = 0 THEN 0
      ELSE ((COALESCE(curr.variance_qty, 0) - COALESCE(prev.variance_qty, 0)) / ABS(prev.variance_qty) * 100)
    END as qty_change_pct,
    COALESCE(prev.variance_value, 0) as previous_variance_value,
    COALESCE(curr.variance_value, 0) as current_variance_value,
    (COALESCE(curr.variance_value, 0) - COALESCE(prev.variance_value, 0)) as value_change,
    CASE 
      WHEN prev.variance_value = 0 THEN 0
      ELSE ((COALESCE(curr.variance_value, 0) - COALESCE(prev.variance_value, 0)) / ABS(prev.variance_value) * 100)
    END as value_change_pct,
    CASE 
      WHEN ABS(COALESCE(curr.variance_value, 0)) < ABS(COALESCE(prev.variance_value, 0)) THEN 'improved'
      WHEN ABS(COALESCE(curr.variance_value, 0)) > ABS(COALESCE(prev.variance_value, 0)) THEN 'deteriorated'
      ELSE 'stable'
    END as trend
  FROM audit_details curr
  FULL OUTER JOIN audit_details prev ON curr.product_id = prev.product_id
  LEFT JOIN products p ON COALESCE(curr.product_id, prev.product_id) = p.id
  WHERE curr.audit_id = p_current_audit_id 
    AND prev.audit_id = p_previous_audit_id
  ORDER BY ABS(COALESCE(curr.variance_value, 0) - COALESCE(prev.variance_value, 0)) DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- GET FINANCIAL SUMMARY
-- ============================================

CREATE OR REPLACE FUNCTION get_financial_summary(p_audit_date DATE DEFAULT CURRENT_DATE)
RETURNS TABLE (
  total_receivable DECIMAL,
  total_expense DECIMAL,
  total_loss DECIMAL,
  total_in_transit DECIMAL,
  net_shortage_value DECIMAL,
  net_excess_value DECIMAL,
  net_impact DECIMAL
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    SUM(receivable_value) as total_receivable,
    SUM(expense_value) as total_expense,
    SUM(loss_value) as total_loss,
    SUM(in_transit_value) as total_in_transit,
    SUM(CASE WHEN variance_type = 'shortage' THEN ABS(variance_value) ELSE 0 END) as net_shortage_value,
    SUM(CASE WHEN variance_type = 'excess' THEN variance_value ELSE 0 END) as net_excess_value,
    SUM(variance_value) as net_impact
  FROM calculate_audit_result(p_audit_date);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- PV ARRESTMENT FUNCTION
-- ============================================

CREATE OR REPLACE FUNCTION find_pv_combinations(
  p_target_pv DECIMAL,
  p_max_combinations INTEGER DEFAULT 3,
  p_tolerance DECIMAL DEFAULT 2.0
)
RETURNS TABLE (
  combination_number INTEGER,
  products_json JSONB,
  total_pv DECIMAL,
  pv_difference DECIMAL
) AS $$
DECLARE
  v_counter INTEGER := 0;
BEGIN
  -- Simple 2-product combinations
  FOR combination_number, products_json, total_pv, pv_difference IN
    SELECT 
      ROW_NUMBER() OVER (ORDER BY ABS((p1.pv + p2.pv) - p_target_pv)) as combo_num,
      jsonb_build_array(
        jsonb_build_object('id', p1.id, 'name', p1.name, 'pv', p1.pv, 'qty', 1),
        jsonb_build_object('id', p2.id, 'name', p2.name, 'pv', p2.pv, 'qty', 1)
      ) as products,
      (p1.pv + p2.pv) as total,
      ABS((p1.pv + p2.pv) - p_target_pv) as diff
    FROM products p1
    CROSS JOIN products p2
    WHERE p1.id < p2.id
      AND p1.current_stock > 0
      AND p2.current_stock > 0
      AND ABS((p1.pv + p2.pv) - p_target_pv) <= p_tolerance
    ORDER BY diff
    LIMIT p_max_combinations
  LOOP
    RETURN NEXT;
  END LOOP;
  
  -- 3-product combinations if needed
  IF NOT FOUND THEN
    FOR combination_number, products_json, total_pv, pv_difference IN
      SELECT 
        ROW_NUMBER() OVER (ORDER BY ABS((p1.pv + p2.pv + p3.pv) - p_target_pv)) as combo_num,
        jsonb_build_array(
          jsonb_build_object('id', p1.id, 'name', p1.name, 'pv', p1.pv, 'qty', 1),
          jsonb_build_object('id', p2.id, 'name', p2.name, 'pv', p2.pv, 'qty', 1),
          jsonb_build_object('id', p3.id, 'name', p3.name, 'pv', p3.pv, 'qty', 1)
        ) as products,
        (p1.pv + p2.pv + p3.pv) as total,
        ABS((p1.pv + p2.pv + p3.pv) - p_target_pv) as diff
      FROM products p1
      CROSS JOIN products p2
      CROSS JOIN products p3
      WHERE p1.id < p2.id AND p2.id < p3.id
        AND p1.current_stock > 0
        AND p2.current_stock > 0
        AND p3.current_stock > 0
        AND ABS((p1.pv + p2.pv + p3.pv) - p_target_pv) <= p_tolerance
      ORDER BY diff
      LIMIT p_max_combinations
    LOOP
      RETURN NEXT;
    END LOOP;
  END IF;
  
  RETURN;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- GET EXTRA PRODUCTS (Excess Stock)
-- ============================================

CREATE OR REPLACE FUNCTION get_extra_products()
RETURNS TABLE (
  product_id UUID,
  product_name TEXT,
  product_code TEXT,
  excess_qty DECIMAL,
  pv DECIMAL,
  distributor_price DECIMAL,
  excess_value DECIMAL
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    car.product_id,
    car.product_name,
    car.product_code,
    car.variance_qty as excess_qty,
    car.pv,
    car.distributor_price,
    car.variance_value as excess_value
  FROM calculate_audit_result() car
  WHERE car.variance_type = 'excess'
    AND car.variance_qty > 0
  ORDER BY car.variance_qty DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- GRANT PERMISSIONS
-- ============================================

GRANT EXECUTE ON FUNCTION calculate_audit_result TO authenticated;
GRANT EXECUTE ON FUNCTION save_audit_snapshot TO authenticated;
GRANT EXECUTE ON FUNCTION compare_audits TO authenticated;
GRANT EXECUTE ON FUNCTION get_financial_summary TO authenticated;
GRANT EXECUTE ON FUNCTION find_pv_combinations TO authenticated;
GRANT EXECUTE ON FUNCTION get_extra_products TO authenticated;
