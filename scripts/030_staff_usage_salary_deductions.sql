-- Migration: Staff Usage Salary Deductions Tracking
-- Date: 2026-01-16
-- Description: Track staff usage deductions that need to be settled from salaries

-- ============================================
-- 1. CREATE STAFF USAGE DEDUCTIONS TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS public.staff_usage_deductions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  staff_usage_id UUID NOT NULL REFERENCES public.staff_usage(id) ON DELETE CASCADE,
  deduction_amount DECIMAL(10, 2) NOT NULL CHECK (deduction_amount > 0),
  deduction_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'settled', 'cancelled')),
  
  -- Settlement details
  settled_in_salary_transaction_id UUID REFERENCES public.salary_transactions(id) ON DELETE SET NULL,
  settled_date DATE,
  settled_by UUID REFERENCES auth.users(id),
  settlement_notes TEXT,
  
  -- Audit fields
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Ensure one deduction per staff usage
  UNIQUE (staff_usage_id)
);

-- ============================================
-- 2. CREATE INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_staff_usage_deductions_staff ON public.staff_usage_deductions(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_usage_deductions_status ON public.staff_usage_deductions(status);
CREATE INDEX IF NOT EXISTS idx_staff_usage_deductions_staff_status ON public.staff_usage_deductions(staff_id, status);
CREATE INDEX IF NOT EXISTS idx_staff_usage_deductions_date ON public.staff_usage_deductions(deduction_date);

-- ============================================
-- 3. ADD RLS POLICIES
-- ============================================

ALTER TABLE public.staff_usage_deductions ENABLE ROW LEVEL SECURITY;

-- Policy for authenticated users to view deductions
CREATE POLICY "Users can view staff usage deductions"
  ON public.staff_usage_deductions
  FOR SELECT
  TO authenticated
  USING (true);

-- Policy for authenticated users to insert deductions
CREATE POLICY "Users can insert staff usage deductions"
  ON public.staff_usage_deductions
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Policy for authenticated users to update deductions
CREATE POLICY "Users can update staff usage deductions"
  ON public.staff_usage_deductions
  FOR UPDATE
  TO authenticated
  USING (true);

-- ============================================
-- 4. CREATE UPDATED_AT TRIGGER
-- ============================================

CREATE OR REPLACE FUNCTION update_staff_usage_deductions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER staff_usage_deductions_updated_at
  BEFORE UPDATE ON public.staff_usage_deductions
  FOR EACH ROW
  EXECUTE FUNCTION update_staff_usage_deductions_updated_at();

-- ============================================
-- 5. ADD COMMENTS
-- ============================================

COMMENT ON TABLE public.staff_usage_deductions IS 'Tracks salary deductions from staff usage records that need to be settled in monthly salary processing';
COMMENT ON COLUMN public.staff_usage_deductions.staff_id IS 'Reference to staff member who will have the deduction';
COMMENT ON COLUMN public.staff_usage_deductions.staff_usage_id IS 'Reference to the staff usage record that triggered this deduction';
COMMENT ON COLUMN public.staff_usage_deductions.deduction_amount IS 'Amount to be deducted from salary (in INR)';
COMMENT ON COLUMN public.staff_usage_deductions.status IS 'pending: Not yet settled, settled: Deducted from salary, cancelled: Deduction cancelled';
COMMENT ON COLUMN public.staff_usage_deductions.settled_in_salary_transaction_id IS 'Reference to the salary transaction where this was settled';

-- ============================================
-- 6. CREATE VIEW FOR PENDING DEDUCTIONS
-- ============================================

CREATE OR REPLACE VIEW public.staff_pending_deductions AS
SELECT
  sud.id,
  sud.staff_id,
  sud.staff_usage_id,
  sud.deduction_amount,
  sud.deduction_date,
  sud.status,
  s.name AS staff_name,
  s.employee_code,
  su.staff_name AS usage_staff_name,
  su.usage_date,
  su.reason,
  p.name AS product_name,
  su.quantity_used AS quantity
FROM public.staff_usage_deductions sud
JOIN public.staff s ON sud.staff_id = s.id
JOIN public.staff_usage su ON sud.staff_usage_id = su.id
LEFT JOIN public.products p ON su.product_id = p.id
WHERE sud.status = 'pending'
ORDER BY sud.deduction_date ASC;

COMMENT ON VIEW public.staff_pending_deductions IS 'Shows all pending salary deductions with staff and usage details';
