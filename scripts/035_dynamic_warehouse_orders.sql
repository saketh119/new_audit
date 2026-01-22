-- ====================================================
-- DYNAMIC WAREHOUSE ORDERS TRACKING SYSTEM
-- ====================================================
-- Purpose: Track warehouse orders from placement to stock receipt
-- with validation against received quantities
-- Integrates with existing audit system via warehouse_due table
-- ====================================================

-- 1. WAREHOUSES TABLE (if not exists)
CREATE TABLE IF NOT EXISTS public.warehouses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  warehouse_name TEXT NOT NULL UNIQUE,
  contact_person TEXT,
  contact_number TEXT,
  address TEXT,
  is_active BOOLEAN DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add missing columns if they don't exist (for existing warehouses tables)
DO $$ 
BEGIN
  -- Add warehouse_name
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'warehouses' 
    AND column_name = 'warehouse_name'
  ) THEN
    ALTER TABLE public.warehouses ADD COLUMN warehouse_name TEXT;
  END IF;
  
  -- Add contact_person
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'warehouses' 
    AND column_name = 'contact_person'
  ) THEN
    ALTER TABLE public.warehouses ADD COLUMN contact_person TEXT;
  END IF;
  
  -- Add contact_number
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'warehouses' 
    AND column_name = 'contact_number'
  ) THEN
    ALTER TABLE public.warehouses ADD COLUMN contact_number TEXT;
  END IF;
  
  -- Add address
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'warehouses' 
    AND column_name = 'address'
  ) THEN
    ALTER TABLE public.warehouses ADD COLUMN address TEXT;
  END IF;
  
  -- Add is_active
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'warehouses' 
    AND column_name = 'is_active'
  ) THEN
    ALTER TABLE public.warehouses ADD COLUMN is_active BOOLEAN DEFAULT true;
  END IF;
  
  -- Add created_by
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'warehouses' 
    AND column_name = 'created_by'
  ) THEN
    ALTER TABLE public.warehouses ADD COLUMN created_by UUID REFERENCES auth.users(id);
  END IF;
  
  -- Add created_at
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'warehouses' 
    AND column_name = 'created_at'
  ) THEN
    ALTER TABLE public.warehouses ADD COLUMN created_at TIMESTAMPTZ DEFAULT NOW();
  END IF;
  
  -- Add updated_at
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'warehouses' 
    AND column_name = 'updated_at'
  ) THEN
    ALTER TABLE public.warehouses ADD COLUMN updated_at TIMESTAMPTZ DEFAULT NOW();
  END IF;
END $$;

-- 2. DYNAMIC WAREHOUSE ORDERS (Header)
CREATE TABLE IF NOT EXISTS public.dynamic_warehouse_orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_number TEXT UNIQUE NOT NULL,
  warehouse_id UUID NOT NULL REFERENCES public.warehouses(id) ON DELETE RESTRICT,
  order_date DATE NOT NULL,
  upload_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- Receipt tracking
  received_type TEXT CHECK (received_type IN ('Courier', 'Transport', 'Other', NULL)),
  courier_name TEXT,
  received_date DATE,
  
  -- Status tracking
  status TEXT NOT NULL DEFAULT 'Ordered' CHECK (status IN ('Ordered', 'Partially Received', 'Fully Received', 'Cancelled')),
  
  -- Totals
  total_products INT DEFAULT 0,
  total_ordered_qty DECIMAL(15,3) DEFAULT 0,
  total_received_qty DECIMAL(15,3) DEFAULT 0,
  total_ordered_value DECIMAL(15,2) DEFAULT 0,
  total_received_value DECIMAL(15,2) DEFAULT 0,
  
  -- Mismatch tracking
  has_mismatch BOOLEAN DEFAULT false,
  mismatch_notes TEXT,
  
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. DYNAMIC ORDER PRODUCTS (Line Items)
CREATE TABLE IF NOT EXISTS public.dynamic_order_products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES public.dynamic_warehouse_orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  
  -- Order details
  quantity_ordered DECIMAL(15,3) NOT NULL CHECK (quantity_ordered > 0),
  unit_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  ordered_value DECIMAL(15,2) GENERATED ALWAYS AS (quantity_ordered * unit_price) STORED,
  
  -- Receipt tracking
  quantity_received DECIMAL(15,3) DEFAULT 0 CHECK (quantity_received >= 0),
  received_value DECIMAL(15,2) GENERATED ALWAYS AS (quantity_received * unit_price) STORED,
  
  -- Validation
  is_fully_received BOOLEAN GENERATED ALWAYS AS (quantity_received >= quantity_ordered) STORED,
  quantity_pending DECIMAL(15,3) GENERATED ALWAYS AS (quantity_ordered - quantity_received) STORED,
  has_mismatch BOOLEAN DEFAULT false,
  
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  CONSTRAINT unique_order_product UNIQUE(order_id, product_id)
);

