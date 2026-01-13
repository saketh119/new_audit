-- Migration: Salary Management System
-- Date: 2026-01-13
-- Description: Comprehensive salary management with staff records, leaves, advances, and monthly processing

-- ============================================
-- 1. CREATE STAFF TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS public.staff (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  employee_code TEXT UNIQUE,
  designation TEXT NOT NULL,
  department TEXT,
  joining_date DATE NOT NULL,
  basic_salary DECIMAL(10, 2) NOT NULL CHECK (basic_salary >= 0),
  monthly_salary DECIMAL(10, 2) NOT NULL CHECK (monthly_salary >= 0),
  total_leave_days INTEGER DEFAULT 0,
  phone_number TEXT,
  email TEXT,
  address TEXT,
  bank_account_number TEXT,
  bank_name TEXT,
  bank_ifsc TEXT,
  aadhar_number TEXT,
  pan_number TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 2. CREATE SALARY TRANSACTIONS TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS public.salary_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  year INTEGER NOT NULL CHECK (year >= 2020),
  total_days INTEGER NOT NULL DEFAULT 30,
  working_days INTEGER NOT NULL CHECK (working_days >= 0),
  leaves_taken INTEGER DEFAULT 0 CHECK (leaves_taken >= 0),
  present_days INTEGER GENERATED ALWAYS AS (working_days - leaves_taken) STORED,
  
  basic_salary DECIMAL(10, 2) NOT NULL CHECK (basic_salary >= 0),
  gross_salary DECIMAL(10, 2) NOT NULL CHECK (gross_salary >= 0),
  
  -- Deductions
  advance_deduction DECIMAL(10, 2) DEFAULT 0 CHECK (advance_deduction >= 0),
  other_deductions DECIMAL(10, 2) DEFAULT 0 CHECK (other_deductions >= 0),
  total_deductions DECIMAL(10, 2) GENERATED ALWAYS AS (advance_deduction + other_deductions) STORED,
  
  -- Additions
  overtime_amount DECIMAL(10, 2) DEFAULT 0 CHECK (overtime_amount >= 0),
  bonus_amount DECIMAL(10, 2) DEFAULT 0 CHECK (bonus_amount >= 0),
  total_additions DECIMAL(10, 2) GENERATED ALWAYS AS (overtime_amount + bonus_amount) STORED,
  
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
-- 3. CREATE STAFF LEAVES TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS public.staff_leaves (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  leave_type TEXT NOT NULL CHECK (leave_type IN ('sick', 'casual', 'paid', 'unpaid', 'emergency', 'maternity', 'paternity')),
  from_date DATE NOT NULL,
  to_date DATE NOT NULL,
  total_days INTEGER NOT NULL CHECK (total_days > 0),
  reason TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  approved_by UUID REFERENCES auth.users(id),
  approved_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  CHECK (to_date >= from_date)
);

-- ============================================
-- 4. CREATE SALARY ADVANCES TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS public.salary_advances (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  advance_date DATE NOT NULL DEFAULT CURRENT_DATE,
  amount DECIMAL(10, 2) NOT NULL CHECK (amount > 0),
  reason TEXT,
  repayment_status TEXT DEFAULT 'pending' CHECK (repayment_status IN ('pending', 'partial', 'completed')),
  repaid_amount DECIMAL(10, 2) DEFAULT 0 CHECK (repaid_amount >= 0),
  remaining_amount DECIMAL(10, 2) GENERATED ALWAYS AS (amount - repaid_amount) STORED,
  repayment_months INTEGER DEFAULT 1 CHECK (repayment_months > 0),
  monthly_deduction DECIMAL(10, 2),
  payment_method TEXT CHECK (payment_method IN ('cash', 'bank_transfer', 'cheque', 'upi')),
  approved_by UUID REFERENCES auth.users(id),
  approved_at TIMESTAMPTZ,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 5. CREATE ADVANCE REPAYMENT TRACKING TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS public.advance_repayments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  advance_id UUID NOT NULL REFERENCES public.salary_advances(id) ON DELETE CASCADE,
  salary_transaction_id UUID REFERENCES public.salary_transactions(id) ON DELETE SET NULL,
  repayment_date DATE NOT NULL,
  amount DECIMAL(10, 2) NOT NULL CHECK (amount > 0),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 6. CREATE INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_staff_employee_code ON public.staff(employee_code);
CREATE INDEX IF NOT EXISTS idx_staff_is_active ON public.staff(is_active);
CREATE INDEX IF NOT EXISTS idx_staff_designation ON public.staff(designation);

CREATE INDEX IF NOT EXISTS idx_salary_transactions_staff ON public.salary_transactions(staff_id);
CREATE INDEX IF NOT EXISTS idx_salary_transactions_month_year ON public.salary_transactions(month, year);
CREATE INDEX IF NOT EXISTS idx_salary_transactions_status ON public.salary_transactions(payment_status);

CREATE INDEX IF NOT EXISTS idx_staff_leaves_staff ON public.staff_leaves(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_leaves_dates ON public.staff_leaves(from_date, to_date);
CREATE INDEX IF NOT EXISTS idx_staff_leaves_status ON public.staff_leaves(status);

CREATE INDEX IF NOT EXISTS idx_salary_advances_staff ON public.salary_advances(staff_id);
CREATE INDEX IF NOT EXISTS idx_salary_advances_status ON public.salary_advances(repayment_status);
CREATE INDEX IF NOT EXISTS idx_salary_advances_date ON public.salary_advances(advance_date);

CREATE INDEX IF NOT EXISTS idx_advance_repayments_advance ON public.advance_repayments(advance_id);

-- ============================================
-- 7. CREATE TRIGGERS FOR TIMESTAMPS
-- ============================================

CREATE OR REPLACE FUNCTION update_salary_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_staff_timestamp ON public.staff;
CREATE TRIGGER update_staff_timestamp
  BEFORE UPDATE ON public.staff
  FOR EACH ROW
  EXECUTE FUNCTION update_salary_updated_at();

DROP TRIGGER IF EXISTS update_salary_transactions_timestamp ON public.salary_transactions;
CREATE TRIGGER update_salary_transactions_timestamp
  BEFORE UPDATE ON public.salary_transactions
  FOR EACH ROW
  EXECUTE FUNCTION update_salary_updated_at();

DROP TRIGGER IF EXISTS update_staff_leaves_timestamp ON public.staff_leaves;
CREATE TRIGGER update_staff_leaves_timestamp
  BEFORE UPDATE ON public.staff_leaves
  FOR EACH ROW
  EXECUTE FUNCTION update_salary_updated_at();

DROP TRIGGER IF EXISTS update_salary_advances_timestamp ON public.salary_advances;
CREATE TRIGGER update_salary_advances_timestamp
  BEFORE UPDATE ON public.salary_advances
  FOR EACH ROW
  EXECUTE FUNCTION update_salary_updated_at();

-- ============================================
-- 8. CREATE VALIDATION FUNCTIONS
-- ============================================

CREATE OR REPLACE FUNCTION calculate_leave_days(p_from_date DATE, p_to_date DATE)
RETURNS INTEGER AS $$
BEGIN
  RETURN (p_to_date - p_from_date + 1)::INTEGER;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION validate_leave_entry()
RETURNS TRIGGER AS $$
BEGIN
  -- Calculate total days automatically
  NEW.total_days := calculate_leave_days(NEW.from_date, NEW.to_date);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS validate_leave_trigger ON public.staff_leaves;
CREATE TRIGGER validate_leave_trigger
  BEFORE INSERT OR UPDATE ON public.staff_leaves
  FOR EACH ROW
  EXECUTE FUNCTION validate_leave_entry();

-- ============================================
-- 9. CREATE RLS POLICIES
-- ============================================

ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_leaves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_advances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advance_repayments ENABLE ROW LEVEL SECURITY;

-- Staff policies
DROP POLICY IF EXISTS "Users can view all staff" ON public.staff;
CREATE POLICY "Users can view all staff"
  ON public.staff FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Managers can insert staff" ON public.staff;
CREATE POLICY "Managers can insert staff"
  ON public.staff FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'manager')
    )
  );

