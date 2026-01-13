-- Migration: Update staff_usage table to link with staff table
-- Date: 2026-01-13
-- Description: Add proper relationship between staff_usage and staff table, add additional fields

-- Add new columns to staff_usage table to work with both staff table and manual entry
ALTER TABLE public.staff_usage 
  ADD COLUMN IF NOT EXISTS staff_name TEXT,
  ADD COLUMN IF NOT EXISTS employee_code TEXT,
  ADD COLUMN IF NOT EXISTS phone_number TEXT,
  ADD COLUMN IF NOT EXISTS designation TEXT,
  ADD COLUMN IF NOT EXISTS quantity_used DECIMAL(10, 2),
  ADD COLUMN IF NOT EXISTS unit_price DECIMAL(10, 2),
  ADD COLUMN IF NOT EXISTS total_value DECIMAL(10, 2),
  ADD COLUMN IF NOT EXISTS reason TEXT,
  ADD COLUMN IF NOT EXISTS recovery_method TEXT CHECK (recovery_method IN ('salary_deduction', 'billed', 'approved_consumption')),
  ADD COLUMN IF NOT EXISTS notes TEXT;

-- Update staff_id to reference staff table instead of auth.users
ALTER TABLE public.staff_usage DROP CONSTRAINT IF EXISTS staff_usage_staff_id_fkey;
ALTER TABLE public.staff_usage 
  ADD CONSTRAINT staff_usage_staff_id_fkey 
  FOREIGN KEY (staff_id) REFERENCES public.staff(id) ON DELETE SET NULL;

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_staff_usage_staff_id ON public.staff_usage(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_usage_date ON public.staff_usage(usage_date);
CREATE INDEX IF NOT EXISTS idx_staff_usage_recovery_method ON public.staff_usage(recovery_method);

-- Update comments
COMMENT ON COLUMN public.staff_usage.staff_id IS 'Foreign key to staff table (can be null for manual entries)';
COMMENT ON COLUMN public.staff_usage.staff_name IS 'Staff name (from staff table or manual entry)';
COMMENT ON COLUMN public.staff_usage.employee_code IS 'Employee code (from staff table or manual entry)';
COMMENT ON COLUMN public.staff_usage.recovery_method IS 'How to recover the cost: salary_deduction, billed, or approved_consumption';

-- MIGRATION COMPLETE
COMMENT ON TABLE public.staff_usage IS 
  'Staff usage tracking with link to staff management. Migration 024 completed on 2026-01-13';
