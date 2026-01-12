-- RUN THIS IN SUPABASE SQL EDITOR
-- This creates the get_audit_history function to display audit history

-- Drop existing functions first to avoid signature conflicts
DROP FUNCTION IF EXISTS get_audit_history(DATE, DATE, TEXT, UUID);
DROP FUNCTION IF EXISTS get_audit_details(UUID);
DROP FUNCTION IF EXISTS get_audit_statistics(UUID);

-- ============================================
-- GET AUDIT HISTORY WITH FILTERS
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION get_audit_history TO authenticated;

-- ============================================
-- GET SPECIFIC AUDIT DETAILS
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

  -- Get product details with all calculation components
  SELECT array_agg(
    jsonb_build_object(
      'product_id', ad.product_id,
      'product_name', p.name,
      'product_code', p.product_code,
      'category', p.category,
      'unit', p.unit,
      'system_qty', COALESCE(ad.system_qty, 0),
      'physical_qty', COALESCE(ad.physical_qty, 0),
      'courier_qty', COALESCE(ad.courier_qty, 0),        -- Store Stock (user input)
      'unbilled_qty', COALESCE(ad.unbilled_qty, 0),
      'staff_usage_qty', COALESCE(ad.staff_usage_qty, 0),
      'warehouse_due_qty', COALESCE(ad.warehouse_due_qty, 0),
      'dynamic_qty', COALESCE(ad.dynamic_qty, 0),        -- Customer Due
      'expired_damaged_qty', COALESCE(ad.expired_damaged_qty, 0),
      'variance_qty', COALESCE(ad.variance_qty, 0),
      'variance_value', COALESCE(ad.variance_value, 0),
      'distributor_price', COALESCE(ad.distributor_price, 0),
      'variance_type', CASE 
        WHEN COALESCE(ad.variance_qty, 0) > 0 THEN 'shortage'
        WHEN COALESCE(ad.variance_qty, 0) < 0 THEN 'excess'
        ELSE 'match'
      END
    )
  ) INTO v_product_details
  FROM audit_details ad
  JOIN products p ON p.id = ad.product_id
  WHERE ad.audit_id = p_audit_id;

  RETURN QUERY SELECT v_audit_header, COALESCE(v_product_details, ARRAY[]::JSONB[]);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION get_audit_details TO authenticated;

-- ============================================
-- GET AUDIT STATISTICS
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
  mischievous_products JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    (SELECT COUNT(*)::INTEGER FROM products) as total_products,
    (SELECT COUNT(*)::INTEGER FROM audit_details WHERE audit_id = p_audit_id) as audited_items,
    (SELECT COUNT(*)::INTEGER FROM audit_details WHERE audit_id = p_audit_id AND COALESCE(variance_qty, 0) = 0) as zero_loss_items,
    (SELECT COUNT(*)::INTEGER FROM audit_details WHERE audit_id = p_audit_id AND COALESCE(variance_qty, 0) != 0) as mischievous_items,
    (SELECT COUNT(*)::INTEGER FROM audit_details WHERE audit_id = p_audit_id AND COALESCE(variance_qty, 0) > 0) as shortage_items,
    (SELECT COUNT(*)::INTEGER FROM audit_details WHERE audit_id = p_audit_id AND COALESCE(variance_qty, 0) < 0) as excess_items,
    (SELECT COALESCE(SUM(ABS(variance_value)), 0) FROM audit_details WHERE audit_id = p_audit_id) as total_variance_value,
    (SELECT COALESCE(SUM(variance_value), 0) FROM audit_details WHERE audit_id = p_audit_id AND variance_qty > 0) as total_shortage_value,
    (SELECT COALESCE(SUM(ABS(variance_value)), 0) FROM audit_details WHERE audit_id = p_audit_id AND variance_qty < 0) as total_excess_value,
    (
      SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
          'product_id', ad.product_id,
          'product_name', p.name,
          'product_code', p.product_code,
          'variance_qty', ad.variance_qty,
          'variance_value', ad.variance_value,
          'variance_type', CASE WHEN ad.variance_qty > 0 THEN 'shortage' ELSE 'excess' END
        )
      ), '[]'::jsonb)
      FROM audit_details ad
      JOIN products p ON p.id = ad.product_id
      WHERE ad.audit_id = p_audit_id AND COALESCE(ad.variance_qty, 0) != 0
    ) as mischievous_products;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION get_audit_statistics TO authenticated;

-- Test: Check if any audits exist
DO $$
DECLARE
  audit_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO audit_count FROM audit_history;
  RAISE NOTICE 'Total audits in database: %', audit_count;
END $$;