DROP POLICY IF EXISTS "Managers can update staff" ON public.staff;
CREATE POLICY "Managers can update staff"
  ON public.staff FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'manager')
    )
  );

DROP POLICY IF EXISTS "Only admins can delete staff" ON public.staff;
CREATE POLICY "Only admins can delete staff"
  ON public.staff FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );

-- Salary transactions policies
DROP POLICY IF EXISTS "Users can view salary transactions" ON public.salary_transactions;
CREATE POLICY "Users can view salary transactions"
  ON public.salary_transactions FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Managers can insert salary transactions" ON public.salary_transactions;
CREATE POLICY "Managers can insert salary transactions"
  ON public.salary_transactions FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'manager')
    )
  );

DROP POLICY IF EXISTS "Managers can update salary transactions" ON public.salary_transactions;
CREATE POLICY "Managers can update salary transactions"
  ON public.salary_transactions FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'manager')
    )
  );

-- Leaves policies
DROP POLICY IF EXISTS "Users can view leaves" ON public.staff_leaves;
CREATE POLICY "Users can view leaves"
  ON public.staff_leaves FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can insert leave requests" ON public.staff_leaves;
CREATE POLICY "Users can insert leave requests"
  ON public.staff_leaves FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Managers can update leaves" ON public.staff_leaves;
