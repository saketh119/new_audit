-- ============================================
-- COMPREHENSIVE AUDIT SYSTEM
-- Implements exact formula and requirements
-- ============================================

-- Drop existing if needed
DROP TABLE IF EXISTS audit_sessions CASCADE;
DROP TABLE IF EXISTS audit_session_products CASCADE;
DROP TABLE IF EXISTS audit_approvals CASCADE;
DROP TABLE IF EXISTS audit_activity_logs CASCADE;
DROP FUNCTION IF EXISTS start_audit_session CASCADE;
DROP FUNCTION IF EXISTS calculate_audit_difference CASCADE;
DROP FUNCTION IF EXISTS approve_audit_session CASCADE;
DROP FUNCTION IF EXISTS get_audit_comparison CASCADE;

-- ============================================
-- 1. AUDIT SESSIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS audit_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_number TEXT UNIQUE NOT NULL,
  audit_date DATE NOT NULL,
  financial_year TEXT NOT NULL,
  audit_period TEXT NOT NULL,
  
  -- Excel metadata
  excel_file_name TEXT,
  excel_uploaded_at TIMESTAMPTZ,
  total_products_in_excel INTEGER DEFAULT 0,
  
  -- Totals
  total_system_qty DECIMAL(15,3) DEFAULT 0,
  total_system_value DECIMAL(15,2) DEFAULT 0,
  total_physical_qty DECIMAL(15,3) DEFAULT 0,
  total_physical_value DECIMAL(15,2) DEFAULT 0,
  
  -- Shortage/Excess
  total_shortage_qty DECIMAL(15,3) DEFAULT 0,
  total_shortage_value DECIMAL(15,2) DEFAULT 0,
  total_excess_qty DECIMAL(15,3) DEFAULT 0,
  total_excess_value DECIMAL(15,2) DEFAULT 0,
  net_impact DECIMAL(15,2) DEFAULT 0,
  
  -- Financial mapping
  total_receivable DECIMAL(15,2) DEFAULT 0, -- Unbilled
  total_expense DECIMAL(15,2) DEFAULT 0, -- Staff usage
  total_loss DECIMAL(15,2) DEFAULT 0, -- Expired/Damaged
  total_in_transit DECIMAL(15,2) DEFAULT 0, -- Courier
  
  -- Status
  status TEXT DEFAULT 'draft', -- draft, in_progress, submitted, approved, locked
  is_locked BOOLEAN DEFAULT FALSE,
  
  -- Audit control
  modules_disabled BOOLEAN DEFAULT FALSE,
  
  -- Users
  created_by UUID REFERENCES auth.users(id),
  approved_by UUID REFERENCES auth.users(id),
  approved_at TIMESTAMPTZ,
  
  -- Notes
  notes TEXT,
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  locked_at TIMESTAMPTZ
);

CREATE INDEX idx_audit_sessions_date ON audit_sessions(audit_date DESC);
CREATE INDEX idx_audit_sessions_status ON audit_sessions(status);
CREATE INDEX idx_audit_sessions_fy ON audit_sessions(financial_year);

