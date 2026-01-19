-- Add Barcode field to Products table
-- Version: 1.0
-- Date: January 19, 2026

-- Add barcode column to products table
ALTER TABLE public.products 
ADD COLUMN IF NOT EXISTS barcode TEXT;

-- Add index for faster barcode lookups
CREATE INDEX IF NOT EXISTS idx_products_barcode ON public.products(barcode);

-- Add comment
COMMENT ON COLUMN public.products.barcode IS 'Product barcode for scanning and quick lookup';
