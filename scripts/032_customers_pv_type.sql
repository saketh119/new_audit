-- Add mobile_number and pv_type fields to customers table
-- Date: 2026-01-16
-- Description: Add customer type field for PV classification

-- Add pv_type column to customers table
ALTER TABLE public.customers 
ADD COLUMN IF NOT EXISTS pv_type TEXT CHECK (pv_type IN ('100_PV', '60_PV', 'GENERAL_DISTRIBUTOR'));

-- Create index for pv_type filtering
CREATE INDEX IF NOT EXISTS idx_customers_pv_type ON public.customers(pv_type) WHERE pv_type IS NOT NULL;

-- Add comment to explain the column
COMMENT ON COLUMN public.customers.pv_type IS 'Customer classification: 100_PV, 60_PV, or GENERAL_DISTRIBUTOR';

-- Update Customer type to include new field
COMMENT ON TABLE public.customers IS 'Customer management with credit limits, mobile numbers, and PV type classification';