-- ============================================
-- 2. AUDIT SESSION PRODUCTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS audit_session_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  audit_session_id UUID NOT NULL REFERENCES audit_sessions(id) ON DELETE CASCADE,
  
  -- Product info
  product_id UUID REFERENCES products(id),
  product_code TEXT NOT NULL,
  product_name TEXT NOT NULL,
  is_new_product BOOLEAN DEFAULT FALSE, -- Flag for products not in DB
  
  -- From Excel (Read-only)
  system_qty DECIMAL(15,3) NOT NULL,
  distributor_price DECIMAL(15,2) NOT NULL,
  system_value DECIMAL(15,2) GENERATED ALWAYS AS (system_qty * distributor_price) STORED,
  
  -- Physical count (User enters)
  normal_shelf_qty DECIMAL(15,3) DEFAULT 0,
  
  -- Auto-fetched from other tables
  unbilled_qty DECIMAL(15,3) DEFAULT 0,
  staff_usage_qty DECIMAL(15,3) DEFAULT 0,
  courier_qty DECIMAL(15,3) DEFAULT 0,
  expired_damaged_qty DECIMAL(15,3) DEFAULT 0,
  warehouse_due_qty DECIMAL(15,3) DEFAULT 0,
  dynamic_adjustment_qty DECIMAL(15,3) DEFAULT 0,
  
  -- FORMULA: Final Physical = Sum of all physical types
  final_physical_qty DECIMAL(15,3) GENERATED ALWAYS AS (
    normal_shelf_qty + 
    unbilled_qty + 
    staff_usage_qty + 
    courier_qty + 
    expired_damaged_qty + 
    warehouse_due_qty + 
    dynamic_adjustment_qty
  ) STORED,
  
  -- FORMULA: Audit Difference = System - Final Physical
  audit_difference DECIMAL(15,3) GENERATED ALWAYS AS (
    system_qty - (
      normal_shelf_qty + 
      unbilled_qty + 
      staff_usage_qty + 
      courier_qty + 
      expired_damaged_qty + 
      warehouse_due_qty + 
      dynamic_adjustment_qty
    )
  ) STORED,
  
  -- FORMULA: Financial Impact = Difference × DP
  financial_impact DECIMAL(15,2) GENERATED ALWAYS AS (
    (system_qty - (
      normal_shelf_qty + 
      unbilled_qty + 
      staff_usage_qty + 
      courier_qty + 
      expired_damaged_qty + 
      warehouse_due_qty + 
      dynamic_adjustment_qty
    )) * distributor_price
  ) STORED,
  
  -- Classification
  result_status TEXT GENERATED ALWAYS AS (
    CASE 
      WHEN system_qty - (
        normal_shelf_qty + 
        unbilled_qty + 
        staff_usage_qty + 
        courier_qty + 
        expired_damaged_qty + 
        warehouse_due_qty + 
        dynamic_adjustment_qty
      ) = 0 THEN 'exact_match'
      WHEN system_qty - (
        normal_shelf_qty + 
        unbilled_qty + 
        staff_usage_qty + 
        courier_qty + 
        expired_damaged_qty + 
        warehouse_due_qty + 
        dynamic_adjustment_qty
      ) > 0 THEN 'shortage'
      ELSE 'excess'
    END
  ) STORED,
  
  -- Financial mapping values
  receivable_value DECIMAL(15,2) GENERATED ALWAYS AS (unbilled_qty * distributor_price) STORED,
  expense_value DECIMAL(15,2) GENERATED ALWAYS AS (staff_usage_qty * distributor_price) STORED,
  loss_value DECIMAL(15,2) GENERATED ALWAYS AS (expired_damaged_qty * distributor_price) STORED,
  in_transit_value DECIMAL(15,2) GENERATED ALWAYS AS (courier_qty * distributor_price) STORED,
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_audit_products_session ON audit_session_products(audit_session_id);
CREATE INDEX idx_audit_products_code ON audit_session_products(product_code);
CREATE INDEX idx_audit_products_status ON audit_session_products(result_status);

-- ============================================
-- 3. AUDIT APPROVALS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS audit_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  audit_session_id UUID NOT NULL REFERENCES audit_sessions(id) ON DELETE CASCADE,
  approved_by UUID NOT NULL REFERENCES auth.users(id),
  approval_level TEXT, -- manager, admin, owner
  approval_notes TEXT,
  approved_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 4. AUDIT ACTIVITY LOGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS audit_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  audit_session_id UUID NOT NULL REFERENCES audit_sessions(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id),
  action TEXT NOT NULL, -- created, excel_uploaded, product_updated, submitted, approved, locked
  details JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_session ON audit_activity_logs(audit_session_id);
CREATE INDEX idx_audit_logs_action ON audit_activity_logs(action);

-- ============================================
-- 5. FUNCTION: START AUDIT SESSION
-- ============================================
CREATE OR REPLACE FUNCTION start_audit_session(
  p_audit_date DATE,
  p_financial_year TEXT,
  p_audit_period TEXT,
  p_created_by UUID
)
RETURNS UUID AS $$
DECLARE
  v_session_id UUID;
  v_session_number TEXT;
