-- Migration: Create unbilled_stock_products table for multi-product support
-- Date: 2026-01-18
-- Description: Restructure unbilled stock to store main transaction in unbilled_stock and products in unbilled_stock_products

-- =====================================================
-- 1. CREATE NEW PRODUCTS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS public.unbilled_stock_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  unbilled_stock_id UUID NOT NULL REFERENCES public.unbilled_stock(id) ON DELETE CASCADE,
  
  -- Product Info
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  product_name TEXT NOT NULL,
  product_code TEXT,
  
  -- Quantity & Value
  quantity_given DECIMAL(14,4) NOT NULL CHECK (quantity_given > 0),
  quantity_sold DECIMAL(14,4) DEFAULT 0,
  quantity_returned DECIMAL(14,4) DEFAULT 0,
  remaining_quantity DECIMAL(14,4) GENERATED ALWAYS AS (quantity_given - COALESCE(quantity_sold, 0) - COALESCE(quantity_returned, 0)) STORED,
  
  -- Pricing
  unit_price DECIMAL(10,2) NOT NULL,  -- DP - Distributor Price
  unit_mrp DECIMAL(10,2),  -- MRP - Maximum Retail Price
  total_value DECIMAL(14,2) GENERATED ALWAYS AS (quantity_given * unit_price) STORED,
  potential_mrp_value DECIMAL(14,2) GENERATED ALWAYS AS (quantity_given * COALESCE(unit_mrp, 0)) STORED,
  
  -- Per-product billing tracking
  billed_quantity DECIMAL(14,4) DEFAULT 0,
  billed_amount DECIMAL(14,2) DEFAULT 0,
  
  -- Metadata
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- 2. UPDATE UNBILLED_STOCK TABLE STRUCTURE
-- =====================================================
-- Add columns if they don't exist (for existing installations)
DO $$ 
BEGIN
  -- Add reference_number if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'unbilled_stock' AND column_name = 'reference_number') THEN
    ALTER TABLE public.unbilled_stock ADD COLUMN reference_number TEXT UNIQUE;
  END IF;

  -- Add customer_id if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'unbilled_stock' AND column_name = 'customer_id') THEN
    ALTER TABLE public.unbilled_stock ADD COLUMN customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL;
  END IF;

  -- Add customer_name if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'unbilled_stock' AND column_name = 'customer_name') THEN
    ALTER TABLE public.unbilled_stock ADD COLUMN customer_name TEXT;
  END IF;

  -- Add customer_mobile if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'unbilled_stock' AND column_name = 'customer_mobile') THEN
    ALTER TABLE public.unbilled_stock ADD COLUMN customer_mobile TEXT;
  END IF;

  -- Add given_date if not exists (renaming from received_date)
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'unbilled_stock' AND column_name = 'given_date') THEN
    ALTER TABLE public.unbilled_stock ADD COLUMN given_date DATE;
  END IF;

  -- Add total_quantity if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'unbilled_stock' AND column_name = 'total_quantity') THEN
    ALTER TABLE public.unbilled_stock ADD COLUMN total_quantity DECIMAL(14,4) DEFAULT 0;
  END IF;

  -- Add total_bill_value if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'unbilled_stock' AND column_name = 'total_bill_value') THEN
    ALTER TABLE public.unbilled_stock ADD COLUMN total_bill_value DECIMAL(14,2) DEFAULT 0;
  END IF;

  -- Add advance_amount if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'unbilled_stock' AND column_name = 'advance_amount') THEN
    ALTER TABLE public.unbilled_stock ADD COLUMN advance_amount DECIMAL(14,2) DEFAULT 0;
  END IF;

  -- Add amount_paid if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'unbilled_stock' AND column_name = 'amount_paid') THEN
    ALTER TABLE public.unbilled_stock ADD COLUMN amount_paid DECIMAL(14,2) DEFAULT 0;
  END IF;

  -- Add remaining_due if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'unbilled_stock' AND column_name = 'remaining_due') THEN
    ALTER TABLE public.unbilled_stock ADD COLUMN remaining_due DECIMAL(14,2) DEFAULT 0;
  END IF;

  -- Add last_payment_date if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'unbilled_stock' AND column_name = 'last_payment_date') THEN
    ALTER TABLE public.unbilled_stock ADD COLUMN last_payment_date TIMESTAMPTZ;
  END IF;

  -- Add billing_status if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'unbilled_stock' AND column_name = 'billing_status') THEN
    ALTER TABLE public.unbilled_stock ADD COLUMN billing_status TEXT DEFAULT 'pending' CHECK (billing_status IN ('pending', 'partial', 'billed', 'returned', 'cancelled'));
  END IF;
