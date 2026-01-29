-- FIX ANALYTICS COLUMN MISMATCH
-- The frontend is writing to 'billing_status' (likely created via loose schema or migration I missed)
-- But the analytics reads 'status'.
-- We need to sync them to ensure consistency.

-- 1. Sync 'billing_status' (billed) to 'status' (billed)
UPDATE public.unbilled_stock
SET status = 'billed'
WHERE billing_status = 'billed' AND status != 'billed';

-- 2. Also ensure records with a billing_reference are marked as billed
UPDATE public.unbilled_stock
SET status = 'billed'
WHERE status = 'pending' 
AND (billing_reference IS NOT NULL AND billing_reference != '');

-- 3. Restore Analytics Function (Same as before, but now data is clean)
DROP FUNCTION IF EXISTS get_dashboard_analytics();
DROP FUNCTION IF EXISTS get_dashboard_analytics(INT);

CREATE OR REPLACE FUNCTION get_dashboard_analytics(p_days INT DEFAULT 30)
RETURNS JSON AS $$
DECLARE
    result JSON;
    unbilled_stats JSON;
    customer_due_stats JSON;
    warehouse_stats JSON;
    total_comparison JSON;
    start_date DATE;
BEGIN
    -- Calculate start date based on input
    IF p_days IS NULL OR p_days < 0 THEN
        start_date := '2000-01-01'::DATE;
    ELSE
        start_date := CURRENT_DATE - (p_days::TEXT || ' days')::INTERVAL;
    END IF;

    -- Unbilled Stock Stats
    SELECT json_build_object(
        'pending', COUNT(*) FILTER (WHERE status = 'pending'),
        'billed', COUNT(*) FILTER (WHERE status = 'billed'),
        'partial', COUNT(*) FILTER (WHERE status = 'partial'),
        'returned', COUNT(*) FILTER (WHERE status = 'returned'),
        'cancelled', COUNT(*) FILTER (WHERE status = 'cancelled'),
        'total', COUNT(*),
        'all_time_total', (SELECT COUNT(*) FROM public.unbilled_stock)
    ) INTO unbilled_stats
    FROM public.unbilled_stock
    WHERE received_date >= start_date;

    -- Customer Due Stock Stats
    SELECT json_build_object(
        'pending', COUNT(*) FILTER (WHERE status = 'pending' OR status = 'pending_allocation'),
        'partially_fulfilled', COUNT(*) FILTER (WHERE status = 'partially_fulfilled'),
        'fully_fulfilled', COUNT(*) FILTER (WHERE status = 'fully_fulfilled'),
        'total', COUNT(*),
        'all_time_total', (SELECT COUNT(*) FROM public.customer_due_stock)
    ) INTO customer_due_stats
    FROM public.customer_due_stock
    WHERE invoice_date >= start_date;

    -- Dynamic Orders (Warehouse Orders) Stats
    SELECT json_build_object(
        'pending', COUNT(*) FILTER (WHERE status = 'Ordered'),
        'received', COUNT(*) FILTER (WHERE status = 'Fully Received'),
        'partial', COUNT(*) FILTER (WHERE status = 'Partially Received'),
        'cancelled', COUNT(*) FILTER (WHERE status = 'Cancelled'),
        'total', COUNT(*),
        'all_time_total', (SELECT COUNT(*) FROM public.dynamic_warehouse_orders)
    ) INTO warehouse_stats
    FROM public.dynamic_warehouse_orders
    WHERE order_date >= start_date;

    -- Total Comparison
    total_comparison := json_build_array(
        json_build_object('name', 'Unbilled Stock', 'count', (unbilled_stats->>'total')::INT),
        json_build_object('name', 'Customer Due', 'count', (customer_due_stats->>'total')::INT),
        json_build_object('name', 'Warehouse Orders', 'count', (warehouse_stats->>'total')::INT)
    );

    result := json_build_object(
        'unbilled', unbilled_stats,
        'customer_due', customer_due_stats,
        'warehouse', warehouse_stats,
        'comparison', total_comparison,
        'generated_at', NOW(),
        'debug', json_build_object(
            'db_now', NOW(),
            'db_tomorrow', CURRENT_DATE + 1,
            'filter_start', start_date,
            'days_filter', p_days
        )
    );

    RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
