-- ============================================
-- CORRECTED AUDIT FORMULA IMPLEMENTATION
-- Physical Stock - Customer Due = Final Physical
-- System Stock - Final Physical = Audit Difference
-- ============================================

-- Drop existing audit tables to recreate with correct formula
DROP TABLE IF EXISTS audit_activity_logs CASCADE;
DROP TABLE IF EXISTS audit_approvals CASCADE;
DROP TABLE IF EXISTS audit_session_products CASCADE;
DROP TABLE IF EXISTS audit_sessions CASCADE;

-- Drop functions
DROP FUNCTION IF EXISTS start_audit_session CASCADE;
DROP FUNCTION IF EXISTS load_excel_audit_data CASCADE;
DROP FUNCTION IF EXISTS auto_fetch_stock_data CASCADE;
DROP FUNCTION IF EXISTS approve_audit_session CASCADE;
DROP FUNCTION IF EXISTS get_audit_comparison CASCADE;

-- Drop sequence
DROP SEQUENCE IF EXISTS audit_session_seq CASCADE;

-- Create sequence for session numbers
CREATE SEQUENCE audit_session_seq START 1;

-- ============================================
-- 1. AUDIT SESSIONS TABLE
-- ============================================
CREATE TABLE audit_sessions (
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
  total_final_physical_qty DECIMAL(15,3) DEFAULT 0,
  total_final_physical_value DECIMAL(15,2) DEFAULT 0,
  
  -- Shortage/Excess
  total_shortage_qty DECIMAL(15,3) DEFAULT 0,
  total_shortage_value DECIMAL(15,2) DEFAULT 0,
  total_excess_qty DECIMAL(15,3) DEFAULT 0,
  total_excess_value DECIMAL(15,2) DEFAULT 0,
  net_impact DECIMAL(15,2) DEFAULT 0,
  
  -- Financial mapping
  total_unbilled DECIMAL(15,2) DEFAULT 0,
  total_staff_usage DECIMAL(15,2) DEFAULT 0,
  total_warehouse_due DECIMAL(15,2) DEFAULT 0,
  total_customer_due DECIMAL(15,2) DEFAULT 0,
  
  -- Status
  status TEXT DEFAULT 'draft',
  is_locked BOOLEAN DEFAULT FALSE,
  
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
-- Implements CORRECT FORMULA:
-- Physical Stock = Normal Shelf + Unbilled + Staff Usage + Warehouse Due
-- Final Physical = Physical Stock - Customer Due
-- Audit Difference = System Stock - Final Physical
-- ============================================
CREATE TABLE audit_session_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  audit_session_id UUID NOT NULL REFERENCES audit_sessions(id) ON DELETE CASCADE,
  
  -- Product info
  product_id UUID REFERENCES products(id),
  product_code TEXT NOT NULL,
  product_name TEXT NOT NULL,
  is_new_product BOOLEAN DEFAULT FALSE,
  
  -- From Excel/System (Read-only)
  system_qty DECIMAL(15,3) NOT NULL,
  distributor_price DECIMAL(15,2) NOT NULL,
  system_value DECIMAL(15,2) GENERATED ALWAYS AS (system_qty * distributor_price) STORED,
  
  -- PHYSICAL STOCK COMPONENTS (User enters + Auto-fetch)
  -- 1. Stock in store (Manual Entry)
  normal_shelf_qty DECIMAL(15,3) DEFAULT 0,
  
  -- 2. Stock given without bill (Auto-fetch from unbilled_stock)
  unbilled_qty DECIMAL(15,3) DEFAULT 0,
  
  -- 3. Stock owner/employee using (Auto-fetch from staff_usage)
  staff_usage_qty DECIMAL(15,3) DEFAULT 0,
  
  -- 4. Warehouse due stock (Auto-fetch from warehouse_due)
  warehouse_due_qty DECIMAL(15,3) DEFAULT 0,
  
  -- DEDUCTION: Customer Due Stock (Auto-fetch from customer_due_stock)
  customer_due_qty DECIMAL(15,3) DEFAULT 0,
  
  -- FORMULA 1: Physical Stock (before customer deduction)
  physical_stock_qty DECIMAL(15,3) GENERATED ALWAYS AS (
    normal_shelf_qty + 
    unbilled_qty + 
    staff_usage_qty + 
    warehouse_due_qty
  ) STORED,
  
  -- FORMULA 2: Final Physical = Physical Stock - Customer Due
  final_physical_qty DECIMAL(15,3) GENERATED ALWAYS AS (
    normal_shelf_qty + 
    unbilled_qty + 
    staff_usage_qty + 
    warehouse_due_qty - 
    customer_due_qty
  ) STORED,
  
  -- FORMULA 3: Audit Difference = System - Final Physical
  audit_difference DECIMAL(15,3) GENERATED ALWAYS AS (
    system_qty - (
      normal_shelf_qty + 
      unbilled_qty + 
      staff_usage_qty + 
      warehouse_due_qty - 
      customer_due_qty
    )
  ) STORED,
  
  -- FORMULA 4: Financial Impact = Difference × DP
  financial_impact DECIMAL(15,2) GENERATED ALWAYS AS (
    (system_qty - (
      normal_shelf_qty + 
      unbilled_qty + 
      staff_usage_qty + 
      warehouse_due_qty - 
      customer_due_qty
    )) * distributor_price
  ) STORED,
  
  -- Classification
  result_status TEXT GENERATED ALWAYS AS (
    CASE 
      WHEN system_qty - (
        normal_shelf_qty + 
        unbilled_qty + 
        staff_usage_qty + 
        warehouse_due_qty - 
        customer_due_qty
      ) = 0 THEN 'exact_match'
      WHEN system_qty - (
        normal_shelf_qty + 
        unbilled_qty + 
        staff_usage_qty + 
        warehouse_due_qty - 
        customer_due_qty
      ) > 0 THEN 'shortage'
      ELSE 'excess'
    END
  ) STORED,
  
  -- Financial values
  unbilled_value DECIMAL(15,2) GENERATED ALWAYS AS (unbilled_qty * distributor_price) STORED,
  staff_usage_value DECIMAL(15,2) GENERATED ALWAYS AS (staff_usage_qty * distributor_price) STORED,
  warehouse_due_value DECIMAL(15,2) GENERATED ALWAYS AS (warehouse_due_qty * distributor_price) STORED,
  customer_due_value DECIMAL(15,2) GENERATED ALWAYS AS (customer_due_qty * distributor_price) STORED,
  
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
CREATE TABLE audit_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  audit_session_id UUID NOT NULL REFERENCES audit_sessions(id) ON DELETE CASCADE,
  approved_by UUID NOT NULL REFERENCES auth.users(id),
  approval_level TEXT,
  approval_notes TEXT,
  approved_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 4. AUDIT ACTIVITY LOGS TABLE
-- ============================================
CREATE TABLE audit_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  audit_session_id UUID NOT NULL REFERENCES audit_sessions(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id),
  action TEXT NOT NULL,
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
  p_created_by UUID,
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_session_id UUID;
  v_session_number TEXT;
BEGIN
  v_session_number := 'AUD-' || TO_CHAR(p_audit_date, 'YYYYMMDD') || '-' || 
                      LPAD(NEXTVAL('audit_session_seq')::TEXT, 4, '0');
  
  INSERT INTO audit_sessions (
    session_number,
    audit_date,
    financial_year,
    audit_period,
    created_by,
    notes,
    status
  ) VALUES (
    v_session_number,
    p_audit_date,
    p_financial_year,
    p_audit_period,
    p_created_by,
    p_notes,
    'draft'
  ) RETURNING id INTO v_session_id;
  
  INSERT INTO audit_activity_logs (audit_session_id, user_id, action, details)
  VALUES (v_session_id, p_created_by, 'created', jsonb_build_object('session_number', v_session_number));
  
  RETURN v_session_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 6. FUNCTION: LOAD EXCEL DATA
-- ============================================
CREATE OR REPLACE FUNCTION load_excel_audit_data(
  p_session_id UUID,
  p_excel_file_name TEXT,
  p_products JSONB,
  p_user_id UUID
)
RETURNS TABLE(products_loaded INTEGER, new_products INTEGER) AS $$
DECLARE
  v_product RECORD;
  v_count INTEGER := 0;
  v_new_count INTEGER := 0;
  v_product_id UUID;
BEGIN
  FOR v_product IN SELECT * FROM jsonb_to_recordset(p_products) AS x(
    product_code TEXT,
    product_name TEXT,
    category TEXT,
    system_qty NUMERIC,
    dp NUMERIC,
    system_value NUMERIC
  )
  LOOP
    -- Try to find existing product
    SELECT id INTO v_product_id 
    FROM products 
    WHERE product_code = v_product.product_code
    LIMIT 1;
    
    -- Insert into audit session products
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
      v_product.product_code,
      v_product.product_name,
      (v_product_id IS NULL),
      v_product.system_qty,
      v_product.dp
    );
    
    v_count := v_count + 1;
    IF v_product_id IS NULL THEN
      v_new_count := v_new_count + 1;
    END IF;
  END LOOP;
  
  -- Update session
  UPDATE audit_sessions
  SET excel_file_name = p_excel_file_name,
      excel_uploaded_at = NOW(),
      total_products_in_excel = v_count,
      status = 'in_progress'
  WHERE id = p_session_id;
  
  -- Log activity
  INSERT INTO audit_activity_logs (audit_session_id, user_id, action, details)
  VALUES (p_session_id, p_user_id, 'excel_uploaded', 
          jsonb_build_object('file_name', p_excel_file_name, 'products_count', v_count, 'new_products', v_new_count));
  
  RETURN QUERY SELECT v_count, v_new_count;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 7. FUNCTION: AUTO-FETCH STOCK DATA
