-- Fix: Add missing final_bill_amount column to staff_usage table
-- This column is needed by the billing API route when updating billing status

-- Add the final_bill_amount column if it doesn't exist
ALTER TABLE public.staff_usage
ADD COLUMN IF NOT EXISTS final_bill_amount DECIMAL(10, 2) DEFAULT 0;

-- Add comment explaining the column
COMMENT ON COLUMN public.staff_usage.final_bill_amount IS 'Final bill amount after deducting returns and advance: total_value - total_returned_value - advance_amount';

-- Notify PostgREST to reload the schema
NOTIFY pgrst, 'reload schema';