END $$;

-- =====================================================
-- 3. CREATE INDEXES
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_unbilled_stock_products_unbilled_stock_id 
  ON public.unbilled_stock_products(unbilled_stock_id);
  
CREATE INDEX IF NOT EXISTS idx_unbilled_stock_products_product_id 
  ON public.unbilled_stock_products(product_id);

CREATE INDEX IF NOT EXISTS idx_unbilled_stock_reference_number 
  ON public.unbilled_stock(reference_number);

CREATE INDEX IF NOT EXISTS idx_unbilled_stock_customer_id 
  ON public.unbilled_stock(customer_id);

-- =====================================================
-- 4. ENABLE ROW LEVEL SECURITY
-- =====================================================
ALTER TABLE public.unbilled_stock_products ENABLE ROW LEVEL SECURITY;

-- RLS Policies for unbilled_stock_products
CREATE POLICY "Users can view all unbilled stock products" 
  ON public.unbilled_stock_products FOR SELECT 
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Users can insert unbilled stock products" 
  ON public.unbilled_stock_products FOR INSERT 
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Users can update unbilled stock products" 
  ON public.unbilled_stock_products FOR UPDATE 
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Only admins can delete unbilled stock products" 
  ON public.unbilled_stock_products FOR DELETE 
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );

-- =====================================================
-- 5. CREATE FUNCTION TO GENERATE REFERENCE NUMBER
-- =====================================================
CREATE OR REPLACE FUNCTION generate_unbilled_stock_reference()
RETURNS TEXT AS $$
DECLARE
  new_ref TEXT;
  ref_count INT;
BEGIN
  -- Format: UB-YYYYMMDD-XXXX
  LOOP
    new_ref := 'UB-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || 
               LPAD(FLOOR(RANDOM() * 10000)::TEXT, 4, '0');
    
    -- Check if reference exists
    SELECT COUNT(*) INTO ref_count 
    FROM unbilled_stock 
    WHERE reference_number = new_ref;
    
    EXIT WHEN ref_count = 0;
  END LOOP;
  
  RETURN new_ref;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 6. ADD COMMENTS
-- =====================================================
COMMENT ON TABLE public.unbilled_stock_products IS 'Stores individual product line items for unbilled stock transactions';
COMMENT ON COLUMN public.unbilled_stock.reference_number IS 'Unique reference number to identify this transaction';
COMMENT ON COLUMN public.unbilled_stock.total_bill_value IS 'Total value of all products in this transaction';
COMMENT ON COLUMN public.unbilled_stock.billing_status IS 'pending: not billed yet, partial: some products billed, billed: all billed, returned: returned to stock, cancelled: transaction cancelled';

-- =====================================================
-- 7. MIGRATION NOTES
-- =====================================================
-- This migration:
-- 1. Creates unbilled_stock_products table for multi-product support
-- 2. Adds financial tracking fields to unbilled_stock table
-- 3. Makes unbilled_stock a "header" table and unbilled_stock_products a "details" table
-- 4. Old records without reference_number will still work (backward compatible)
-- 5. New records will have one unbilled_stock record linked to multiple unbilled_stock_products records
-- 6. Supports partial billing - track which products are billed vs pending
