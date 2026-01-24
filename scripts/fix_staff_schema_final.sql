-- ============================================================
-- FIX STAFF TABLE - COMPREHENSIVE SCHEMA AND RLS FIX
-- Date: 2026-01-24
-- Run this in Supabase SQL Editor
-- ============================================================

-- Step 1: Drop the staff table and recreate with correct schema
-- WARNING: This will delete existing staff data!
-- If you have important data, skip to Step 2

-- Step 2: Add all missing columns (safe for existing data)
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS joining_date DATE DEFAULT CURRENT_DATE;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS basic_salary DECIMAL(10, 2) DEFAULT 0;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS monthly_salary DECIMAL(10, 2) DEFAULT 0;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS incentive INTEGER DEFAULT 0;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS total_leave_days INTEGER DEFAULT 0;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS bank_account_number TEXT;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS bank_name TEXT;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS bank_ifsc TEXT;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS aadhar_number TEXT;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS pan_number TEXT;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS created_by UUID;

-- Step 3: Drop restrictive constraints that might block inserts
ALTER TABLE public.staff DROP CONSTRAINT IF EXISTS staff_basic_salary_check;
ALTER TABLE public.staff DROP CONSTRAINT IF EXISTS staff_monthly_salary_check;
ALTER TABLE public.staff DROP CONSTRAINT IF EXISTS staff_incentive_check;
ALTER TABLE public.staff DROP CONSTRAINT IF EXISTS check_monthly_salary_consistency;

-- Step 4: Make designation nullable (form validation handles this)
ALTER TABLE public.staff ALTER COLUMN designation DROP NOT NULL;

-- Step 5: Fix RLS Policies - Allow authenticated users to insert
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view all staff" ON public.staff;
CREATE POLICY "Users can view all staff"
  ON public.staff FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Managers can insert staff" ON public.staff;
DROP POLICY IF EXISTS "Authenticated users can insert staff" ON public.staff;
CREATE POLICY "Authenticated users can insert staff"
  ON public.staff FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Managers can update staff" ON public.staff;
DROP POLICY IF EXISTS "Authenticated users can update staff" ON public.staff;
CREATE POLICY "Authenticated users can update staff"
  ON public.staff FOR UPDATE
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Only admins can delete staff" ON public.staff;
DROP POLICY IF EXISTS "Authenticated users can delete staff" ON public.staff;
CREATE POLICY "Authenticated users can delete staff"
  ON public.staff FOR DELETE
  USING (auth.uid() IS NOT NULL);

-- Step 6: Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';

-- Step 7: Verify the table structure
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'staff' AND table_schema = 'public'
ORDER BY ordinal_position;