-- 4. DYNAMIC ORDER RECEIPT LOGS (Audit trail for receipts)
CREATE TABLE IF NOT EXISTS public.dynamic_order_receipt_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES public.dynamic_warehouse_orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  
  quantity_received DECIMAL(15,3) NOT NULL,
  received_date DATE NOT NULL,
  received_by UUID REFERENCES auth.users(id),
  notes TEXT,
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ====================================================
-- INDEXES FOR PERFORMANCE
-- ====================================================

CREATE INDEX IF NOT EXISTS idx_dwo_warehouse ON public.dynamic_warehouse_orders(warehouse_id);
CREATE INDEX IF NOT EXISTS idx_dwo_status ON public.dynamic_warehouse_orders(status);
CREATE INDEX IF NOT EXISTS idx_dwo_order_date ON public.dynamic_warehouse_orders(order_date);
CREATE INDEX IF NOT EXISTS idx_dwo_received_date ON public.dynamic_warehouse_orders(received_date);

CREATE INDEX IF NOT EXISTS idx_dop_order ON public.dynamic_order_products(order_id);
CREATE INDEX IF NOT EXISTS idx_dop_product ON public.dynamic_order_products(product_id);
CREATE INDEX IF NOT EXISTS idx_dop_pending ON public.dynamic_order_products(quantity_pending) WHERE quantity_pending > 0;

CREATE INDEX IF NOT EXISTS idx_dorl_order ON public.dynamic_order_receipt_logs(order_id);
CREATE INDEX IF NOT EXISTS idx_dorl_product ON public.dynamic_order_receipt_logs(product_id);
CREATE INDEX IF NOT EXISTS idx_dorl_date ON public.dynamic_order_receipt_logs(received_date);

-- ====================================================
-- FUNCTIONS FOR ORDER NUMBER GENERATION
-- ====================================================

CREATE OR REPLACE FUNCTION generate_dynamic_order_number()
RETURNS TEXT AS $$
DECLARE
  new_number TEXT;
  sequence_num INT;
BEGIN
  -- Format: DYN-YYYYMMDD-XXXX
  SELECT COALESCE(MAX(
    CASE 
      WHEN order_number ~ '^DYN-[0-9]{8}-[0-9]{4}$' 
      THEN CAST(SUBSTRING(order_number FROM 14 FOR 4) AS INT)
      ELSE 0
    END
  ), 0) + 1
  INTO sequence_num
  FROM dynamic_warehouse_orders
  WHERE order_number LIKE 'DYN-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '%';
  
  new_number := 'DYN-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '-' || LPAD(sequence_num::TEXT, 4, '0');
  
  RETURN new_number;
END;
$$ LANGUAGE plpgsql;

-- ====================================================
-- TRIGGER TO AUTO-GENERATE ORDER NUMBER
-- ====================================================

CREATE OR REPLACE FUNCTION set_dynamic_order_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.order_number IS NULL OR NEW.order_number = '' THEN
    NEW.order_number := generate_dynamic_order_number();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_set_dynamic_order_number ON public.dynamic_warehouse_orders;

CREATE TRIGGER trg_set_dynamic_order_number
  BEFORE INSERT ON public.dynamic_warehouse_orders
  FOR EACH ROW
  EXECUTE FUNCTION set_dynamic_order_number();

-- ====================================================
-- FUNCTION TO UPDATE ORDER TOTALS
-- ====================================================

CREATE OR REPLACE FUNCTION update_dynamic_order_totals()
RETURNS TRIGGER AS $$
DECLARE
  v_total_products INT;
  v_total_ordered_qty DECIMAL;
  v_total_received_qty DECIMAL;
  v_total_ordered_value DECIMAL;
  v_total_received_value DECIMAL;
  v_has_mismatch BOOLEAN;
  v_new_status TEXT;
