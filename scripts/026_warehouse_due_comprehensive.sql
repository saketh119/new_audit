-- =====================================================
-- WAREHOUSE DUE COMPREHENSIVE MODULE
-- =====================================================
-- Tracks stock shortages/damages from warehouse dispatch or courier transit
-- Supports multiple products per entry
-- Automatic audit integration
-- Recovery workflow management
-- =====================================================

-- =====================================================
-- 0. CREATE WAREHOUSES TABLE (if not exists)
-- =====================================================
CREATE TABLE IF NOT EXISTS public.warehouses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  address TEXT,
  contact_person TEXT,
  contact_phone TEXT,
  email TEXT,
  notes TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for warehouses
ALTER TABLE public.warehouses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view warehouses" ON public.warehouses;
CREATE POLICY "Users can view warehouses" ON public.warehouses
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can insert warehouses" ON public.warehouses;
CREATE POLICY "Users can insert warehouses" ON public.warehouses
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can update warehouses" ON public.warehouses;
CREATE POLICY "Users can update warehouses" ON public.warehouses
  FOR UPDATE USING (auth.uid() IS NOT NULL);

-- Insert some default warehouses
INSERT INTO public.warehouses (name, address, notes) VALUES
  ('Main Warehouse', 'Primary distribution center', 'Default warehouse'),
  ('Regional Warehouse', 'Regional distribution hub', 'Secondary warehouse')
ON CONFLICT DO NOTHING;

-- Drop existing tables if they exist for clean slate
DROP TABLE IF EXISTS public.warehouse_due_products CASCADE;
DROP TABLE IF EXISTS public.warehouse_due_recovery_log CASCADE;

-- =====================================================
-- 1. MAIN WAREHOUSE DUE TABLE (Enhanced)
-- =====================================================
-- Drop and recreate for proper structure
DROP TABLE IF EXISTS public.warehouse_due CASCADE;