CREATE POLICY "Managers can update leaves"
  ON public.staff_leaves FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'manager')
    )
  );

-- Advances policies
DROP POLICY IF EXISTS "Users can view advances" ON public.salary_advances;
CREATE POLICY "Users can view advances"
  ON public.salary_advances FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Managers can insert advances" ON public.salary_advances;
CREATE POLICY "Managers can insert advances"
  ON public.salary_advances FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'manager')
    )
  );

DROP POLICY IF EXISTS "Managers can update advances" ON public.salary_advances;
CREATE POLICY "Managers can update advances"
  ON public.salary_advances FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'manager')
    )
  );

-- Repayments policies
DROP POLICY IF EXISTS "Users can view repayments" ON public.advance_repayments;
CREATE POLICY "Users can view repayments"
  ON public.advance_repayments FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Managers can insert repayments" ON public.advance_repayments;
CREATE POLICY "Managers can insert repayments"
  ON public.advance_repayments FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'manager')
    )
  );

-- ============================================
-- 10. CREATE HELPER VIEWS
-- ============================================

CREATE OR REPLACE VIEW staff_summary AS
SELECT 
  s.id,
  s.name,
  s.employee_code,
  s.designation,
  s.basic_salary,
  s.monthly_salary,
  s.is_active,
  COUNT(DISTINCT sa.id) as total_advances,
  COALESCE(SUM(sa.remaining_amount), 0) as total_pending_advances,
  COUNT(DISTINCT sl.id) FILTER (WHERE sl.status = 'approved' AND EXTRACT(YEAR FROM sl.from_date) = EXTRACT(YEAR FROM CURRENT_DATE)) as leaves_this_year
FROM staff s
LEFT JOIN salary_advances sa ON s.id = sa.staff_id AND sa.repayment_status != 'completed'
LEFT JOIN staff_leaves sl ON s.id = sl.staff_id
GROUP BY s.id, s.name, s.employee_code, s.designation, s.basic_salary, s.monthly_salary, s.is_active;

-- ============================================
-- 11. ADD COMMENTS
-- ============================================

COMMENT ON TABLE public.staff IS 
  'Staff/Employee master records with salary and personal details';

COMMENT ON TABLE public.salary_transactions IS 
  'Monthly salary processing records with working days, leaves, advances, and deductions';

COMMENT ON TABLE public.staff_leaves IS 
  'Leave requests and approvals for staff members';

COMMENT ON TABLE public.salary_advances IS 
  'Salary advance payments with repayment tracking';

COMMENT ON TABLE public.advance_repayments IS 
  'Individual repayment entries for salary advances';

-- ============================================
-- MIGRATION COMPLETE
-- ============================================

COMMENT ON SCHEMA public IS 
  'Salary Management System: Complete staff records, monthly salary processing, leaves tracking, and advances management. Migration 023 completed on 2026-01-13';