BEGIN
  -- Calculate totals
  SELECT 
    COUNT(*),
    COALESCE(SUM(quantity_ordered), 0),
    COALESCE(SUM(quantity_received), 0),
    COALESCE(SUM(ordered_value), 0),
    COALESCE(SUM(received_value), 0),
    BOOL_OR(has_mismatch)
  INTO 
    v_total_products,
    v_total_ordered_qty,
    v_total_received_qty,
    v_total_ordered_value,
    v_total_received_value,
    v_has_mismatch
  FROM dynamic_order_products
  WHERE order_id = COALESCE(NEW.order_id, OLD.order_id);
  
  -- Determine status
  IF v_total_received_qty = 0 THEN
    v_new_status := 'Ordered';
  ELSIF v_total_received_qty >= v_total_ordered_qty THEN
    v_new_status := 'Fully Received';
  ELSE
    v_new_status := 'Partially Received';
  END IF;
  
  -- Update order header
  UPDATE dynamic_warehouse_orders
  SET 
    total_products = v_total_products,
    total_ordered_qty = v_total_ordered_qty,
    total_received_qty = v_total_received_qty,
    total_ordered_value = v_total_ordered_value,
    total_received_value = v_total_received_value,
    has_mismatch = COALESCE(v_has_mismatch, false),
    status = v_new_status,
    updated_at = NOW()
  WHERE id = COALESCE(NEW.order_id, OLD.order_id);
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_update_order_totals_insert ON public.dynamic_order_products;
DROP TRIGGER IF EXISTS trg_update_order_totals_update ON public.dynamic_order_products;
DROP TRIGGER IF EXISTS trg_update_order_totals_delete ON public.dynamic_order_products;

CREATE TRIGGER trg_update_order_totals_insert
  AFTER INSERT ON public.dynamic_order_products
  FOR EACH ROW
  EXECUTE FUNCTION update_dynamic_order_totals();

CREATE TRIGGER trg_update_order_totals_update
  AFTER UPDATE ON public.dynamic_order_products
  FOR EACH ROW
  EXECUTE FUNCTION update_dynamic_order_totals();

CREATE TRIGGER trg_update_order_totals_delete
  AFTER DELETE ON public.dynamic_order_products
  FOR EACH ROW
  EXECUTE FUNCTION update_dynamic_order_totals();

-- ====================================================
-- FUNCTION TO SYNC WITH WAREHOUSE_DUE FOR AUDIT
-- ====================================================
-- NOTE: This trigger is DISABLED because warehouse_due table schema
-- has changed and no longer has order_reference column.
-- This sync functionality should be reimplemented if needed.

CREATE OR REPLACE FUNCTION sync_dynamic_orders_to_warehouse_due()
RETURNS TRIGGER AS $$
BEGIN
  -- DISABLED: Old sync logic that used order_reference column
  -- TODO: Reimplement this if sync to warehouse_due is needed
  -- using the new warehouse_due schema from 026_warehouse_due_comprehensive.sql
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger is created but function does nothing
DROP TRIGGER IF EXISTS trg_sync_to_warehouse_due ON public.dynamic_order_products;

-- COMMENTED OUT - Re-enable when function is updated for new schema
-- CREATE TRIGGER trg_sync_to_warehouse_due
--   AFTER INSERT OR UPDATE ON public.dynamic_order_products
--   FOR EACH ROW
--   EXECUTE FUNCTION sync_dynamic_orders_to_warehouse_due();

-- ====================================================
-- VIEW FOR DYNAMIC ORDERS WITH DETAILS
-- ====================================================

CREATE OR REPLACE VIEW vw_dynamic_orders_detail AS
SELECT 
  o.id,
  o.order_number,
  o.warehouse_id,
  COALESCE((SELECT warehouse_name FROM warehouses WHERE id = o.warehouse_id), 'Unknown Warehouse') AS warehouse_name,
  o.order_date,
  o.upload_date,
  o.received_type,
  o.courier_name,
  o.received_date,
  o.status,
  o.total_products,
  o.total_ordered_qty,
  o.total_received_qty,
  o.total_ordered_value,
  o.total_received_value,
  o.has_mismatch,
  o.mismatch_notes,
  o.notes,
  o.created_by,
  o.created_at,
  o.updated_at,
  -- Calculated fields
  o.total_ordered_qty - o.total_received_qty AS pending_qty,
  o.total_ordered_value - o.total_received_value AS pending_value,
  CASE 
    WHEN o.total_received_qty = 0 THEN 0
    ELSE ROUND((o.total_received_qty / NULLIF(o.total_ordered_qty, 0) * 100)::NUMERIC, 2)
  END AS receipt_percentage
FROM dynamic_warehouse_orders o;

-- ====================================================
-- RLS POLICIES
-- ====================================================

ALTER TABLE public.warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dynamic_warehouse_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dynamic_order_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dynamic_order_receipt_logs ENABLE ROW LEVEL SECURITY;

-- Warehouses (drop and recreate to avoid conflicts)
DROP POLICY IF EXISTS "Users can view warehouses" ON public.warehouses;
DROP POLICY IF EXISTS "Users can insert warehouses" ON public.warehouses;
DROP POLICY IF EXISTS "Users can update warehouses" ON public.warehouses;

