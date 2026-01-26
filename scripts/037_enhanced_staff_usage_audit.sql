-- Migration: 037_enhanced_staff_usage_audit.sql
-- Description: Detailed breakdown of staff usage (Employee, Owner, Store) with settlement status

-- 1. Add category-wise total columns to audit_sessions
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'audit_sessions' AND COLUMN_NAME = 'total_staff_unsettled_value') THEN
        ALTER TABLE audit_sessions ADD COLUMN total_staff_unsettled_value DECIMAL(15,2) DEFAULT 0;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'audit_sessions' AND COLUMN_NAME = 'total_staff_approved_value') THEN
        ALTER TABLE audit_sessions ADD COLUMN total_staff_approved_value DECIMAL(15,2) DEFAULT 0;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'audit_sessions' AND COLUMN_NAME = 'total_staff_owner_value') THEN
        ALTER TABLE audit_sessions ADD COLUMN total_staff_owner_value DECIMAL(15,2) DEFAULT 0;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'audit_sessions' AND COLUMN_NAME = 'total_staff_store_value') THEN
        ALTER TABLE audit_sessions ADD COLUMN total_staff_store_value DECIMAL(15,2) DEFAULT 0;
    END IF;
END $$;

-- 2. Add category-wise columns to audit_session_products
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'audit_session_products' AND COLUMN_NAME = 'staff_employee_qty') THEN
        ALTER TABLE audit_session_products ADD COLUMN staff_employee_qty DECIMAL(15,3) DEFAULT 0;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'audit_session_products' AND COLUMN_NAME = 'staff_owner_qty') THEN
        ALTER TABLE audit_session_products ADD COLUMN staff_owner_qty DECIMAL(15,3) DEFAULT 0;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'audit_session_products' AND COLUMN_NAME = 'staff_store_qty') THEN
        ALTER TABLE audit_session_products ADD COLUMN staff_store_qty DECIMAL(15,3) DEFAULT 0;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'audit_session_products' AND COLUMN_NAME = 'staff_unsettled_qty') THEN
        ALTER TABLE audit_session_products ADD COLUMN staff_unsettled_qty DECIMAL(15,3) DEFAULT 0;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'audit_session_products' AND COLUMN_NAME = 'staff_approved_qty') THEN
        ALTER TABLE audit_session_products ADD COLUMN staff_approved_qty DECIMAL(15,3) DEFAULT 0;
    END IF;
END $$;

-- 3. Update auto_fetch_stock_data function
CREATE OR REPLACE FUNCTION auto_fetch_stock_data(
  p_session_id UUID,
  p_product_code TEXT DEFAULT NULL
)
RETURNS VOID AS $$
DECLARE
  v_product RECORD;
  v_unbilled DECIMAL;
  v_staff_usage DECIMAL;
  v_staff_employee DECIMAL;
  v_staff_owner DECIMAL;
  v_staff_store DECIMAL;
  v_staff_unsettled DECIMAL;
  v_staff_approved DECIMAL;
  v_warehouse_due DECIMAL;
  v_customer_due DECIMAL;