BEGIN
  -- Generate session number
  v_session_number := 'AUD-' || TO_CHAR(p_audit_date, 'YYYYMMDD') || '-' || 
                      LPAD(NEXTVAL('audit_session_seq')::TEXT, 4, '0');
  
  -- Create session
  INSERT INTO audit_sessions (
    session_number,
    audit_date,
    financial_year,
    audit_period,
    created_by,
    status
  ) VALUES (
    v_session_number,
    p_audit_date,
    p_financial_year,
    p_audit_period,
    p_created_by,
    'draft'
  ) RETURNING id INTO v_session_id;
  
  -- Log activity
  INSERT INTO audit_activity_logs (audit_session_id, user_id, action, details)
  VALUES (v_session_id, p_created_by, 'created', jsonb_build_object('session_number', v_session_number));
  
  RETURN v_session_id;
END;
$$ LANGUAGE plpgsql;

-- Create sequence for session numbers
CREATE SEQUENCE IF NOT EXISTS audit_session_seq START 1;

-- ============================================
-- 6. FUNCTION: LOAD EXCEL DATA
-- ============================================
CREATE OR REPLACE FUNCTION load_excel_audit_data(
  p_session_id UUID,
  p_excel_file_name TEXT,
  p_products JSONB, -- Array of {product_code, product_name, system_qty, dp}
  p_user_id UUID
)
RETURNS TABLE (
  loaded_count INTEGER,
  new_products_count INTEGER,
  matched_count INTEGER
) AS $$
DECLARE
  v_product JSONB;
  v_product_id UUID;
  v_is_new BOOLEAN;
  v_loaded INTEGER := 0;
  v_new INTEGER := 0;
  v_matched INTEGER := 0;
BEGIN
  -- Update session
  UPDATE audit_sessions
  SET excel_file_name = p_excel_file_name,
      excel_uploaded_at = NOW(),
      total_products_in_excel = jsonb_array_length(p_products),
      status = 'in_progress'
  WHERE id = p_session_id;
  
  -- Process each product from Excel
  FOR v_product IN SELECT * FROM jsonb_array_elements(p_products)
  LOOP
    -- Try to match by product code
    SELECT id INTO v_product_id
    FROM products
    WHERE product_code = v_product->>'product_code';
    
    IF v_product_id IS NULL THEN
      v_is_new := TRUE;
      v_new := v_new + 1;
    ELSE
      v_is_new := FALSE;
      v_matched := v_matched + 1;
    END IF;
    
    -- Insert into audit products
    INSERT INTO audit_session_products (
      audit_session_id,
      product_id,
      product_code,
      product_name,
      is_new_product,
      system_qty,
      distributor_price
    ) VALUES (
      p_session_id,
      v_product_id,
      v_product->>'product_code',
      v_product->>'product_name',
      v_is_new,
      (v_product->>'system_qty')::DECIMAL,
      (v_product->>'dp')::DECIMAL
    );
    
    v_loaded := v_loaded + 1;
  END LOOP;
  
  -- Log activity
  INSERT INTO audit_activity_logs (audit_session_id, user_id, action, details)
  VALUES (p_session_id, p_user_id, 'excel_uploaded', jsonb_build_object(
    'file_name', p_excel_file_name,
    'total_products', v_loaded,
    'new_products', v_new,
    'matched_products', v_matched
  ));
  
  RETURN QUERY SELECT v_loaded, v_new, v_matched;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 7. FUNCTION: AUTO-FETCH STOCK DATA
-- ============================================
CREATE OR REPLACE FUNCTION auto_fetch_stock_data(
  p_session_id UUID,
  p_product_code TEXT
)
RETURNS VOID AS $$
DECLARE
  v_product_id UUID;
  v_unbilled DECIMAL;
  v_staff_usage DECIMAL;
  v_warehouse_due DECIMAL;
  v_expired_damaged DECIMAL;
  v_dynamic DECIMAL;