CREATE TABLE public.warehouse_due (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Entry Reference
  entry_number TEXT UNIQUE,
  
  -- Type of Warehouse Due (MANDATORY)
  due_type TEXT NOT NULL CHECK (due_type IN (
    'shortage_after_receive_loose',   -- Shortage after stock received - Loose stock
    'shortage_after_receive_box',     -- Shortage after stock received - Full box
    'full_box_shortage',              -- Full box shortage when courier arrives
    'damage_in_transit'               -- Damage in transit (courier)
  )),
  
  -- Warehouse Details
  warehouse_id UUID REFERENCES public.warehouses(id) ON DELETE SET NULL,
  warehouse_name TEXT,
  
  -- Key Dates
  dispatch_date DATE NOT NULL,
  stock_received_date DATE,
  stock_checked_date DATE,
  
  -- Logistics Details
  toi_number TEXT,
  courier_name TEXT,
  mailed_date DATE,  -- Date issue was communicated to warehouse
  
  -- Proof Upload
  proof_url TEXT,
  proof_type TEXT CHECK (proof_type IN ('image', 'pdf', 'other')),
  
  -- Totals (calculated from products)
  total_quantity DECIMAL(14,4) NOT NULL DEFAULT 0,
  total_value DECIMAL(14,2) NOT NULL DEFAULT 0,
  
  -- Recovery Status
  recovery_status TEXT NOT NULL DEFAULT 'pending' CHECK (recovery_status IN (
    'pending',                  -- Pending Recovery
    'recovered_warehouse',      -- Recovered from Warehouse
    'recovered_courier',        -- Recovered from Courier
    'written_off'               -- Written Off (Approved Loss)
  )),
  recovery_date DATE,
  recovery_reference TEXT,
  recovery_remarks TEXT,
  recovery_approved_by UUID REFERENCES auth.users(id),
  
  -- Audit Integration
  included_in_audit BOOLEAN NOT NULL DEFAULT TRUE,
  audit_classification TEXT DEFAULT 'due' CHECK (audit_classification IN (
    'due',      -- Pending entries
    'cleared',  -- Recovered entries
    'loss'      -- Written off entries
  )),
  locked_for_audit BOOLEAN DEFAULT FALSE,
  
  -- Metadata
  notes TEXT,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_by UUID REFERENCES auth.users(id),
  updated_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- 2. WAREHOUSE DUE PRODUCTS TABLE (Multi-product support)
-- =====================================================
CREATE TABLE public.warehouse_due_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  warehouse_due_id UUID NOT NULL REFERENCES public.warehouse_due(id) ON DELETE CASCADE,
  
  -- Product Info
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  product_name TEXT NOT NULL,
  product_code TEXT,
  
  -- Quantity & Value
  quantity DECIMAL(14,4) NOT NULL CHECK (quantity > 0),
  unit_price DECIMAL(10,2) NOT NULL,  -- DP - Distributor Price
  stock_value DECIMAL(14,2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
  
  -- Per-product recovery tracking
  recovered_quantity DECIMAL(14,4) DEFAULT 0,
  remaining_quantity DECIMAL(14,4) GENERATED ALWAYS AS (quantity - COALESCE(recovered_quantity, 0)) STORED,
  
  -- Metadata
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- 3. RECOVERY LOG TABLE (Audit trail for recovery actions)
-- =====================================================
CREATE TABLE public.warehouse_due_recovery_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  warehouse_due_id UUID NOT NULL REFERENCES public.warehouse_due(id) ON DELETE CASCADE,
  warehouse_due_product_id UUID REFERENCES public.warehouse_due_products(id) ON DELETE CASCADE,
  
  -- Recovery Action
  action TEXT NOT NULL CHECK (action IN (
    'status_change',
    'partial_recovery',
    'full_recovery',
    'written_off'
  )),
  previous_status TEXT,
  new_status TEXT,
  
  -- Details
  quantity_recovered DECIMAL(14,4),
  value_recovered DECIMAL(14,2),
  reference_number TEXT,
  remarks TEXT,
  
  -- Audit trail
  performed_by UUID REFERENCES auth.users(id),
  performed_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- 4. AUTO-GENERATE ENTRY NUMBER
-- =====================================================
CREATE OR REPLACE FUNCTION generate_warehouse_due_entry_number()
RETURNS TRIGGER AS $$
BEGIN
  NEW.entry_number := 'WD-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || 
    LPAD((SELECT COALESCE(MAX(CAST(SUBSTRING(entry_number FROM 13) AS INTEGER)), 0) + 1 
          FROM warehouse_due 
          WHERE entry_number LIKE 'WD-' || TO_CHAR(NOW(), 'YYYYMMDD') || '%')::TEXT, 4, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_warehouse_due_entry_number ON public.warehouse_due;
CREATE TRIGGER trg_warehouse_due_entry_number
  BEFORE INSERT ON public.warehouse_due
  FOR EACH ROW
  WHEN (NEW.entry_number IS NULL)
  EXECUTE FUNCTION generate_warehouse_due_entry_number();

-- =====================================================
-- 5. UPDATE TOTALS TRIGGER
-- =====================================================
CREATE OR REPLACE FUNCTION update_warehouse_due_totals()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.warehouse_due
  SET 
    total_quantity = (SELECT COALESCE(SUM(quantity), 0) FROM warehouse_due_products WHERE warehouse_due_id = COALESCE(NEW.warehouse_due_id, OLD.warehouse_due_id)),
    total_value = (SELECT COALESCE(SUM(stock_value), 0) FROM warehouse_due_products WHERE warehouse_due_id = COALESCE(NEW.warehouse_due_id, OLD.warehouse_due_id)),
    updated_at = NOW()
  WHERE id = COALESCE(NEW.warehouse_due_id, OLD.warehouse_due_id);
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_update_warehouse_due_totals ON public.warehouse_due_products;
CREATE TRIGGER trg_update_warehouse_due_totals
  AFTER INSERT OR UPDATE OR DELETE ON public.warehouse_due_products
  FOR EACH ROW
  EXECUTE FUNCTION update_warehouse_due_totals();

-- =====================================================
-- 6. AUDIT CLASSIFICATION UPDATE TRIGGER
-- =====================================================
CREATE OR REPLACE FUNCTION update_warehouse_due_audit_classification()
RETURNS TRIGGER AS $$
BEGIN
  -- Update audit classification based on recovery status
  NEW.audit_classification := CASE
    WHEN NEW.recovery_status = 'pending' THEN 'due'
    WHEN NEW.recovery_status IN ('recovered_warehouse', 'recovered_courier') THEN 'cleared'
    WHEN NEW.recovery_status = 'written_off' THEN 'loss'
    ELSE 'due'
  END;
  
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_warehouse_due_audit_classification ON public.warehouse_due;
CREATE TRIGGER trg_warehouse_due_audit_classification
  BEFORE UPDATE ON public.warehouse_due
  FOR EACH ROW
  WHEN (OLD.recovery_status IS DISTINCT FROM NEW.recovery_status)
  EXECUTE FUNCTION update_warehouse_due_audit_classification();

-- =====================================================
-- 7. INDEXES FOR PERFORMANCE
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_warehouse_due_type ON public.warehouse_due(due_type);
CREATE INDEX IF NOT EXISTS idx_warehouse_due_status ON public.warehouse_due(recovery_status);
CREATE INDEX IF NOT EXISTS idx_warehouse_due_audit ON public.warehouse_due(audit_classification, included_in_audit);
CREATE INDEX IF NOT EXISTS idx_warehouse_due_dates ON public.warehouse_due(dispatch_date, stock_received_date);
CREATE INDEX IF NOT EXISTS idx_warehouse_due_warehouse ON public.warehouse_due(warehouse_id);
CREATE INDEX IF NOT EXISTS idx_warehouse_due_products_due_id ON public.warehouse_due_products(warehouse_due_id);
CREATE INDEX IF NOT EXISTS idx_warehouse_due_products_product ON public.warehouse_due_products(product_id);

-- =====================================================
-- 8. ROW LEVEL SECURITY
-- =====================================================
ALTER TABLE public.warehouse_due ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouse_due_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouse_due_recovery_log ENABLE ROW LEVEL SECURITY;

-- Policies for warehouse_due
DROP POLICY IF EXISTS "Users can view warehouse due" ON public.warehouse_due;
CREATE POLICY "Users can view warehouse due" ON public.warehouse_due
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can insert warehouse due" ON public.warehouse_due;
CREATE POLICY "Users can insert warehouse due" ON public.warehouse_due
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can update warehouse due" ON public.warehouse_due;
CREATE POLICY "Users can update warehouse due" ON public.warehouse_due
  FOR UPDATE USING (auth.uid() IS NOT NULL AND locked_for_audit = FALSE);

DROP POLICY IF EXISTS "Users can delete warehouse due" ON public.warehouse_due;
CREATE POLICY "Users can delete warehouse due" ON public.warehouse_due
  FOR DELETE USING (auth.uid() IS NOT NULL AND recovery_status = 'pending');

-- Policies for warehouse_due_products
DROP POLICY IF EXISTS "Users can view warehouse due products" ON public.warehouse_due_products;
CREATE POLICY "Users can view warehouse due products" ON public.warehouse_due_products
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can insert warehouse due products" ON public.warehouse_due_products;
CREATE POLICY "Users can insert warehouse due products" ON public.warehouse_due_products
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can update warehouse due products" ON public.warehouse_due_products;
CREATE POLICY "Users can update warehouse due products" ON public.warehouse_due_products
  FOR UPDATE USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can delete warehouse due products" ON public.warehouse_due_products;
CREATE POLICY "Users can delete warehouse due products" ON public.warehouse_due_products
  FOR DELETE USING (auth.uid() IS NOT NULL);

-- Policies for recovery log
DROP POLICY IF EXISTS "Users can view recovery log" ON public.warehouse_due_recovery_log;
CREATE POLICY "Users can view recovery log" ON public.warehouse_due_recovery_log
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can insert recovery log" ON public.warehouse_due_recovery_log;
CREATE POLICY "Users can insert recovery log" ON public.warehouse_due_recovery_log
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- =====================================================
-- 9. VIEW FOR AUDIT INTEGRATION
-- =====================================================
CREATE OR REPLACE VIEW public.warehouse_due_for_audit AS
SELECT 
  wd.id,
  wd.entry_number,
  wd.due_type,
  wd.warehouse_name,
  wd.dispatch_date,
  wd.total_quantity,
  wd.total_value,
  wd.recovery_status,
  wd.audit_classification,
  wd.created_at,
  -- Product details aggregated
  jsonb_agg(
    jsonb_build_object(
      'product_id', wdp.product_id,
      'product_name', wdp.product_name,
      'quantity', wdp.quantity,
      'unit_price', wdp.unit_price,
      'stock_value', wdp.stock_value,
      'remaining_quantity', wdp.remaining_quantity
    )
  ) as products
FROM public.warehouse_due wd
LEFT JOIN public.warehouse_due_products wdp ON wdp.warehouse_due_id = wd.id
WHERE wd.included_in_audit = TRUE
  AND wd.status = 'active'
GROUP BY wd.id;

-- =====================================================
-- 10. SUMMARY VIEW FOR REPORTS
-- =====================================================
CREATE OR REPLACE VIEW public.warehouse_due_summary AS
SELECT 
  due_type,
  recovery_status,
  audit_classification,
  COUNT(*) as entry_count,
  SUM(total_quantity) as total_quantity,
  SUM(total_value) as total_value
FROM public.warehouse_due
WHERE status = 'active'
GROUP BY due_type, recovery_status, audit_classification;

-- =====================================================
-- COMMENTS
-- =====================================================
COMMENT ON TABLE public.warehouse_due IS 'Tracks stock shortages/damages from warehouse dispatch or courier transit';
COMMENT ON TABLE public.warehouse_due_products IS 'Products affected in warehouse due entries - supports multiple products per entry';
COMMENT ON TABLE public.warehouse_due_recovery_log IS 'Audit trail for recovery actions on warehouse due entries';
COMMENT ON VIEW public.warehouse_due_for_audit IS 'View for audit integration - includes all due entries affecting stock';
COMMENT ON VIEW public.warehouse_due_summary IS 'Summary view for warehouse due reports';