-- Fetches Unbilled, Staff Usage, Warehouse Due, Customer Due
-- ============================================
CREATE OR REPLACE FUNCTION auto_fetch_stock_data(
  p_session_id UUID,
  p_product_code TEXT DEFAULT NULL
)
RETURNS VOID AS $$
DECLARE
  v_product RECORD;
  v_unbilled DECIMAL;
  v_staff_usage DECIMAL;
  v_warehouse_due DECIMAL;
  v_customer_due DECIMAL;
BEGIN
  FOR v_product IN 
    SELECT id, product_code, product_id
    FROM audit_session_products
    WHERE audit_session_id = p_session_id
      AND (p_product_code IS NULL OR product_code = p_product_code)
  LOOP
    -- Fetch Unbilled Stock
    SELECT COALESCE(SUM(quantity), 0) INTO v_unbilled
    FROM unbilled_stock
    WHERE product_id = v_product.product_id;
    
    -- Fetch Staff Usage
    SELECT COALESCE(SUM(quantity_used), 0) INTO v_staff_usage
    FROM staff_usage
    WHERE product_id = v_product.product_id;
    
    -- Fetch Warehouse Due
    SELECT COALESCE(SUM(quantity), 0) INTO v_warehouse_due
    FROM warehouse_due
    WHERE product_id = v_product.product_id;
    
    -- Fetch Customer Due (from customer_due_stock table if exists)
    SELECT COALESCE(SUM(quantity), 0) INTO v_customer_due
    FROM customer_due_stock
    WHERE product_id = v_product.product_id;
    
    -- Update audit product
    UPDATE audit_session_products
    SET unbilled_qty = v_unbilled,
        staff_usage_qty = v_staff_usage,
        warehouse_due_qty = v_warehouse_due,
        customer_due_qty = v_customer_due,
        updated_at = NOW()
    WHERE id = v_product.id;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 8. FUNCTION: APPROVE AND LOCK AUDIT
