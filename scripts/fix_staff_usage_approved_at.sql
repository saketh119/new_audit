-- ============================================================
-- FIX STAFF_USAGE TABLE - Add missing approved_at column
-- Date: 2026-01-24
-- Run this in Supabase SQL Editor
-- ============================================================

-- Add the missing approved_at column to staff_usage table
ALTER TABLE public.staff_usage ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;

-- Also add approved_by column if it doesn't exist
ALTER TABLE public.staff_usage ADD COLUMN IF NOT EXISTS approved_by UUID;

-- Add other commonly missing columns for staff_usage
ALTER TABLE public.staff_usage ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ;
ALTER TABLE public.staff_usage ADD COLUMN IF NOT EXISTS rejected_by UUID;
ALTER TABLE public.staff_usage ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- Reload schema cache
NOTIFY pgrst, 'reload schema';

-- Verify columns were added
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'staff_usage' 
AND column_name IN ('approved_at', 'approved_by', 'rejected_at', 'rejected_by', 'rejection_reason');
