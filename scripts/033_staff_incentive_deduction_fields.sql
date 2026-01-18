-- Add incentive to staff table and other deduction fields to salary_transactions
-- Date: 2026-01-16
-- Description: Add incentive field to staff (basic_salary + incentive = monthly_salary) and other deduction details to salary transactions

-- ============================================
-- 1. ADD INCENTIVE COLUMN TO STAFF TABLE
-- ============================================

-- Add incentive column to staff table
ALTER TABLE public.staff 
ADD COLUMN IF NOT EXISTS incentive INTEGER DEFAULT 0 CHECK (incentive >= 0);

-- Update existing staff records to calculate incentive from existing data
-- (monthly_salary - basic_salary = incentive)
UPDATE public.staff
SET incentive = GREATEST(0, CAST(monthly_salary - basic_salary AS INTEGER))
WHERE incentive IS NULL OR incentive = 0;

-- Add comment to explain the column
COMMENT ON COLUMN public.staff.incentive IS 'Monthly incentive amount in INR. monthly_salary = basic_salary + incentive';

-- ============================================
-- 2. ADD OTHER DEDUCTION FIELDS TO SALARY_TRANSACTIONS
-- ============================================

-- Add incentive column to salary_transactions
ALTER TABLE public.salary_transactions
ADD COLUMN IF NOT EXISTS incentive INTEGER DEFAULT 0 CHECK (incentive >= 0);

-- Add other deduction reason and date columns
ALTER TABLE public.salary_transactions
ADD COLUMN IF NOT EXISTS other_deduction_reason TEXT,
ADD COLUMN IF NOT EXISTS other_deduction_date DATE;

-- Add comments
COMMENT ON COLUMN public.salary_transactions.incentive IS 'Incentive amount included in this salary transaction';
COMMENT ON COLUMN public.salary_transactions.other_deduction_reason IS 'Reason for other deductions applied to salary';
COMMENT ON COLUMN public.salary_transactions.other_deduction_date IS 'Date associated with the other deduction';

-- ============================================
-- 3. UPDATE SALARY CALCULATION VIEW (IF EXISTS)
-- ============================================

-- Update any existing views that calculate salary
-- This ensures the new incentive field is included in calculations
CREATE OR REPLACE VIEW staff_salary_summary AS
SELECT 
  s.id,
  s.name,
  s.employee_code,
  s.designation,
  s.basic_salary,
  s.incentive,
  s.monthly_salary,
  s.is_active,
  COUNT(DISTINCT st.id) as total_salary_transactions,
  COALESCE(SUM(st.net_salary), 0) as total_paid_salary,
  MAX(st.payment_date) as last_payment_date
FROM public.staff s
LEFT JOIN public.salary_transactions st ON s.id = st.staff_id
GROUP BY s.id, s.name, s.employee_code, s.designation, s.basic_salary, s.incentive, s.monthly_salary, s.is_active
ORDER BY s.name;

-- ============================================
-- 4. VALIDATION
-- ============================================

-- First, ensure all existing records are consistent by updating monthly_salary
-- to match basic_salary + incentive where it's currently less
UPDATE public.staff
SET monthly_salary = basic_salary + incentive
WHERE monthly_salary < (basic_salary + incentive);

-- Add check constraint to ensure monthly_salary >= basic_salary + incentive
-- This allows for manual adjustments if needed but ensures logical consistency
ALTER TABLE public.staff
DROP CONSTRAINT IF EXISTS check_monthly_salary_consistency;

ALTER TABLE public.staff
ADD CONSTRAINT check_monthly_salary_consistency 
CHECK (monthly_salary >= (basic_salary + incentive));

COMMENT ON CONSTRAINT check_monthly_salary_consistency ON public.staff IS 'Ensures monthly_salary is at least basic_salary + incentive';

-- ============================================
-- 5. CREATE INDEX FOR PERFORMANCE
-- ============================================

-- Index for filtering staff by incentive eligibility
CREATE INDEX IF NOT EXISTS idx_staff_incentive ON public.staff(incentive) WHERE incentive > 0;

-- Index for querying salary transactions by other deduction date
CREATE INDEX IF NOT EXISTS idx_salary_transactions_other_deduction_date 
ON public.salary_transactions(other_deduction_date) WHERE other_deduction_date IS NOT NULL;