BEGIN
  -- Get product ID
  SELECT product_id INTO v_product_id
  FROM audit_session_products
  WHERE audit_session_id = p_session_id AND product_code = p_product_code;
  
  IF v_product_id IS NOT NULL THEN
    -- Fetch unbilled stock
    SELECT COALESCE(SUM(quantity), 0) INTO v_unbilled
    FROM unbilled_stock
    WHERE product_id = v_product_id AND status = 'pending';
    
    -- Fetch staff usage
    SELECT COALESCE(SUM(quantity), 0) INTO v_staff_usage
    FROM staff_usage
    WHERE product_id = v_product_id AND usage_date >= CURRENT_DATE - INTERVAL '30 days';
    
    -- Fetch warehouse due
    SELECT COALESCE(SUM(quantity), 0) INTO v_warehouse_due
    FROM warehouse_due
    WHERE product_id = v_product_id AND status = 'pending';
    
    -- Fetch expired/damaged
    SELECT COALESCE(SUM(quantity), 0) INTO v_expired_damaged
    FROM expired_damaged_stock
    WHERE product_id = v_product_id;
    
    -- Fetch dynamic adjustments
    SELECT COALESCE(SUM(adjustment_quantity), 0) INTO v_dynamic
    FROM closing_stock
    WHERE product_id = v_product_id AND adjustment_type IN ('billing', 'dynamic');
    
    -- Update audit product
    UPDATE audit_session_products
    SET 
      unbilled_qty = v_unbilled,
      staff_usage_qty = v_staff_usage,
      warehouse_due_qty = v_warehouse_due,
      expired_damaged_qty = v_expired_damaged,
      dynamic_adjustment_qty = v_dynamic,
      updated_at = NOW()
    WHERE audit_session_id = p_session_id AND product_code = p_product_code;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 8. FUNCTION: UPDATE SESSION TOTALS
-- ============================================
CREATE OR REPLACE FUNCTION update_audit_session_totals(p_session_id UUID)
RETURNS VOID AS $$
BEGIN
  UPDATE audit_sessions s
  SET 
    total_system_qty = COALESCE((SELECT SUM(system_qty) FROM audit_session_products WHERE audit_session_id = p_session_id), 0),
    total_system_value = COALESCE((SELECT SUM(system_value) FROM audit_session_products WHERE audit_session_id = p_session_id), 0),
    total_physical_qty = COALESCE((SELECT SUM(final_physical_qty) FROM audit_session_products WHERE audit_session_id = p_session_id), 0),
    total_physical_value = COALESCE((SELECT SUM(final_physical_qty * distributor_price) FROM audit_session_products WHERE audit_session_id = p_session_id), 0),
    total_shortage_qty = COALESCE((SELECT SUM(ABS(audit_difference)) FROM audit_session_products WHERE audit_session_id = p_session_id AND result_status = 'shortage'), 0),
    total_shortage_value = COALESCE((SELECT SUM(ABS(financial_impact)) FROM audit_session_products WHERE audit_session_id = p_session_id AND result_status = 'shortage'), 0),
    total_excess_qty = COALESCE((SELECT SUM(ABS(audit_difference)) FROM audit_session_products WHERE audit_session_id = p_session_id AND result_status = 'excess'), 0),
    total_excess_value = COALESCE((SELECT SUM(ABS(financial_impact)) FROM audit_session_products WHERE audit_session_id = p_session_id AND result_status = 'excess'), 0),
    net_impact = COALESCE((SELECT SUM(financial_impact) FROM audit_session_products WHERE audit_session_id = p_session_id), 0),
    total_receivable = COALESCE((SELECT SUM(receivable_value) FROM audit_session_products WHERE audit_session_id = p_session_id), 0),
    total_expense = COALESCE((SELECT SUM(expense_value) FROM audit_session_products WHERE audit_session_id = p_session_id), 0),
    total_loss = COALESCE((SELECT SUM(loss_value) FROM audit_session_products WHERE audit_session_id = p_session_id), 0),
    total_in_transit = COALESCE((SELECT SUM(in_transit_value) FROM audit_session_products WHERE audit_session_id = p_session_id), 0),
    updated_at = NOW()
  WHERE id = p_session_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 9. FUNCTION: APPROVE AUDIT
