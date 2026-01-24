-- Fix: Add missing return-related columns to staff_usage table
-- These columns are needed by the return API

-- Add return_notes column
ALTER TABLE public.staff_usage
ADD COLUMN IF NOT EXISTS return_notes TEXT;

-- Add returned_items column (JSONB to store array of returned items)
ALTER TABLE public.staff_usage
ADD COLUMN IF NOT EXISTS returned_items JSONB;

-- Add final_bill_amount if not already added
ALTER TABLE public.staff_usage
ADD COLUMN IF NOT EXISTS final_bill_amount DECIMAL(10, 2) DEFAULT 0;

-- Add billing_method column (for tracking if deducted from salary)
ALTER TABLE public.staff_usage
ADD COLUMN IF NOT EXISTS billing_method TEXT;

-- Add comment explaining columns
COMMENT ON COLUMN public.staff_usage.return_notes IS 'Notes/reason for product return';
COMMENT ON COLUMN public.staff_usage.returned_items IS 'Array of returned item details with quantities';
COMMENT ON COLUMN public.staff_usage.final_bill_amount IS 'Final bill after deducting returns and advance';

-- Notify PostgREST to reload the schema
NOTIFY pgrst, 'reload schema';
