-- Migration: Add all missing columns to staff_usage table
-- Date: 2026-01-21
-- Description: Add billing_status, stock_taken_date, usage_category, product_name, and created_by columns

-- Add all missing columns
ALTER TABLE public.staff_usage
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS billing_status VARCHAR(20) DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS stock_taken_date DATE DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS usage_category VARCHAR(20) DEFAULT 'employee',
  ADD COLUMN IF NOT EXISTS product_name TEXT,
  ADD COLUMN IF NOT EXISTS billed_date DATE,
  ADD COLUMN IF NOT EXISTS invoice_number TEXT,
  ADD COLUMN IF NOT EXISTS invoice_proof TEXT,
  ADD COLUMN IF NOT EXISTS money_proof TEXT,
  ADD COLUMN IF NOT EXISTS billing_notes TEXT,
  ADD COLUMN IF NOT EXISTS bill_due_date DATE,
  ADD COLUMN IF NOT EXISTS return_date DATE;

-- Add check constraint for billing_status enum
ALTER TABLE public.staff_usage
  DROP CONSTRAINT IF EXISTS check_billing_status;

ALTER TABLE public.staff_usage
  ADD CONSTRAINT check_billing_status 
  CHECK (billing_status IN ('BILLED', 'PENDING', 'PARTIAL_BILLED', 'RETURN'));

-- Add check constraint for usage_category enum
ALTER TABLE public.staff_usage
  DROP CONSTRAINT IF EXISTS check_usage_category;

ALTER TABLE public.staff_usage
  ADD CONSTRAINT check_usage_category 
  CHECK (usage_category IN ('employee', 'owner', 'store'));

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_staff_usage_created_by ON public.staff_usage(created_by);
CREATE INDEX IF NOT EXISTS idx_staff_usage_billing_status ON public.staff_usage(billing_status);
CREATE INDEX IF NOT EXISTS idx_staff_usage_usage_category ON public.staff_usage(usage_category);
CREATE INDEX IF NOT EXISTS idx_staff_usage_stock_taken_date ON public.staff_usage(stock_taken_date);
CREATE INDEX IF NOT EXISTS idx_staff_usage_billed_date ON public.staff_usage(billed_date);

-- Add comments
COMMENT ON COLUMN public.staff_usage.created_by IS 'User ID who created this staff usage record';
COMMENT ON COLUMN public.staff_usage.billing_status IS 'Billing status: BILLED, PENDING, PARTIAL_BILLED, or RETURN';
COMMENT ON COLUMN public.staff_usage.stock_taken_date IS 'Date when stock was actually taken';
COMMENT ON COLUMN public.staff_usage.usage_category IS 'Usage category: employee, owner, or store';
COMMENT ON COLUMN public.staff_usage.product_name IS 'Product name at time of usage (cached for reporting)';
COMMENT ON COLUMN public.staff_usage.billed_date IS 'Date when billing was completed';
COMMENT ON COLUMN public.staff_usage.invoice_number IS 'Invoice number for billed transactions';
COMMENT ON COLUMN public.staff_usage.invoice_proof IS 'Invoice proof/copy (text or file path)';
COMMENT ON COLUMN public.staff_usage.money_proof IS 'Payment confirmation proof';
COMMENT ON COLUMN public.staff_usage.billing_notes IS 'Notes added during billing';
COMMENT ON COLUMN public.staff_usage.bill_due_date IS 'Due date for bill payment';
COMMENT ON COLUMN public.staff_usage.return_date IS 'Date when products were returned';

-- Update table comment
COMMENT ON TABLE public.staff_usage IS 'Staff usage tracking with comprehensive billing and category management - Updated 2026-01-21';