-- ============================================
CREATE OR REPLACE FUNCTION approve_audit_session(
  p_session_id UUID,
  p_approved_by UUID,
  p_approval_level TEXT,
  p_notes TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
  v_current_status TEXT;
BEGIN
  -- Check current status
  SELECT status INTO v_current_status FROM audit_sessions WHERE id = p_session_id;
  
  IF v_current_status != 'submitted' THEN
    RAISE EXCEPTION 'Audit must be submitted before approval';
  END IF;
  
  -- Insert approval record
  INSERT INTO audit_approvals (audit_session_id, approved_by, approval_level, approval_notes)
  VALUES (p_session_id, p_approved_by, p_approval_level, p_notes);
  
  -- Update session
  UPDATE audit_sessions
  SET 
    status = 'approved',
    approved_by = p_approved_by,
    approved_at = NOW(),
    is_locked = TRUE,
    locked_at = NOW()
  WHERE id = p_session_id;
  
  -- Log activity
  INSERT INTO audit_activity_logs (audit_session_id, user_id, action, details)
  VALUES (p_session_id, p_approved_by, 'approved', jsonb_build_object('level', p_approval_level));
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 10. FUNCTION: GET AUDIT COMPARISON
-- ============================================
CREATE OR REPLACE FUNCTION get_audit_comparison(
  p_current_session_id UUID,
  p_previous_session_id UUID
)
RETURNS TABLE (
  product_code TEXT,
  product_name TEXT,
  current_system_qty DECIMAL,
  previous_system_qty DECIMAL,
  qty_change DECIMAL,
  current_shortage DECIMAL,
  previous_shortage DECIMAL,
  shortage_change DECIMAL,
  current_value_impact DECIMAL,
  previous_value_impact DECIMAL,
  value_change DECIMAL,
  improvement_status TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COALESCE(c.product_code, p.product_code) as product_code,
    COALESCE(c.product_name, p.product_name) as product_name,
    COALESCE(c.system_qty, 0) as current_system_qty,
    COALESCE(p.system_qty, 0) as previous_system_qty,
    COALESCE(c.system_qty, 0) - COALESCE(p.system_qty, 0) as qty_change,
    COALESCE(c.audit_difference, 0) as current_shortage,
    COALESCE(p.audit_difference, 0) as previous_shortage,
    COALESCE(c.audit_difference, 0) - COALESCE(p.audit_difference, 0) as shortage_change,
    COALESCE(c.financial_impact, 0) as current_value_impact,
    COALESCE(p.financial_impact, 0) as previous_value_impact,
    COALESCE(c.financial_impact, 0) - COALESCE(p.financial_impact, 0) as value_change,
    CASE 
      WHEN COALESCE(c.audit_difference, 0) < COALESCE(p.audit_difference, 0) THEN 'improved'
      WHEN COALESCE(c.audit_difference, 0) > COALESCE(p.audit_difference, 0) THEN 'deteriorated'
      ELSE 'same'
    END as improvement_status
  FROM audit_session_products c
  FULL OUTER JOIN audit_session_products p 
    ON c.product_code = p.product_code
  WHERE c.audit_session_id = p_current_session_id
    AND p.audit_session_id = p_previous_session_id
  ORDER BY ABS(COALESCE(c.financial_impact, 0) - COALESCE(p.financial_impact, 0)) DESC;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 11. TRIGGERS
-- ============================================

-- Auto-update session totals on product change
CREATE OR REPLACE FUNCTION trigger_update_session_totals()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM update_audit_session_totals(NEW.audit_session_id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_product_changed
AFTER INSERT OR UPDATE ON audit_session_products
FOR EACH ROW
EXECUTE FUNCTION trigger_update_session_totals();

-- Log all product updates
CREATE OR REPLACE FUNCTION trigger_log_product_update()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO audit_activity_logs (audit_session_id, action, details)
  VALUES (NEW.audit_session_id, 'product_updated', jsonb_build_object(
    'product_code', NEW.product_code,
    'normal_shelf_qty', NEW.normal_shelf_qty
  ));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_product_updated
AFTER UPDATE ON audit_session_products
FOR EACH ROW
WHEN (OLD.normal_shelf_qty IS DISTINCT FROM NEW.normal_shelf_qty)
EXECUTE FUNCTION trigger_log_product_update();

-- Grant permissions
GRANT ALL ON audit_sessions TO authenticated;
GRANT ALL ON audit_session_products TO authenticated;
GRANT ALL ON audit_approvals TO authenticated;
GRANT ALL ON audit_activity_logs TO authenticated;

COMMENT ON TABLE audit_sessions IS 'Complete audit sessions with exact formula implementation';
COMMENT ON TABLE audit_session_products IS 'Product-level audit data with automatic calculations';
COMMENT ON COLUMN audit_session_products.final_physical_qty IS 'Auto-calculated: Sum of all physical stock types';
COMMENT ON COLUMN audit_session_products.audit_difference IS 'Auto-calculated: System Qty - Final Physical Qty';
COMMENT ON COLUMN audit_session_products.financial_impact IS 'Auto-calculated: Audit Difference × Distributor Price';
