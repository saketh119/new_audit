-- Fix: Create missing tables for salary processing
-- These tables are needed by the salary-processing-form.tsx

-- ============================================
-- 0. SALARY TRANSACTIONS TABLE (must be created first - others reference it)
-- ============================================
CREATE TABLE IF NOT EXISTS public.salary_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  year INTEGER NOT NULL CHECK (year >= 2020),
  total_days INTEGER NOT NULL DEFAULT 30,
  working_days INTEGER NOT NULL CHECK (working_days >= 0),
  leaves_taken INTEGER DEFAULT 0 CHECK (leaves_taken >= 0),
  
  basic_salary DECIMAL(10, 2) NOT NULL CHECK (basic_salary >= 0),
  incentive DECIMAL(10, 2) DEFAULT 0,
  gross_salary DECIMAL(10, 2) NOT NULL CHECK (gross_salary >= 0),
  
  -- Deductions
  advance_deduction DECIMAL(10, 2) DEFAULT 0 CHECK (advance_deduction >= 0),
  other_deductions DECIMAL(10, 2) DEFAULT 0 CHECK (other_deductions >= 0),
  other_deduction_reason TEXT,
  other_deduction_date DATE,
  
  -- Additions
  overtime_amount DECIMAL(10, 2) DEFAULT 0 CHECK (overtime_amount >= 0),
  bonus_amount DECIMAL(10, 2) DEFAULT 0 CHECK (bonus_amount >= 0),
  
  -- Net Salary
  net_salary DECIMAL(10, 2) NOT NULL CHECK (net_salary >= 0),
  
  payment_date DATE,
  payment_method TEXT CHECK (payment_method IN ('cash', 'bank_transfer', 'cheque', 'upi')),
  payment_status TEXT DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'cancelled')),
  payment_reference TEXT,
  
  remarks TEXT,
  processed_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE (staff_id, month, year)
);

-- ============================================
-- 1. SALARY ADVANCES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.salary_advances (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  amount DECIMAL(10, 2) NOT NULL CHECK (amount > 0),
  advance_date DATE NOT NULL DEFAULT CURRENT_DATE,
  reason TEXT,
  notes TEXT,
  
  -- Repayment tracking
  monthly_deduction DECIMAL(10, 2) DEFAULT 0,
  repaid_amount DECIMAL(10, 2) DEFAULT 0,
  remaining_amount DECIMAL(10, 2) GENERATED ALWAYS AS (amount - repaid_amount) STORED,
  repayment_status TEXT DEFAULT 'pending' CHECK (repayment_status IN ('pending', 'partial', 'completed', 'cancelled')),
  
  -- Approval
  approved_by UUID REFERENCES auth.users(id),
  approved_at TIMESTAMPTZ,
  
  -- Audit
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 2. ADVANCE REPAYMENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.advance_repayments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  advance_id UUID NOT NULL REFERENCES public.salary_advances(id) ON DELETE CASCADE,
  salary_transaction_id UUID REFERENCES public.salary_transactions(id) ON DELETE SET NULL,
  repayment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  amount DECIMAL(10, 2) NOT NULL CHECK (amount > 0),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 3. STAFF USAGE DEDUCTIONS TABLE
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
-- 4. STAFF USAGE DEDUCTION LOG TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.staff_usage_deduction_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_usage_id UUID REFERENCES public.staff_usage(id) ON DELETE SET NULL,
  staff_id UUID REFERENCES public.staff(id) ON DELETE SET NULL,
  reference_code TEXT,
  product_names TEXT[],
  deduction_amount DECIMAL(10, 2),
  source TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 5. CREATE INDEXES
-- ============================================
CREATE INDEX IF NOT EXISTS idx_salary_advances_staff ON public.salary_advances(staff_id);
CREATE INDEX IF NOT EXISTS idx_salary_advances_status ON public.salary_advances(repayment_status);
CREATE INDEX IF NOT EXISTS idx_advance_repayments_advance ON public.advance_repayments(advance_id);
CREATE INDEX IF NOT EXISTS idx_staff_usage_deductions_staff ON public.staff_usage_deductions(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_usage_deductions_status ON public.staff_usage_deductions(status);

-- ============================================
-- 6. ENABLE RLS AND ADD POLICIES
-- ============================================

-- Salary Transactions
ALTER TABLE public.salary_transactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view salary transactions" ON public.salary_transactions;
DROP POLICY IF EXISTS "Users can insert salary transactions" ON public.salary_transactions;
DROP POLICY IF EXISTS "Users can update salary transactions" ON public.salary_transactions;
CREATE POLICY "Users can view salary transactions" ON public.salary_transactions FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can insert salary transactions" ON public.salary_transactions FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Users can update salary transactions" ON public.salary_transactions FOR UPDATE TO authenticated USING (true);

-- Salary Advances
ALTER TABLE public.salary_advances ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view salary advances" ON public.salary_advances;
DROP POLICY IF EXISTS "Users can insert salary advances" ON public.salary_advances;
DROP POLICY IF EXISTS "Users can update salary advances" ON public.salary_advances;
CREATE POLICY "Users can view salary advances" ON public.salary_advances FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can insert salary advances" ON public.salary_advances FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Users can update salary advances" ON public.salary_advances FOR UPDATE TO authenticated USING (true);

-- Advance Repayments
ALTER TABLE public.advance_repayments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view advance repayments" ON public.advance_repayments;
DROP POLICY IF EXISTS "Users can insert advance repayments" ON public.advance_repayments;
CREATE POLICY "Users can view advance repayments" ON public.advance_repayments FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can insert advance repayments" ON public.advance_repayments FOR INSERT TO authenticated WITH CHECK (true);

-- Staff Usage Deductions
ALTER TABLE public.staff_usage_deductions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view staff usage deductions" ON public.staff_usage_deductions;
DROP POLICY IF EXISTS "Users can insert staff usage deductions" ON public.staff_usage_deductions;
DROP POLICY IF EXISTS "Users can update staff usage deductions" ON public.staff_usage_deductions;
CREATE POLICY "Users can view staff usage deductions" ON public.staff_usage_deductions FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can insert staff usage deductions" ON public.staff_usage_deductions FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Users can update staff usage deductions" ON public.staff_usage_deductions FOR UPDATE TO authenticated USING (true);

-- Staff Usage Deduction Log
ALTER TABLE public.staff_usage_deduction_log ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view deduction log" ON public.staff_usage_deduction_log;
DROP POLICY IF EXISTS "Users can insert deduction log" ON public.staff_usage_deduction_log;
CREATE POLICY "Users can view deduction log" ON public.staff_usage_deduction_log FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can insert deduction log" ON public.staff_usage_deduction_log FOR INSERT TO authenticated WITH CHECK (true);

-- Notify PostgREST to reload the schema
NOTIFY pgrst, 'reload schema';
