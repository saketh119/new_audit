
-- ====================================================
-- FINAL REPAIR SCRIPT
-- 1. Fixes "Receipt Save" Error (Stuck Cache)
-- 2. Fixes "Zero Total Amount" Error (Missing Prices)
-- ====================================================

-- PART 1: FIX RECEIPT SAVING (Create New Table)
CREATE TABLE IF NOT EXISTS public.dynamic_receipt_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID NOT NULL REFERENCES public.dynamic_warehouse_orders(id) ON DELETE CASCADE,
    received_type TEXT,
    courier_name TEXT,
    received_date DATE,
    notes TEXT,
    created_by UUID REFERENCES auth.users(id) DEFAULT auth.uid(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Relaxed RLS for this new table
    CONSTRAINT fk_order FOREIGN KEY (order_id) REFERENCES public.dynamic_warehouse_orders(id)
);

ALTER TABLE public.dynamic_receipt_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view receipt events" ON public.dynamic_receipt_events;
DROP POLICY IF EXISTS "Users can insert receipt events" ON public.dynamic_receipt_events;

CREATE POLICY "Users can view receipt events" ON public.dynamic_receipt_events FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Users can insert receipt events" ON public.dynamic_receipt_events FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);


-- PART 2: FIX ZERO PRICES (Populate missing unit prices)
-- If any product in an order has 0 price, try to fetch it from the Product Master
UPDATE dynamic_order_products dop
SET unit_price = p.distributor_price
FROM products p
WHERE dop.product_id = p.id
  AND (dop.unit_price IS NULL OR dop.unit_price = 0)
  AND p.distributor_price > 0;


-- PART 3: RECALCULATE ORDER TOTALS (Fix Zero Headers)
-- Force update the parent orders based on the (now fixed) product lines
WITH order_totals AS (
    SELECT 
        order_id,
        COUNT(*) as cnt,
        SUM(quantity_ordered) as qty,
        SUM(quantity_received) as rcv,
        SUM(quantity_ordered * unit_price) as val, -- Re-calculate carefully
        SUM(quantity_received * unit_price) as rcv_val
    FROM dynamic_order_products
    GROUP BY order_id
)
UPDATE dynamic_warehouse_orders dwo
SET 
    total_products = ot.cnt,
    total_ordered_qty = ot.qty,
    total_received_qty = ot.rcv,
    total_ordered_value = ot.val,
    total_received_value = ot.rcv_val,
    updated_at = NOW()
FROM order_totals ot
WHERE dwo.id = ot.order_id;


-- PART 4: FORCE REFRESH
NOTIFY pgrst, 'reload config';