-- ============================================
CREATE OR REPLACE FUNCTION approve_audit_session(
  p_session_id UUID,
  p_approved_by UUID,
  p_approval_level TEXT,
  p_notes TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
  v_total_shortage DECIMAL;
  v_total_excess DECIMAL;
  v_net_impact DECIMAL;
BEGIN
  -- Calculate totals
  SELECT 
    COALESCE(SUM(CASE WHEN result_status = 'shortage' THEN financial_impact ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN result_status = 'excess' THEN ABS(financial_impact) ELSE 0 END), 0)
  INTO v_total_shortage, v_total_excess
  FROM audit_session_products
  WHERE audit_session_id = p_session_id;
  
  v_net_impact := v_total_shortage - v_total_excess;
  
  -- Create approval record
  INSERT INTO audit_approvals (audit_session_id, approved_by, approval_level, approval_notes)
  VALUES (p_session_id, p_approved_by, p_approval_level, p_notes);
  
  -- Update session
  UPDATE audit_sessions
  SET status = 'approved',
      is_locked = TRUE,
      approved_by = p_approved_by,
      approved_at = NOW(),
      locked_at = NOW(),
      total_shortage_value = v_total_shortage,
      total_excess_value = v_total_excess,
      net_impact = v_net_impact
  WHERE id = p_session_id;
  
  -- Log activity
  INSERT INTO audit_activity_logs (audit_session_id, user_id, action, details)
  VALUES (p_session_id, p_approved_by, 'approved', jsonb_build_object('approval_level', p_approval_level));
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 9. ENABLE RLS
-- ============================================
ALTER TABLE audit_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_session_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_activity_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their org audits" ON audit_sessions FOR SELECT USING (true);
CREATE POLICY "Users can create audits" ON audit_sessions FOR INSERT WITH CHECK (auth.uid() = created_by);
CREATE POLICY "Users can update draft audits" ON audit_sessions FOR UPDATE USING (status = 'draft' AND NOT is_locked);

CREATE POLICY "Users can view audit products" ON audit_session_products FOR SELECT USING (true);
CREATE POLICY "Users can insert audit products" ON audit_session_products FOR INSERT WITH CHECK (true);
CREATE POLICY "Users can update audit products" ON audit_session_products FOR UPDATE USING (true);

CREATE POLICY "Anyone can view approvals" ON audit_approvals FOR SELECT USING (true);
CREATE POLICY "Managers can approve" ON audit_approvals FOR INSERT WITH CHECK (auth.uid() = approved_by);

CREATE POLICY "Anyone can view logs" ON audit_activity_logs FOR SELECT USING (true);
CREATE POLICY "System can insert logs" ON audit_activity_logs FOR INSERT WITH CHECK (true);

COMMENT ON TABLE audit_sessions IS 'Audit sessions with corrected formula: Physical - Customer Due = Final Physical';
COMMENT ON TABLE audit_session_products IS 'Physical Stock = Shelf + Unbilled + Staff + Warehouse; Final = Physical - Customer Due';