CREATE POLICY "Users can view warehouses" ON public.warehouses FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Users can insert warehouses" ON public.warehouses FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Users can update warehouses" ON public.warehouses FOR UPDATE USING (auth.uid() IS NOT NULL);

-- Dynamic Orders
DROP POLICY IF EXISTS "Users can view orders" ON public.dynamic_warehouse_orders;
DROP POLICY IF EXISTS "Users can insert orders" ON public.dynamic_warehouse_orders;
DROP POLICY IF EXISTS "Users can update orders" ON public.dynamic_warehouse_orders;
DROP POLICY IF EXISTS "Users can delete orders" ON public.dynamic_warehouse_orders;

CREATE POLICY "Users can view orders" ON public.dynamic_warehouse_orders FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Users can insert orders" ON public.dynamic_warehouse_orders FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Users can update orders" ON public.dynamic_warehouse_orders FOR UPDATE USING (auth.uid() IS NOT NULL);
CREATE POLICY "Users can delete orders" ON public.dynamic_warehouse_orders FOR DELETE USING (auth.uid() IS NOT NULL);

-- Order Products
DROP POLICY IF EXISTS "Users can view order products" ON public.dynamic_order_products;
DROP POLICY IF EXISTS "Users can insert order products" ON public.dynamic_order_products;
DROP POLICY IF EXISTS "Users can update order products" ON public.dynamic_order_products;
DROP POLICY IF EXISTS "Users can delete order products" ON public.dynamic_order_products;

CREATE POLICY "Users can view order products" ON public.dynamic_order_products FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Users can insert order products" ON public.dynamic_order_products FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Users can update order products" ON public.dynamic_order_products FOR UPDATE USING (auth.uid() IS NOT NULL);
CREATE POLICY "Users can delete order products" ON public.dynamic_order_products FOR DELETE USING (auth.uid() IS NOT NULL);

-- Receipt Logs
DROP POLICY IF EXISTS "Users can view receipt logs" ON public.dynamic_order_receipt_logs;
DROP POLICY IF EXISTS "Users can insert receipt logs" ON public.dynamic_order_receipt_logs;

CREATE POLICY "Users can view receipt logs" ON public.dynamic_order_receipt_logs FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Users can insert receipt logs" ON public.dynamic_order_receipt_logs FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- ====================================================
-- COMMENTS
-- ====================================================

COMMENT ON TABLE public.warehouses IS 'Warehouse master data for tracking multiple warehouse sources';
COMMENT ON TABLE public.dynamic_warehouse_orders IS 'Header table for warehouse orders - tracks orders from placement to receipt';
COMMENT ON TABLE public.dynamic_order_products IS 'Line items for warehouse orders with ordered vs received quantity tracking';
COMMENT ON TABLE public.dynamic_order_receipt_logs IS 'Audit trail for all stock receipts against orders';

COMMENT ON COLUMN public.dynamic_warehouse_orders.upload_date IS 'Date when order data was uploaded - used for validation reference';
COMMENT ON COLUMN public.dynamic_warehouse_orders.has_mismatch IS 'Flag indicating received quantity does not match ordered quantity';
COMMENT ON COLUMN public.dynamic_order_products.quantity_pending IS 'Auto-calculated: ordered - received';
COMMENT ON COLUMN public.dynamic_order_products.has_mismatch IS 'Manual flag for quantity discrepancies requiring warehouse due handling';

-- ====================================================
-- SEED DATA: Sample Warehouses
-- ====================================================

-- Ensure warehouse_name has unique constraint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'warehouses_warehouse_name_key' 
    AND conrelid = 'public.warehouses'::regclass
  ) THEN
    ALTER TABLE public.warehouses ADD CONSTRAINT warehouses_warehouse_name_key UNIQUE (warehouse_name);
  END IF;
END $$;

-- Insert sample warehouses if they don't exist
-- Note: Existing warehouses table has 'name' column, so we populate both name and warehouse_name
INSERT INTO public.warehouses (name, warehouse_name, contact_person, contact_number, address, is_active)
VALUES 
  ('Hyderabad Warehouse', 'Hyderabad Warehouse', 'Raj Kumar', '+91 9876543210', 'HITEC City, Hyderabad, Telangana', true),
  ('Bangalore Warehouse', 'Bangalore Warehouse', 'Priya Sharma', '+91 9876543211', 'Whitefield, Bangalore, Karnataka', true),
  ('Chennai Warehouse', 'Chennai Warehouse', 'Amit Patel', '+91 9876543212', 'Guindy, Chennai, Tamil Nadu', true)
ON CONFLICT (warehouse_name) DO NOTHING;
