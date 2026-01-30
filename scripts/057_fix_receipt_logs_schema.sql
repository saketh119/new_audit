
-- Fix dynamic_order_receipt_logs to match frontend usage (Header-level logging)
-- The frontend logs a single "Receipt Event" rather than individual "Product Receipt" events.

-- 1. Add missing columns for Courier Info
ALTER TABLE public.dynamic_order_receipt_logs 
ADD COLUMN IF NOT EXISTS received_type TEXT,
ADD COLUMN IF NOT EXISTS courier_name TEXT;

-- 2. Relax constraints on product-specific fields (since frontend creates a header-level log)
ALTER TABLE public.dynamic_order_receipt_logs 
ALTER COLUMN product_id DROP NOT NULL;

ALTER TABLE public.dynamic_order_receipt_logs 
ALTER COLUMN quantity_received DROP NOT NULL;

-- 3. Refresh schema cache (Comment for the user: You might need to reload Supabase schema cache if using the dashboard)
NOTIFY pgrst, 'reload config';
