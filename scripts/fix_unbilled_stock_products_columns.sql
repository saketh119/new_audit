-- Fix: Add missing columns to unbilled_stock_products table
-- These columns are needed for tracking billed, sold, and returned quantities

-- Add missing columns to unbilled_stock_products
ALTER TABLE public.unbilled_stock_products
ADD COLUMN IF NOT EXISTS quantity_billed DECIMAL(10, 2) DEFAULT 0;

ALTER TABLE public.unbilled_stock_products
ADD COLUMN IF NOT EXISTS quantity_remaining DECIMAL(10, 2) DEFAULT 0;

ALTER TABLE public.unbilled_stock_products
ADD COLUMN IF NOT EXISTS quantity_sold DECIMAL(10, 2) DEFAULT 0;

ALTER TABLE public.unbilled_stock_products
ADD COLUMN IF NOT EXISTS quantity_returned DECIMAL(10, 2) DEFAULT 0;

ALTER TABLE public.unbilled_stock_products
ADD COLUMN IF NOT EXISTS unit_mrp DECIMAL(10, 2) DEFAULT 0;

ALTER TABLE public.unbilled_stock_products
ADD COLUMN IF NOT EXISTS potential_mrp_value DECIMAL(10, 2) DEFAULT 0;

ALTER TABLE public.unbilled_stock_products
ADD COLUMN IF NOT EXISTS pv DECIMAL(10, 2) DEFAULT 0;

-- Note: quantity_remaining and potential_mrp_value are generated columns 
-- in some setups and will be auto-calculated. If they exist as regular columns,
-- this update will set their initial values.

-- Update quantity_remaining based on existing data (only if not a generated column)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'unbilled_stock_products' 
    AND column_name = 'quantity_remaining'
    AND is_generated = 'NEVER'
  ) THEN
    UPDATE public.unbilled_stock_products
    SET quantity_remaining = quantity_given - COALESCE(quantity_billed, 0) - COALESCE(quantity_sold, 0) - COALESCE(quantity_returned, 0)
    WHERE quantity_remaining = 0 AND quantity_given > 0;
  END IF;
END $$;

-- Notify PostgREST to reload the schema
NOTIFY pgrst, 'reload schema';
