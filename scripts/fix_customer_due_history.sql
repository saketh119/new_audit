-- ==========================================
-- Customer Due Stock History Objects
-- ==========================================

-- 1. Create View for Customer Due History Summary
-- This view aggregates totals for each customer's due stock records.
CREATE OR REPLACE VIEW public.customer_due_history AS
SELECT 
    customer_id,
    customer_name,
    customer_mobile,
    -- Pending Stats
    COUNT(*) FILTER (WHERE status IN ('pending', 'pending_allocation', 'partially_fulfilled')) as pending_records,
    SUM(remaining_quantity) as pending_quantity,
    SUM(remaining_value) as pending_value,
    -- Delivered Stats
    COUNT(*) FILTER (WHERE status = 'fully_fulfilled') as delivered_records,
    SUM(fulfilled_quantity) as total_delivered_quantity,
    SUM(fulfilled_value) as total_delivered_value,
    -- Total Totals
    COUNT(*) as total_records,
    SUM(total_quantity) as total_quantity,
    SUM(total_value) as total_value,
    -- Time Stats
    MAX(created_at) as last_due_created,
    MAX(fulfilled_date) as last_fulfilled_date
FROM public.customer_due_stock
GROUP BY customer_id, customer_name, customer_mobile;

-- 2. Create RPC for Granular Delivery History
-- Returns individual fulfillment records for a specific customer.
CREATE OR REPLACE FUNCTION public.get_customer_delivery_history(p_customer_id UUID)
RETURNS TABLE (
    fulfillment_id UUID,
    product_name TEXT,
    quantity_delivered DECIMAL,
    value_delivered DECIMAL,
    fulfillment_date DATE,
    delivery_time TIME,
    delivery_person_name TEXT,
    delivery_person_relation TEXT,
    delivery_method TEXT,
    otp_verified BOOLEAN,
    delivery_note TEXT,
    delivery_recorded_at TIMESTAMPTZ
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        f.id as fulfillment_id,
        p.product_name,
        f.quantity_delivered,
        f.value_delivered,
        f.fulfillment_date,
        f.delivery_time,
        f.delivery_person_name,
        f.delivery_person_relation,
        f.delivery_method,
        f.otp_verified,
        f.delivery_note,
        f.created_at as delivery_recorded_at
    FROM public.customer_due_fulfillments f
    JOIN public.customer_due_stock s ON f.due_stock_id = s.id
    JOIN public.customer_due_products p ON f.due_product_id = p.id
    WHERE s.customer_id = p_customer_id
    ORDER BY f.created_at DESC;
END;
$$;

-- Grant permissions (if needed, though RLS is disabled)
GRANT SELECT ON public.customer_due_history TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_customer_delivery_history TO anon, authenticated, service_role;
