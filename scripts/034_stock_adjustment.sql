-- Stock Adjustment Module - Excess Stock & Product Substitution
-- Date: 2026-01-16
-- Description: Track excess stock and product substitutions given to customers

-- ============================================
-- 1. CREATE EXCESS STOCK TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS public.excess_stock (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  excess_quantity INTEGER NOT NULL CHECK (excess_quantity > 0),
  available_quantity INTEGER NOT NULL CHECK (available_quantity >= 0),
  expiry_date DATE,
  recorded_by_staff_id UUID REFERENCES public.staff(id) ON DELETE SET NULL,
  recorded_by_name TEXT NOT NULL,
  recorded_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 2. CREATE PRODUCT SUBSTITUTIONS TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS public.product_substitutions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  -- Customer Details
  customer_name TEXT NOT NULL,
  customer_mobile TEXT,
  customer_address TEXT,
  
  -- Transaction Details
  substitution_date DATE NOT NULL DEFAULT CURRENT_DATE,
  
  -- Billed Products (what was supposed to be given)
  billed_products JSONB NOT NULL, -- [{product_id, product_name, quantity}]
  
  -- Actually Given Products (excess stock products)
  given_products JSONB NOT NULL, -- [{product_id, product_name, quantity, excess_stock_id}]
  
  -- Metadata
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 3. CREATE INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_excess_stock_product_id ON public.excess_stock(product_id);
CREATE INDEX IF NOT EXISTS idx_excess_stock_recorded_date ON public.excess_stock(recorded_date DESC);
CREATE INDEX IF NOT EXISTS idx_excess_stock_available ON public.excess_stock(available_quantity) WHERE available_quantity > 0;
CREATE INDEX IF NOT EXISTS idx_excess_stock_expiry ON public.excess_stock(expiry_date) WHERE expiry_date IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_product_substitutions_date ON public.product_substitutions(substitution_date DESC);
CREATE INDEX IF NOT EXISTS idx_product_substitutions_customer ON public.product_substitutions(customer_name);
CREATE INDEX IF NOT EXISTS idx_product_substitutions_mobile ON public.product_substitutions(customer_mobile);

-- ============================================
-- 4. ENABLE ROW LEVEL SECURITY
-- ============================================

ALTER TABLE public.excess_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_substitutions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for excess_stock
CREATE POLICY "Users can view excess stock"
  ON public.excess_stock FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert excess stock"
  ON public.excess_stock FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update excess stock"
  ON public.excess_stock FOR UPDATE
  TO authenticated
  USING (true);

CREATE POLICY "Users can delete excess stock"
  ON public.excess_stock FOR DELETE
  TO authenticated
  USING (true);

-- RLS Policies for product_substitutions
CREATE POLICY "Users can view substitutions"
  ON public.product_substitutions FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert substitutions"
  ON public.product_substitutions FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Users can update substitutions"
  ON public.product_substitutions FOR UPDATE
  TO authenticated
  USING (true);

CREATE POLICY "Users can delete substitutions"
  ON public.product_substitutions FOR DELETE
  TO authenticated
  USING (true);

-- ============================================
-- 5. CREATE TRIGGERS FOR UPDATED_AT
-- ============================================

CREATE TRIGGER update_excess_stock_updated_at
  BEFORE UPDATE ON public.excess_stock
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_product_substitutions_updated_at
  BEFORE UPDATE ON public.product_substitutions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- 6. CREATE VIEWS FOR REPORTING
-- ============================================

-- View for excess stock with product details
CREATE OR REPLACE VIEW excess_stock_details AS
SELECT 
  es.id,
  es.product_id,
  p.name as product_name,
  p.category,
  p.unit,
  es.excess_quantity,
  es.available_quantity,
  es.expiry_date,
  es.recorded_by_staff_id,
  es.recorded_by_name,
  es.recorded_date,
  es.notes,
  es.created_at,
  es.updated_at,
  CASE 
    WHEN es.available_quantity = 0 THEN 'fully_used'
    WHEN es.expiry_date < CURRENT_DATE THEN 'expired'
    WHEN es.expiry_date <= CURRENT_DATE + INTERVAL '7 days' THEN 'expiring_soon'
    ELSE 'available'
  END as status
FROM public.excess_stock es
INNER JOIN public.products p ON es.product_id = p.id
ORDER BY es.recorded_date DESC;

-- View for substitution summary
CREATE OR REPLACE VIEW substitution_summary AS
SELECT 
  ps.id,
  ps.customer_name,
  ps.customer_mobile,
  ps.substitution_date,
  jsonb_array_length(ps.billed_products) as billed_products_count,
  jsonb_array_length(ps.given_products) as given_products_count,
  ps.created_at
FROM public.product_substitutions ps
ORDER BY ps.substitution_date DESC;

-- ============================================
-- 7. ADD COMMENTS
-- ============================================

COMMENT ON TABLE public.excess_stock IS 'Records of excess stock with expiry tracking';
COMMENT ON TABLE public.product_substitutions IS 'Records of product substitutions given to customers';

COMMENT ON COLUMN public.excess_stock.excess_quantity IS 'Original excess quantity recorded';
COMMENT ON COLUMN public.excess_stock.available_quantity IS 'Current available quantity (decreases with substitutions)';
COMMENT ON COLUMN public.product_substitutions.billed_products IS 'Products that were billed in external system';
COMMENT ON COLUMN public.product_substitutions.given_products IS 'Actual products given (from excess stock)';
