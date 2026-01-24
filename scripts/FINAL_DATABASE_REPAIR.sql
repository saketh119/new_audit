-- ============================================================================
-- FINAL CONSOLIDATED DATABASE REPAIR SCRIPT
-- ============================================================================
-- This script fixes ALL reported errors across:
-- 1. Dynamic Warehouse Orders (Missing tables/views)
-- 2. Customer Due History (Missing view/RPC)
-- 3. Stock Adjustments: Excess Stock & Substitutions (Missing view/tables)
-- ============================================================================

-- ============================================================
-- SECTION 1: DYNAMIC WAREHOUSE ORDERS
-- ============================================================

-- 1. Warehouses Master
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
  warehouse_name TEXT,
  order_date DATE NOT NULL,
  upload_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  received_type TEXT,
  courier_name TEXT,
  lr_toi_number TEXT,
  dispatch_date DATE,
  received_date DATE,
  stock_checked_date DATE,
  status TEXT NOT NULL DEFAULT 'Ordered' CHECK (status IN ('Ordered', 'Partially Received', 'Fully Received', 'Cancelled')),
  total_products INT DEFAULT 0,
  total_ordered_qty DECIMAL(15,3) DEFAULT 0,
  total_received_qty DECIMAL(15,3) DEFAULT 0,
  total_ordered_value DECIMAL(15,2) DEFAULT 0,
  total_received_value DECIMAL(15,2) DEFAULT 0,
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
  quantity_ordered DECIMAL(15,3) NOT NULL CHECK (quantity_ordered > 0),
  unit_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  ordered_value DECIMAL(15,2) GENERATED ALWAYS AS (quantity_ordered * unit_price) STORED,
  quantity_received DECIMAL(15,3) DEFAULT 0 CHECK (quantity_received >= 0),
  received_value DECIMAL(15,2) GENERATED ALWAYS AS (quantity_received * unit_price) STORED,
  is_fully_received BOOLEAN GENERATED ALWAYS AS (quantity_received >= quantity_ordered) STORED,
  quantity_pending DECIMAL(15,3) GENERATED ALWAYS AS (quantity_ordered - quantity_received) STORED,
  has_mismatch BOOLEAN DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT unique_order_product UNIQUE(order_id, product_id)
);

-- 4. View for Tracking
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
    WHEN o.total_ordered_qty = 0 THEN 0
    ELSE ROUND((o.total_received_qty / NULLIF(o.total_ordered_qty, 0) * 100)::NUMERIC, 2)
  END AS receipt_percentage
FROM public.dynamic_warehouse_orders o;

-- ============================================================
-- SECTION 2: CUSTOMER DUE HISTORY
-- ============================================================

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

-- ============================================================
-- SECTION 3: STOCK ADJUSTMENTS (EXCESS & SUBSTITUTIONS)
-- ============================================================

-- 1. Excess Stock Table
CREATE TABLE IF NOT EXISTS public.excess_stock (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  excess_quantity INTEGER NOT NULL CHECK (excess_quantity > 0),
  available_quantity INTEGER NOT NULL CHECK (available_quantity >= 0),
  expiry_date DATE,
  recorded_by_staff_id UUID REFERENCES public.staff(id) ON DELETE SET NULL,
  recorded_by_name TEXT NOT NULL,
  recorded_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Product Substitutions Table
CREATE TABLE IF NOT EXISTS public.product_substitutions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  customer_name TEXT NOT NULL,
  customer_mobile TEXT,
  customer_address TEXT,
  substitution_date DATE NOT NULL DEFAULT CURRENT_DATE,
  billed_products JSONB NOT NULL, -- [{product_id, product_name, quantity}]
  given_products JSONB NOT NULL, -- [{product_id, product_name, quantity, excess_stock_id}]
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Detail Views
CREATE OR REPLACE VIEW public.excess_stock_details AS
SELECT 
  es.id,
  es.product_id,
  p.name as product_name,
  p.category,
  p.unit,
  es.excess_quantity,
  es.available_quantity,
  es.expiry_date,
  es.recorded_by_staff_id,
  es.recorded_by_name,
  es.recorded_date,
  es.notes,
  es.created_at,
  es.updated_at,
  CASE 
    WHEN es.available_quantity = 0 THEN 'fully_used'
    WHEN es.expiry_date < CURRENT_DATE THEN 'expired'
    WHEN es.expiry_date <= CURRENT_DATE + INTERVAL '7 days' THEN 'expiring_soon'
    ELSE 'available'
  END as status
FROM public.excess_stock es
INNER JOIN public.products p ON es.product_id = p.id;

CREATE OR REPLACE VIEW public.substitution_summary AS
SELECT 
  ps.id,
  ps.customer_name,
  ps.customer_mobile,
  ps.substitution_date,
  jsonb_array_length(ps.billed_products) as billed_products_count,
  jsonb_array_length(ps.given_products) as given_products_count,
  ps.created_at
FROM public.product_substitutions ps;

-- ============================================================
-- SECTION 4: PERMISSIONS & CLEANUP
-- ============================================================

-- Grant Permissions
GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated, anon, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, anon, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, anon, service_role;

-- Disable RLS for ease of use (as per project pattern)
ALTER TABLE IF EXISTS public.excess_stock DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.product_substitutions DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.warehouses DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.dynamic_warehouse_orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.dynamic_order_products DISABLE ROW LEVEL SECURITY;

-- Reload Schema
NOTIFY pgrst, 'reload schema';

SELECT 'Database Repair Complete!' as result;
