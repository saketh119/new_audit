-- Migration: Add missing financial fields to staff_usage
-- Date: 2026-01-16
-- Context: Frontend inserts `advance_amount`, `total_bill_amount`, `total_pv`, `pv_value`, and `reference_code`
-- This migration aligns the database schema with the UI and API usage.

ALTER TABLE public.staff_usage
  ADD COLUMN IF NOT EXISTS reference_code TEXT,
  ADD COLUMN IF NOT EXISTS pv_value DECIMAL(10, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_bill_amount DECIMAL(10, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_pv DECIMAL(10, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS advance_amount DECIMAL(10, 2) DEFAULT 0;

COMMENT ON COLUMN public.staff_usage.reference_code IS 'Client-generated code to group related usage rows';
COMMENT ON COLUMN public.staff_usage.pv_value IS 'PV value for the row (quantity_used × product PV)';
COMMENT ON COLUMN public.staff_usage.total_bill_amount IS 'Grand total for the usage session copied per row for quick reporting';
COMMENT ON COLUMN public.staff_usage.total_pv IS 'Grand PV for the usage session copied per row for quick reporting';
COMMENT ON COLUMN public.staff_usage.advance_amount IS 'Advance/partial payment received against the usage bill';

-- Optional helper index for grouping by reference_code
CREATE INDEX IF NOT EXISTS idx_staff_usage_reference_code ON public.staff_usage(reference_code);
