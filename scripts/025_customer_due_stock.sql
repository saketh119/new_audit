-- Migration: Customer Due Stock Management
-- Date: 2026-01-13
-- Description: Track stock owed by store to customers (not yet delivered)

-- ============================================
-- 1. CREATE CUSTOMER DUE STOCK TABLE
-- ============================================

-- Drop existing table if exists (clean slate)
DROP TABLE IF EXISTS public.customer_due_fulfillments CASCADE;
DROP TABLE IF EXISTS public.customer_due_products CASCADE;
DROP TABLE IF EXISTS public.customer_due_stock CASCADE;

CREATE TABLE public.customer_due_stock (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  -- Customer Information
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_mobile TEXT,
  
  -- Entry Mode
  entry_mode TEXT NOT NULL CHECK (entry_mode IN ('product_wise', 'invoice_level')),
  
  -- Invoice Details
  invoice_number TEXT,
  invoice_date DATE,
  invoice_amount DECIMAL(10, 2),
  
  -- Totals
  total_quantity DECIMAL(10, 2) NOT NULL CHECK (total_quantity > 0),
  total_value DECIMAL(10, 2) NOT NULL CHECK (total_value >= 0),
  
  -- Fulfillment Tracking
  fulfilled_quantity DECIMAL(10, 2) DEFAULT 0 CHECK (fulfilled_quantity >= 0),
  fulfilled_value DECIMAL(10, 2) DEFAULT 0 CHECK (fulfilled_value >= 0),
  remaining_quantity DECIMAL(10, 2) GENERATED ALWAYS AS (total_quantity - fulfilled_quantity) STORED,
  remaining_value DECIMAL(10, 2) GENERATED ALWAYS AS (total_value - fulfilled_value) STORED,
  
  -- Status
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'pending_allocation', 'partially_fulfilled', 'fully_fulfilled')),
  
  -- Reason (Mandatory)
  reason TEXT NOT NULL CHECK (reason IN ('zero_stock', 'dynamic_order', 'billing_adjustment')),
  
  -- Dates
  due_date DATE,
  expected_delivery_date DATE,
  fulfilled_date DATE,
  
  -- Notes
  notes TEXT,
  
  -- Audit Control
  locked_for_audit BOOLEAN DEFAULT FALSE,
  
  -- Metadata
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Constraints
  CHECK (fulfilled_quantity <= total_quantity),
  CHECK (fulfilled_value <= total_value)
);

-- Add unique constraint separately (allows NULLs properly)
CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_due_stock_invoice_unique 
  ON public.customer_due_stock(invoice_number) 
  WHERE invoice_number IS NOT NULL;

-- ============================================
-- 2. CREATE CUSTOMER DUE PRODUCTS TABLE
-- ============================================

CREATE TABLE public.customer_due_products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  due_stock_id UUID NOT NULL REFERENCES public.customer_due_stock(id) ON DELETE CASCADE,
  
  -- Product Information
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_name TEXT NOT NULL,
  product_code TEXT,
  
  -- Quantity & Pricing
  quantity_due DECIMAL(10, 2) NOT NULL CHECK (quantity_due > 0),
  quantity_fulfilled DECIMAL(10, 2) DEFAULT 0 CHECK (quantity_fulfilled >= 0),
  quantity_remaining DECIMAL(10, 2) GENERATED ALWAYS AS (quantity_due - quantity_fulfilled) STORED,
  
  unit_price DECIMAL(10, 2) NOT NULL CHECK (unit_price >= 0),
  total_value DECIMAL(10, 2) GENERATED ALWAYS AS (quantity_due * unit_price) STORED,
  
  -- Fulfillment Tracking
  fulfillment_status TEXT DEFAULT 'pending' CHECK (fulfillment_status IN ('pending', 'partially_fulfilled', 'fully_fulfilled')),
  
  -- Metadata
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Constraints
  CHECK (quantity_fulfilled <= quantity_due)
);

