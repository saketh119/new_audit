-- Migration: 022 - Add Reference Number to Unbilled Stock
-- Purpose: Add auto-generated unique reference number for each unbilled stock record
-- Safety: Uses IF NOT EXISTS to prevent errors on re-runs

-- Add reference_number column if it doesn't exist
ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS reference_number VARCHAR(20) UNIQUE;

-- Create a sequence for generating reference numbers
CREATE SEQUENCE IF NOT EXISTS unbilled_stock_reference_seq START WITH 1000 INCREMENT BY 1;

-- Create function to generate unique reference numbers
CREATE OR REPLACE FUNCTION generate_unbilled_stock_reference()
RETURNS VARCHAR(20) AS $$
DECLARE
  ref_number VARCHAR(20);
BEGIN
  ref_number := 'UBS-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '-' || LPAD(nextval('unbilled_stock_reference_seq')::text, 6, '0');
  RETURN ref_number;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to auto-generate reference number on insert
CREATE OR REPLACE FUNCTION set_unbilled_stock_reference()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.reference_number IS NULL THEN
    NEW.reference_number := generate_unbilled_stock_reference();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS unbilled_stock_reference_trigger ON public.unbilled_stock;

-- Create trigger for reference number
CREATE TRIGGER unbilled_stock_reference_trigger
  BEFORE INSERT ON public.unbilled_stock
  FOR EACH ROW
  EXECUTE FUNCTION set_unbilled_stock_reference();

-- Add index for faster lookup by reference number
CREATE INDEX IF NOT EXISTS idx_unbilled_stock_reference 
ON public.unbilled_stock(reference_number);

-- Add comment for documentation
COMMENT ON COLUMN public.unbilled_stock.reference_number IS 
'Auto-generated unique reference number in format UBS-YYYYMMDD-XXXXXX';
