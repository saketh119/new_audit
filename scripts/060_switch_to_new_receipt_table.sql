
-- WORKAROUND FOR STUCK SCHEMA CACHE
-- The table 'dynamic_order_receipt_logs' is stuck in the PostgREST cache without the new columns.
-- We will create a fresh table with a NEW NAME to bypass the cache entirely.

-- 1. Create the NEW table
CREATE TABLE IF NOT EXISTS public.dynamic_receipt_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES public.dynamic_warehouse_orders(id) ON DELETE CASCADE,
    
    -- Correct columns from the start
    received_type TEXT,
    courier_name TEXT,
    received_date DATE,
    notes TEXT,
    
    created_by UUID REFERENCES auth.users(id) DEFAULT auth.uid(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Enable RLS
ALTER TABLE public.dynamic_receipt_events ENABLE ROW LEVEL SECURITY;

-- 3. Add Policies
DROP POLICY IF EXISTS "Users can view receipt events" ON public.dynamic_receipt_events;
DROP POLICY IF EXISTS "Users can insert receipt events" ON public.dynamic_receipt_events;

CREATE POLICY "Users can view receipt events" 
ON public.dynamic_receipt_events FOR SELECT 
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Users can insert receipt events" 
ON public.dynamic_receipt_events FOR INSERT 
WITH CHECK (auth.uid() IS NOT NULL);

-- 4. Create Indexes
CREATE INDEX IF NOT EXISTS idx_dre_order ON public.dynamic_receipt_events(order_id);
CREATE INDEX IF NOT EXISTS idx_dre_date ON public.dynamic_receipt_events(received_date);

-- 5. Force config reload just in case
NOTIFY pgrst, 'reload config';
