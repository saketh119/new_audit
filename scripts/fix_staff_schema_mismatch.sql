-- Fix Staff Table Schema Mismatch
-- Date: 2026-01-24
-- Description: Align internal staff table schema with the application's StaffForm requirements.

-- 1. Rename 'join_date' to 'joining_date' if it exists, or create 'joining_date'
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'staff' AND column_name = 'join_date') THEN
        ALTER TABLE public.staff RENAME COLUMN join_date TO joining_date;
    ELSE
        ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS joining_date DATE DEFAULT CURRENT_DATE;
    END IF;
END $$;

-- 2. Rename 'salary' to 'basic_salary' if it exists, or create 'basic_salary'
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'staff' AND column_name = 'salary') THEN
        ALTER TABLE public.staff RENAME COLUMN salary TO basic_salary;
        -- Ensure type is correct
        ALTER TABLE public.staff ALTER COLUMN basic_salary TYPE DECIMAL(10, 2);
    ELSE
        ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS basic_salary DECIMAL(10, 2) DEFAULT 0 CHECK (basic_salary >= 0);
    END IF;
END $$;

-- 3. Add other missing columns
ALTER TABLE public.staff
ADD COLUMN IF NOT EXISTS monthly_salary DECIMAL(10, 2) DEFAULT 0 CHECK (monthly_salary >= 0),
ADD COLUMN IF NOT EXISTS incentive INTEGER DEFAULT 0 CHECK (incentive >= 0),
ADD COLUMN IF NOT EXISTS total_leave_days INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS bank_account_number TEXT,
ADD COLUMN IF NOT EXISTS bank_name TEXT,
ADD COLUMN IF NOT EXISTS bank_ifsc TEXT,
ADD COLUMN IF NOT EXISTS aadhar_number TEXT,
ADD COLUMN IF NOT EXISTS pan_number TEXT;

-- 4. Initial Data Migration (Fix any inconsistencies)
-- If monthly_salary is 0 but basic_salary is set, update it
UPDATE public.staff
SET monthly_salary = basic_salary + incentive
WHERE monthly_salary = 0 OR monthly_salary IS NULL;

-- 5. Add Constraints for Logical Consistency
-- Ensure basic_salary and monthly_salary are not null (application expects them)
ALTER TABLE public.staff 
ALTER COLUMN basic_salary SET DEFAULT 0,
ALTER COLUMN monthly_salary SET DEFAULT 0;

-- 6. Reload Schema
NOTIFY pgrst, 'reload schema';
