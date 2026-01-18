-- Migration: Create staff_usage_products table for multi-product support
-- Date: 2026-01-18
-- Description: Restructure staff usage to store main transaction in staff_usage and products in staff_usage_products

-- =====================================================
-- 1. CREATE NEW PRODUCTS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS public.staff_usage_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_usage_id UUID NOT NULL REFERENCES public.staff_usage(id) ON DELETE CASCADE,
  
  -- Product Info
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  product_name TEXT NOT NULL,
  product_code TEXT,
  
  -- Quantity & Value
  quantity_used DECIMAL(14,4) NOT NULL CHECK (quantity_used > 0),
  unit_price DECIMAL(10,2) NOT NULL,  -- DP - Distributor Price
  total_value DECIMAL(14,2) GENERATED ALWAYS AS (quantity_used * unit_price) STORED,
  pv_value DECIMAL(10,2) DEFAULT 0,
  
  -- Metadata
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- 2. UPDATE STAFF_USAGE TABLE STRUCTURE
-- =====================================================
-- Add columns if they don't exist (for existing installations)
DO $$ 
BEGIN
  -- Add reference_code if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'staff_usage' AND column_name = 'reference_code') THEN
    ALTER TABLE public.staff_usage ADD COLUMN reference_code TEXT UNIQUE;
  END IF;

  -- Add total_bill_amount if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'staff_usage' AND column_name = 'total_bill_amount') THEN
    ALTER TABLE public.staff_usage ADD COLUMN total_bill_amount DECIMAL(14,2) DEFAULT 0;
  END IF;

  -- Add total_pv if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'staff_usage' AND column_name = 'total_pv') THEN
    ALTER TABLE public.staff_usage ADD COLUMN total_pv DECIMAL(10,2) DEFAULT 0;
  END IF;

  -- Add advance_amount if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'staff_usage' AND column_name = 'advance_amount') THEN
    ALTER TABLE public.staff_usage ADD COLUMN advance_amount DECIMAL(14,2) DEFAULT 0;
  END IF;

  -- Add amount_paid if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'staff_usage' AND column_name = 'amount_paid') THEN
    ALTER TABLE public.staff_usage ADD COLUMN amount_paid DECIMAL(14,2) DEFAULT 0;
  END IF;

  -- Add remaining_due if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'staff_usage' AND column_name = 'remaining_due') THEN
    ALTER TABLE public.staff_usage ADD COLUMN remaining_due DECIMAL(14,2) DEFAULT 0;
  END IF;

  -- Add last_payment_date if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'staff_usage' AND column_name = 'last_payment_date') THEN
    ALTER TABLE public.staff_usage ADD COLUMN last_payment_date TIMESTAMPTZ;
  END IF;

  -- Add employee_code if not exists (renaming from employee_id)
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'staff_usage' AND column_name = 'employee_code') THEN
    ALTER TABLE public.staff_usage ADD COLUMN employee_code TEXT;
  END IF;

  -- Add phone_number if not exists (renaming from mobile)
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'staff_usage' AND column_name = 'phone_number') THEN
    ALTER TABLE public.staff_usage ADD COLUMN phone_number TEXT;
  END IF;

  -- Add designation if not exists
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_name = 'staff_usage' AND column_name = 'designation') THEN
    ALTER TABLE public.staff_usage ADD COLUMN designation TEXT;
  END IF;
END $$;

-- =====================================================
-- 3. CREATE INDEXES
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_staff_usage_products_staff_usage_id 
  ON public.staff_usage_products(staff_usage_id);
  
CREATE INDEX IF NOT EXISTS idx_staff_usage_products_product_id 
  ON public.staff_usage_products(product_id);

CREATE INDEX IF NOT EXISTS idx_staff_usage_reference_code 
  ON public.staff_usage(reference_code);

-- =====================================================
-- 4. ENABLE ROW LEVEL SECURITY
-- =====================================================
ALTER TABLE public.staff_usage_products ENABLE ROW LEVEL SECURITY;

-- RLS Policies for staff_usage_products
CREATE POLICY "Users can view all staff usage products" 
  ON public.staff_usage_products FOR SELECT 
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Users can insert staff usage products" 
  ON public.staff_usage_products FOR INSERT 
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Users can update staff usage products" 
  ON public.staff_usage_products FOR UPDATE 
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Only admins can delete staff usage products" 
  ON public.staff_usage_products FOR DELETE 
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );

-- =====================================================
-- 5. CREATE FUNCTION TO GENERATE REFERENCE CODE
-- =====================================================
CREATE OR REPLACE FUNCTION generate_staff_usage_reference()
RETURNS TEXT AS $$
DECLARE
  new_ref TEXT;
  ref_count INT;
BEGIN
  -- Format: SU-YYYYMMDD-XXXX
  LOOP
    new_ref := 'SU-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || 
               LPAD(FLOOR(RANDOM() * 10000)::TEXT, 4, '0');
    
    -- Check if reference exists
    SELECT COUNT(*) INTO ref_count 
    FROM staff_usage 
    WHERE reference_code = new_ref;
    
    EXIT WHEN ref_count = 0;
  END LOOP;
  
  RETURN new_ref;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 6. ADD COMMENTS
-- =====================================================
COMMENT ON TABLE public.staff_usage_products IS 'Stores individual product line items for staff usage transactions';
COMMENT ON COLUMN public.staff_usage.reference_code IS 'Unique reference code to group multiple products in one transaction';
COMMENT ON COLUMN public.staff_usage.total_bill_amount IS 'Total value of all products in this transaction';
COMMENT ON COLUMN public.staff_usage.total_pv IS 'Total PV of all products in this transaction';

-- =====================================================
-- 7. MIGRATION NOTES
-- =====================================================
-- This migration:
-- 1. Creates staff_usage_products table for multi-product support
-- 2. Adds financial tracking fields to staff_usage table
-- 3. Makes staff_usage a "header" table and staff_usage_products a "details" table
-- 4. Old records without reference_code will still work (backward compatible)
-- 5. New records will have one staff_usage record linked to multiple staff_usage_products records