-- ============================================
-- 3. CREATE FULFILLMENT HISTORY TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS public.customer_due_fulfillments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  due_stock_id UUID NOT NULL REFERENCES public.customer_due_stock(id) ON DELETE CASCADE,
  due_product_id UUID REFERENCES public.customer_due_products(id) ON DELETE SET NULL,
  
  -- Fulfillment Details
  fulfillment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  quantity_delivered DECIMAL(10, 2) NOT NULL CHECK (quantity_delivered > 0),
  value_delivered DECIMAL(10, 2) NOT NULL CHECK (value_delivered >= 0),
  
  -- Delivery Information
  delivery_note TEXT,
  received_by TEXT,
  
  -- Metadata
  fulfilled_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 4. CREATE INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_customer_due_stock_customer ON public.customer_due_stock(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_due_stock_invoice ON public.customer_due_stock(invoice_number);
CREATE INDEX IF NOT EXISTS idx_customer_due_stock_status ON public.customer_due_stock(status);
CREATE INDEX IF NOT EXISTS idx_customer_due_stock_entry_mode ON public.customer_due_stock(entry_mode);
CREATE INDEX IF NOT EXISTS idx_customer_due_stock_locked ON public.customer_due_stock(locked_for_audit);

CREATE INDEX IF NOT EXISTS idx_customer_due_products_due_stock ON public.customer_due_products(due_stock_id);
CREATE INDEX IF NOT EXISTS idx_customer_due_products_product ON public.customer_due_products(product_id);
CREATE INDEX IF NOT EXISTS idx_customer_due_products_status ON public.customer_due_products(fulfillment_status);

CREATE INDEX IF NOT EXISTS idx_customer_due_fulfillments_due_stock ON public.customer_due_fulfillments(due_stock_id);
CREATE INDEX IF NOT EXISTS idx_customer_due_fulfillments_date ON public.customer_due_fulfillments(fulfillment_date);

-- ============================================
-- 5. CREATE TRIGGERS FOR TIMESTAMPS
-- ============================================

CREATE OR REPLACE FUNCTION update_customer_due_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_customer_due_stock_timestamp ON public.customer_due_stock;
CREATE TRIGGER update_customer_due_stock_timestamp
  BEFORE UPDATE ON public.customer_due_stock
  FOR EACH ROW
  EXECUTE FUNCTION update_customer_due_updated_at();

DROP TRIGGER IF EXISTS update_customer_due_products_timestamp ON public.customer_due_products;
CREATE TRIGGER update_customer_due_products_timestamp
  BEFORE UPDATE ON public.customer_due_products
  FOR EACH ROW
  EXECUTE FUNCTION update_customer_due_updated_at();

-- ============================================
-- 6. CREATE STATUS UPDATE TRIGGER
-- ============================================

CREATE OR REPLACE FUNCTION update_customer_due_stock_status()
RETURNS TRIGGER AS $$
DECLARE
  v_total_quantity DECIMAL(10, 2);
  v_fulfilled_quantity DECIMAL(10, 2);
  v_total_value DECIMAL(10, 2);
  v_fulfilled_value DECIMAL(10, 2);
BEGIN
  -- Get totals from main record
  SELECT total_quantity, fulfilled_quantity, total_value, fulfilled_value
  INTO v_total_quantity, v_fulfilled_quantity, v_total_value, v_fulfilled_value
  FROM public.customer_due_stock
  WHERE id = NEW.due_stock_id;
  
  -- Update parent status based on fulfillment
  IF v_fulfilled_quantity >= v_total_quantity THEN
    UPDATE public.customer_due_stock
    SET status = 'fully_fulfilled',
        fulfilled_date = CURRENT_DATE
    WHERE id = NEW.due_stock_id;
  ELSIF v_fulfilled_quantity > 0 THEN
    UPDATE public.customer_due_stock
    SET status = 'partially_fulfilled'
    WHERE id = NEW.due_stock_id;
  END IF;
  
  -- Update product fulfillment status
  IF NEW.quantity_fulfilled >= NEW.quantity_due THEN
    NEW.fulfillment_status := 'fully_fulfilled';
  ELSIF NEW.quantity_fulfilled > 0 THEN
    NEW.fulfillment_status := 'partially_fulfilled';
  ELSE
    NEW.fulfillment_status := 'pending';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_customer_due_stock_status ON public.customer_due_products;
CREATE TRIGGER trigger_update_customer_due_stock_status
  BEFORE UPDATE ON public.customer_due_products
  FOR EACH ROW
  WHEN (OLD.quantity_fulfilled IS DISTINCT FROM NEW.quantity_fulfilled)
  EXECUTE FUNCTION update_customer_due_stock_status();

-- ============================================
-- 7. CREATE VALIDATION FUNCTION
-- ============================================

CREATE OR REPLACE FUNCTION validate_customer_due_entry()
RETURNS TRIGGER AS $$
BEGIN
  -- For invoice-level mode without products, set status to pending_allocation
  IF NEW.entry_mode = 'invoice_level' AND NEW.status = 'pending' THEN
    -- Check if products exist
    IF NOT EXISTS (
      SELECT 1 FROM public.customer_due_products 
      WHERE due_stock_id = NEW.id
    ) THEN
      NEW.status := 'pending_allocation';
    END IF;
  END IF;
  
  -- Prevent editing locked entries
  IF OLD.locked_for_audit = TRUE AND NEW.locked_for_audit = TRUE THEN
    RAISE EXCEPTION 'Cannot modify entry locked for audit';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_validate_customer_due_entry ON public.customer_due_stock;
CREATE TRIGGER trigger_validate_customer_due_entry
  BEFORE UPDATE ON public.customer_due_stock
  FOR EACH ROW
  EXECUTE FUNCTION validate_customer_due_entry();

-- ============================================
-- 8. CREATE RLS POLICIES
-- ============================================

ALTER TABLE public.customer_due_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_due_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_due_fulfillments ENABLE ROW LEVEL SECURITY;

-- Customer Due Stock policies
DROP POLICY IF EXISTS "Users can view customer due stock" ON public.customer_due_stock;
CREATE POLICY "Users can view customer due stock"
  ON public.customer_due_stock FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can insert customer due stock" ON public.customer_due_stock;
CREATE POLICY "Users can insert customer due stock"
  ON public.customer_due_stock FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can update unlocked customer due stock" ON public.customer_due_stock;
CREATE POLICY "Users can update unlocked customer due stock"
  ON public.customer_due_stock FOR UPDATE
  USING (locked_for_audit = FALSE AND auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Only admins can delete customer due stock" ON public.customer_due_stock;
CREATE POLICY "Only admins can delete customer due stock"
  ON public.customer_due_stock FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );

-- Customer Due Products policies
DROP POLICY IF EXISTS "Users can view customer due products" ON public.customer_due_products;
CREATE POLICY "Users can view customer due products"
  ON public.customer_due_products FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can insert customer due products" ON public.customer_due_products;
CREATE POLICY "Users can insert customer due products"
  ON public.customer_due_products FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can update customer due products" ON public.customer_due_products;
CREATE POLICY "Users can update customer due products"
  ON public.customer_due_products FOR UPDATE
  USING (auth.uid() IS NOT NULL);

-- Fulfillments policies
DROP POLICY IF EXISTS "Users can view fulfillments" ON public.customer_due_fulfillments;
CREATE POLICY "Users can view fulfillments"
  ON public.customer_due_fulfillments FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can insert fulfillments" ON public.customer_due_fulfillments;
CREATE POLICY "Users can insert fulfillments"
  ON public.customer_due_fulfillments FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- ============================================
-- 9. CREATE HELPER VIEWS
-- ============================================

CREATE OR REPLACE VIEW customer_due_stock_summary AS
SELECT 
  cds.id,
  cds.customer_name,
  cds.customer_mobile,
  cds.entry_mode,
  cds.invoice_number,
  cds.total_quantity,
  cds.total_value,
  cds.fulfilled_quantity,
  cds.fulfilled_value,
  cds.remaining_quantity,
  cds.remaining_value,
  cds.status,
  cds.reason,
  cds.created_at,
  COUNT(cdp.id) as product_count
FROM customer_due_stock cds
LEFT JOIN customer_due_products cdp ON cds.id = cdp.due_stock_id
GROUP BY cds.id, cds.customer_name, cds.customer_mobile, cds.entry_mode, 
         cds.invoice_number, cds.total_quantity, cds.total_value, 
         cds.fulfilled_quantity, cds.fulfilled_value, cds.remaining_quantity,
         cds.remaining_value, cds.status, cds.reason, cds.created_at;

-- ============================================
-- 10. ADD COMMENTS
-- ============================================

COMMENT ON TABLE public.customer_due_stock IS 
  'Tracks stock owed by store to customers (not yet delivered). Impacts audit calculations.';

COMMENT ON TABLE public.customer_due_products IS 
  'Individual products allocated to customer due stock entries';

COMMENT ON TABLE public.customer_due_fulfillments IS 
  'History of partial/full deliveries for customer due stock';

COMMENT ON COLUMN public.customer_due_stock.entry_mode IS 
  'product_wise: exact products known; invoice_level: only invoice total known';

COMMENT ON COLUMN public.customer_due_stock.status IS 
  'pending: awaiting delivery; pending_allocation: invoice-level without products; partially_fulfilled: some delivered; fully_fulfilled: all delivered';

COMMENT ON COLUMN public.customer_due_stock.locked_for_audit IS 
  'When true, entry cannot be modified (audit in progress)';

-- ============================================
-- MIGRATION COMPLETE
-- ============================================

COMMENT ON SCHEMA public IS 
  'Customer Due Stock Management: Track stock owed to customers, handle delayed delivery, ensure audit accuracy. Migration 025 completed on 2026-01-13';
