-- Migration: Add return and payment tracking to staff_usage table
-- Date: 2026-01-16
-- Purpose: Enable partial/full returns, payment tracking, and due amount management

-- ============================================================
-- ADD BILLING TRACKING COLUMNS
-- ============================================================
ALTER TABLE public.staff_usage
ADD COLUMN IF NOT EXISTS invoice_number TEXT,
ADD COLUMN IF NOT EXISTS billed_at TIMESTAMPTZ;

-- ============================================================
-- ADD RETURN TRACKING COLUMNS
-- ============================================================
ALTER TABLE public.staff_usage
ADD COLUMN IF NOT EXISTS return_status TEXT DEFAULT 'no_return' CHECK (return_status IN ('no_return', 'partial_return', 'full_return')),
ADD COLUMN IF NOT EXISTS returned_items JSONB, -- Stores {product_id, quantity_returned, return_value, return_date}
ADD COLUMN IF NOT EXISTS total_return_value DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS return_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS return_notes TEXT;

-- ============================================================
-- ADD PAYMENT TRACKING COLUMNS
-- ============================================================
ALTER TABLE public.staff_usage
ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'pending' CHECK (payment_status IN ('pending', 'partial', 'completed')),
ADD COLUMN IF NOT EXISTS payment_history JSONB, -- Stores [{amount_paid, payment_date, payment_mode, notes}]
ADD COLUMN IF NOT EXISTS total_paid_amount DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_payment_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS remaining_due DECIMAL(10, 2) GENERATED ALWAYS AS (
  GREATEST(0, (total_bill_amount - total_return_value - advance_amount - total_paid_amount))
) STORED;

-- ============================================================
-- ADD COMPUTED FINAL BILL COLUMN
-- ============================================================
ALTER TABLE public.staff_usage
ADD COLUMN IF NOT EXISTS final_bill_amount DECIMAL(10, 2) GENERATED ALWAYS AS (
  GREATEST(0, (total_bill_amount - total_return_value - advance_amount))
) STORED;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_staff_usage_return_status ON public.staff_usage(return_status);
CREATE INDEX IF NOT EXISTS idx_staff_usage_payment_status ON public.staff_usage(payment_status);
CREATE INDEX IF NOT EXISTS idx_staff_usage_remaining_due ON public.staff_usage(remaining_due);

-- ============================================================
-- CREATE PAYMENT HISTORY TABLE
-- Tracks all payments made by staff for their usage
-- ============================================================
CREATE TABLE IF NOT EXISTS public.staff_usage_payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_usage_id UUID REFERENCES public.staff_usage(id) ON DELETE CASCADE NOT NULL,
  amount_paid DECIMAL(10, 2) NOT NULL,
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  payment_mode TEXT CHECK (payment_mode IN ('cash', 'upi', 'card', 'bank_transfer', 'salary_deduction', 'other')),
  reference_number TEXT,
  notes TEXT,
  recorded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staff_usage_payments_usage_id ON public.staff_usage_payments(staff_usage_id);
CREATE INDEX IF NOT EXISTS idx_staff_usage_payments_date ON public.staff_usage_payments(payment_date DESC);

-- ============================================================
-- CREATE RETURN HISTORY TABLE
-- Tracks all returns for staff usage items
-- ============================================================
CREATE TABLE IF NOT EXISTS public.staff_usage_returns (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_usage_id UUID REFERENCES public.staff_usage(id) ON DELETE CASCADE NOT NULL,
  product_id UUID REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity_returned DECIMAL(10, 2) NOT NULL,
  return_value DECIMAL(10, 2) NOT NULL,
  return_date DATE NOT NULL DEFAULT CURRENT_DATE,
  return_reason TEXT,
  notes TEXT,
  recorded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staff_usage_returns_usage_id ON public.staff_usage_returns(staff_usage_id);
CREATE INDEX IF NOT EXISTS idx_staff_usage_returns_date ON public.staff_usage_returns(return_date DESC);

-- ============================================================
-- CREATE SUMMARY VIEW
-- Real-time staff usage summary with status
-- ============================================================
CREATE OR REPLACE VIEW staff_usage_summary AS
SELECT 
  su.id,
  su.staff_id,
  su.staff_name,
  su.employee_code,
  su.quantity_used,
  su.total_bill_amount,
  su.advance_amount,
  su.total_return_value,
  su.final_bill_amount,
  su.total_paid_amount,
  su.remaining_due,
  su.return_status,
  su.payment_status,
  su.usage_date,
  su.last_payment_date,
  COUNT(DISTINCT sur.id) as total_returns,
  COUNT(DISTINCT sup.id) as total_payments,
  su.created_at
FROM public.staff_usage su
LEFT JOIN public.staff_usage_returns sur ON su.id = sur.staff_usage_id
LEFT JOIN public.staff_usage_payments sup ON su.id = sup.staff_usage_id
GROUP BY su.id;

-- ============================================================
-- COMMENTS
-- ============================================================
COMMENT ON COLUMN public.staff_usage.return_status IS 'Track if items were returned: no_return, partial_return, full_return';
COMMENT ON COLUMN public.staff_usage.returned_items IS 'JSONB array of returned items with quantities and values';
COMMENT ON COLUMN public.staff_usage.total_return_value IS 'Total value of all returned items';
COMMENT ON COLUMN public.staff_usage.payment_status IS 'Payment status: pending, partial, completed';
COMMENT ON COLUMN public.staff_usage.payment_history IS 'JSONB array of payment history entries';
COMMENT ON COLUMN public.staff_usage.total_paid_amount IS 'Total amount paid by staff so far';
COMMENT ON COLUMN public.staff_usage.remaining_due IS 'Computed: final_bill - total_paid = remaining due amount';
COMMENT ON COLUMN public.staff_usage.final_bill_amount IS 'Computed: total_bill - returns - advance = final bill';
