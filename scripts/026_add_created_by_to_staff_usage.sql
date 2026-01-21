-- Migration: Add created_by column to staff_usage table
-- Date: 2026-01-21
-- Description: Add created_by column to track who created each staff usage record

-- Add created_by column
ALTER TABLE public.staff_usage
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_staff_usage_created_by ON public.staff_usage(created_by);

-- Add comment
COMMENT ON COLUMN public.staff_usage.created_by IS 'User ID who created this staff usage record';
