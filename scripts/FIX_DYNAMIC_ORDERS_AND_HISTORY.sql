-- ============================================================
-- UNIFIED DATABASE FIX: DYNAMIC ORDERS & CUSTOMER DUE HISTORY
-- ============================================================
-- This script creates/fixes:
-- 1. Dynamic Warehouse Orders tables and view
-- 2. Customer Due History view and RPC
-- ============================================================

-- ============================================================
-- SECTION 1: DYNAMIC WAREHOUSE ORDERS
-- ============================================================

-- 1. Warehouses Master (if missing)
CREATE TABLE IF NOT EXISTS public.warehouses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT,
  warehouse_name TEXT UNIQUE,
  contact_person TEXT,
  contact_number TEXT,
  address TEXT,
  is_active BOOLEAN DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Dynamic Warehouse Orders (Header)
CREATE TABLE IF NOT EXISTS public.dynamic_warehouse_orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_number TEXT UNIQUE NOT NULL,
  warehouse_id UUID REFERENCES public.warehouses(id) ON DELETE RESTRICT,
  warehouse_name TEXT, -- Denormalized for easier reporting
  order_date DATE NOT NULL,
  upload_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- Receipt tracking
  received_type TEXT,
  courier_name TEXT,
  lr_toi_number TEXT,
  dispatch_date DATE,
  received_date DATE,
  stock_checked_date DATE,
  
  -- Status tracking
  status TEXT NOT NULL DEFAULT 'Ordered' CHECK (status IN ('Ordered', 'Partially Received', 'Fully Received', 'Cancelled')),
  
  -- Totals
  total_products INT DEFAULT 0,
  total_ordered_qty DECIMAL(15,3) DEFAULT 0,
  total_received_qty DECIMAL(15,3) DEFAULT 0,
  total_ordered_value DECIMAL(15,2) DEFAULT 0,
  total_received_value DECIMAL(15,2) DEFAULT 0,
  
  -- Mismatch tracking
  has_mismatch BOOLEAN DEFAULT false,
  mismatch_notes TEXT,
  
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Dynamic Order Products (Line Items)
CREATE TABLE IF NOT EXISTS public.dynamic_order_products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES public.dynamic_warehouse_orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  
  -- Order details
  quantity_ordered DECIMAL(15,3) NOT NULL CHECK (quantity_ordered > 0),
  unit_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  ordered_value DECIMAL(15,2) GENERATED ALWAYS AS (quantity_ordered * unit_price) STORED,
  
  -- Receipt tracking
  quantity_received DECIMAL(15,3) DEFAULT 0 CHECK (quantity_received >= 0),
  received_value DECIMAL(15,2) GENERATED ALWAYS AS (quantity_received * unit_price) STORED,
  
  -- Validation
  is_fully_received BOOLEAN GENERATED ALWAYS AS (quantity_received >= quantity_ordered) STORED,
  quantity_pending DECIMAL(15,3) GENERATED ALWAYS AS (quantity_ordered - quantity_received) STORED,
  has_mismatch BOOLEAN DEFAULT false,
  
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  CONSTRAINT unique_order_product UNIQUE(order_id, product_id)
);

-- 4. Dynamic Order Receipt Logs
CREATE TABLE IF NOT EXISTS public.dynamic_order_receipt_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES public.dynamic_warehouse_orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  
  quantity_received DECIMAL(15,3) NOT NULL,
  received_date DATE NOT NULL,
  received_by UUID REFERENCES auth.users(id),
  notes TEXT,
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. View for Tracking (Matches Component Requirements)
DROP VIEW IF EXISTS public.vw_dynamic_orders_detail;
CREATE OR REPLACE VIEW public.vw_dynamic_orders_detail AS
SELECT 
  o.id,
  o.order_number,
  o.warehouse_id,
  COALESCE(o.warehouse_name, (SELECT name FROM warehouses WHERE id = o.warehouse_id), 'Unknown Warehouse') AS warehouse_name,
  o.order_date,
  o.upload_date,
  o.received_type,
  o.courier_name,
  o.lr_toi_number,
  o.dispatch_date,
  o.received_date,
  o.stock_checked_date,
  o.status,
  o.total_products,
  o.total_ordered_qty,
  o.total_received_qty,
  o.total_ordered_value,
  o.total_received_value,
  o.has_mismatch,
  o.mismatch_notes,
  o.notes,
  o.created_by,
  o.created_at,
  o.updated_at,
  o.total_ordered_qty - o.total_received_qty AS pending_qty,
  o.total_ordered_value - o.total_received_value AS pending_value,
  CASE 
    WHEN o.total_received_qty = 0 THEN 0
    ELSE ROUND((o.total_received_qty / NULLIF(o.total_ordered_qty, 0) * 100)::NUMERIC, 2)
  END AS receipt_percentage
FROM public.dynamic_warehouse_orders o;

-- ============================================================
-- SECTION 2: CUSTOMER DUE HISTORY
-- ============================================================

-- 1. Summary View
CREATE OR REPLACE VIEW public.customer_due_history AS
SELECT 
    customer_id,
    customer_name,
    customer_mobile,
    COUNT(*) FILTER (WHERE status IN ('pending', 'pending_allocation', 'partially_fulfilled')) as pending_records,
    SUM(remaining_quantity) as pending_quantity,
    SUM(remaining_value) as pending_value,
    COUNT(*) FILTER (WHERE status = 'fully_fulfilled') as delivered_records,
    SUM(fulfilled_quantity) as total_delivered_quantity,
    SUM(fulfilled_value) as total_delivered_value,
    COUNT(*) as total_records,
    SUM(total_quantity) as total_quantity,
    SUM(total_value) as total_value,
    MAX(created_at) as last_due_created,
    MAX(fulfilled_date) as last_fulfilled_date
FROM public.customer_due_stock
GROUP BY customer_id, customer_name, customer_mobile;

-- 2. Delivery History RPC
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

-- Grant Permissions
GRANT SELECT ON public.vw_dynamic_orders_detail TO authenticated, anon, service_role;
GRANT SELECT ON public.customer_due_history TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.get_customer_delivery_history TO authenticated, anon, service_role;

-- Notify pgrst
NOTIFY pgrst, 'reload schema';
