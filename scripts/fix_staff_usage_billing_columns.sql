-- Add missing billing and financial tracking columns to staff_usage
ALTER TABLE public.staff_usage
ADD COLUMN IF NOT EXISTS total_billed_amount DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS total_returned_value DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS total_paid_amount DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS advance_amount DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS final_bill_amount DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS remaining_due DECIMAL(10, 2) DEFAULT 0;

-- Notify PostgREST to reload the schema
NOTIFY pgrst, 'reload schema';
