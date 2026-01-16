-- Migration: Add missing columns for unbilled_stock and due stock modules
-- Date: 2026-01-16
-- Purpose: Align schema with form usage in enhanced UI components

-- ============================================================
-- UNBILLED STOCK TABLE - Add staff tracking
-- ============================================================
ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS staff_id UUID REFERENCES public.staff(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS staff_name TEXT;

CREATE INDEX IF NOT EXISTS idx_unbilled_stock_staff_id ON public.unbilled_stock(staff_id);

-- ============================================================
-- DUE STOCK TABLE - Ensure all required columns exist
-- ============================================================
-- Refresh the customer_due_stock table schema (if it exists)
-- Ensure all columns that forms depend on are present

ALTER TABLE public.customer_due_stock
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'dispatched', 'delivered', 'cancelled')),
ADD COLUMN IF NOT EXISTS dispatch_status TEXT CHECK (dispatch_status IN ('pending', 'dispatched', 'in_transit', 'delivered', 'cancelled')),
ADD COLUMN IF NOT EXISTS dispatch_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS dispatched_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_customer_due_dispatch_status ON public.customer_due_stock(dispatch_status);

-- ============================================================
-- HELPER: Force PostgREST schema cache refresh (if using Supabase)
-- ============================================================
-- Notify PostgREST to reload schema
-- NOTIFY pgrst, 'reload schema';

-- ============================================================
-- COMMENTS
-- ============================================================
COMMENT ON COLUMN public.unbilled_stock.staff_id IS 'Staff member who facilitated the unbilled stock entry (optional)';
COMMENT ON COLUMN public.unbilled_stock.staff_name IS 'Name of staff member for easy reference';
COMMENT ON COLUMN public.customer_due_stock.dispatch_status IS 'Tracks dispatch status: pending -> dispatched -> in_transit -> delivered';
COMMENT ON COLUMN public.customer_due_stock.dispatch_date IS 'Date when item was marked as dispatched';
COMMENT ON COLUMN public.customer_due_stock.dispatched_by IS 'User who marked the item as dispatched';
