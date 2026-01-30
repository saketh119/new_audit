
-- NUCLEAR FIX: Recreate the Receipt Logs table entirely
-- The previous table expectation (one log per product) doesn't match the frontend (one log per order receipt event).
-- We will replace it with a structure that supports the frontend's request.

-- 1. Drop existing table and its dependencies
DROP TABLE IF EXISTS public.dynamic_order_receipt_logs CASCADE;

-- 2. Create the CORRECT table structure
CREATE TABLE public.dynamic_order_receipt_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES public.dynamic_warehouse_orders(id) ON DELETE CASCADE,
    
    -- New columns required by Frontend
    received_type TEXT,
    courier_name TEXT,
    received_date DATE,
    notes TEXT,
    
    -- Audit fields
    created_by UUID REFERENCES auth.users(id) DEFAULT auth.uid(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Restore Indexes
CREATE INDEX idx_dorl_order ON public.dynamic_order_receipt_logs(order_id);
CREATE INDEX idx_dorl_date ON public.dynamic_order_receipt_logs(received_date);

-- 4. Restore RLS Policies
ALTER TABLE public.dynamic_order_receipt_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view receipt logs" 
ON public.dynamic_order_receipt_logs FOR SELECT 
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Users can insert receipt logs" 
ON public.dynamic_order_receipt_logs FOR INSERT 
WITH CHECK (auth.uid() IS NOT NULL);

-- 5. Force Schema Cache Refresh
COMMENT ON TABLE public.dynamic_order_receipt_logs IS 'Refreshed Config';
NOTIFY pgrst, 'reload config';