BEGIN
  FOR v_product IN 
    SELECT id, product_code, product_id
    FROM audit_session_products
    WHERE audit_session_id = p_session_id
      AND (p_product_code IS NULL OR product_code = p_product_code)
  LOOP
    -- Fetch Unbilled Stock (only pending/partial)
    SELECT COALESCE(SUM(quantity_given - quantity_billed), 0) INTO v_unbilled
    FROM unbilled_stock_products usp
    JOIN unbilled_stock us ON us.id = usp.unbilled_stock_id
    WHERE usp.product_id = v_product.product_id
      AND us.billing_status IN ('pending', 'partial');
    
    -- Fetch Staff Usage Categories
    -- Employee
    SELECT COALESCE(SUM(quantity_used), 0) INTO v_staff_employee
    FROM staff_usage
    WHERE product_id = v_product.product_id
      AND status IN ('pending', 'approved')
      AND usage_category = 'employee'
      AND (billing_status IS NULL OR billing_status IN ('PENDING', 'PARTIAL_BILLED'));
      
    -- Owner
    SELECT COALESCE(SUM(quantity_used), 0) INTO v_staff_owner
    FROM staff_usage
    WHERE product_id = v_product.product_id
      AND status IN ('pending', 'approved')
      AND usage_category = 'owner'
      AND (billing_status IS NULL OR billing_status IN ('PENDING', 'PARTIAL_BILLED'));
      
    -- Store
    SELECT COALESCE(SUM(quantity_used), 0) INTO v_staff_store
    FROM staff_usage
    WHERE product_id = v_product.product_id
      AND status IN ('pending', 'approved')
      AND usage_category = 'store'
      AND (billing_status IS NULL OR billing_status IN ('PENDING', 'PARTIAL_BILLED'));
      
    -- Unsettled vs Approved Consumption
    -- Unsettled (awaiting deduction/billing)
    SELECT COALESCE(SUM(quantity_used), 0) INTO v_staff_unsettled
    FROM staff_usage
    WHERE product_id = v_product.product_id
      AND status = 'pending'
      AND (billing_status IS NULL OR billing_status IN ('PENDING', 'PARTIAL_BILLED'));
      
    -- Approved (consumption confirmed, possibly special cases)
    SELECT COALESCE(SUM(quantity_used), 0) INTO v_staff_approved
    FROM staff_usage
    WHERE product_id = v_product.product_id
      AND status = 'approved'
      AND (billing_status IS NULL OR billing_status IN ('PENDING', 'PARTIAL_BILLED'));
    
    -- Total Staff Usage
    v_staff_usage := v_staff_employee + v_staff_owner + v_staff_store;
    
    -- Fetch Warehouse Due (only pending)
    SELECT COALESCE(SUM(quantity), 0) INTO v_warehouse_due
    FROM warehouse_due
    WHERE product_id = v_product.product_id
      AND status = 'pending';
    
    -- Fetch Customer Due (Store owes to customer)
    SELECT COALESCE(SUM(quantity_due - quantity_fulfilled), 0) INTO v_customer_due
    FROM customer_due_products cdp
    JOIN customer_due_stock cds ON cds.id = cdp.due_stock_id
    WHERE cdp.product_id = v_product.product_id
      AND cds.status IN ('pending', 'partial');
    
    -- Update audit product
    UPDATE audit_session_products
    SET unbilled_qty = v_unbilled,
        staff_usage_qty = v_staff_usage,
        staff_employee_qty = v_staff_employee,
        staff_owner_qty = v_staff_owner,
        staff_store_qty = v_staff_store,
        staff_unsettled_qty = v_staff_unsettled,
        staff_approved_qty = v_staff_approved,
        warehouse_due_qty = v_warehouse_due,
        customer_due_qty = v_customer_due,
        updated_at = NOW()
    WHERE id = v_product.id;
  END LOOP;
  
  -- 4. Update Audit Session Totals
  UPDATE audit_sessions s
  SET 
    total_unbilled = (SELECT COALESCE(SUM(unbilled_qty * distributor_price), 0) FROM audit_session_products WHERE audit_session_id = p_session_id),
    total_staff_usage = (SELECT COALESCE(SUM(staff_usage_qty * distributor_price), 0) FROM audit_session_products WHERE audit_session_id = p_session_id),
    total_staff_unsettled_value = (SELECT COALESCE(SUM(staff_unsettled_qty * distributor_price), 0) FROM audit_session_products WHERE audit_session_id = p_session_id),
    total_staff_approved_value = (SELECT COALESCE(SUM(staff_approved_qty * distributor_price), 0) FROM audit_session_products WHERE audit_session_id = p_session_id),
    total_staff_owner_value = (SELECT COALESCE(SUM(staff_owner_qty * distributor_price), 0) FROM audit_session_products WHERE audit_session_id = p_session_id),
    total_staff_store_value = (SELECT COALESCE(SUM(staff_store_qty * distributor_price), 0) FROM audit_session_products WHERE audit_session_id = p_session_id),
    total_warehouse_due = (SELECT COALESCE(SUM(warehouse_due_qty * distributor_price), 0) FROM audit_session_products WHERE audit_session_id = p_session_id),
    total_customer_due = (SELECT COALESCE(SUM(customer_due_qty * distributor_price), 0) FROM audit_session_products WHERE audit_session_id = p_session_id)
  WHERE id = p_session_id;
END;
$$ LANGUAGE plpgsql;

-- 5. Auto-update load_excel_audit_data to trigger fetch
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
          
  -- TRIGGER AUTO-FETCH (CRITICAL FIX)
  PERFORM auto_fetch_stock_data(p_session_id);
  
  RETURN QUERY SELECT v_count, v_new_count;
END;
$$ LANGUAGE plpgsql;
