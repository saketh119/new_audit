-- =================================================================
-- MASTER SYSTEM REPAIR SCRIPT (V7 - DEFAULT CONSTRAINT STRATEGY)
-- =================================================================
-- Fixes "null value in column order_number" by using a DEFAULT constraint
-- backed by a SECURITY DEFINER function.
-- =================================================================

-- 1. FORCE RELOAD
NOTIFY pgrst, 'reload schema';

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;

-- =================================================================
-- PART 1: ORDER NUMBER GENERATOR (SECURITY DEFINER)
-- =================================================================
-- Must be created BEFORE the table uses it as a default

CREATE OR REPLACE FUNCTION generate_dynamic_order_number()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER -- Critical: Allows function to read sequence even if user can't
SET search_path = public
AS $$
DECLARE
  new_number TEXT;
  sequence_num INT;
BEGIN
  -- Find the max number for today (DYN-YYYYMMDD-XXXX)
  SELECT COALESCE(MAX(
    CASE 
      WHEN order_number ~ '^DYN-[0-9]{8}-[0-9]{4}$' 
      THEN CAST(SUBSTRING(order_number FROM 14 FOR 4) AS INT)
      ELSE 0
    END
  ), 0) + 1
  INTO sequence_num
  FROM dynamic_warehouse_orders
  WHERE order_number LIKE 'DYN-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '%';
  
  new_number := 'DYN-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '-' || LPAD(sequence_num::TEXT, 4, '0');
  
  RETURN new_number;
END;
$$;

GRANT EXECUTE ON FUNCTION generate_dynamic_order_number TO authenticated;
GRANT EXECUTE ON FUNCTION generate_dynamic_order_number TO service_role;

-- =================================================================
-- PART 2: DYNAMIC WAREHOUSE ORDERS (With DEFAULT Constraint)
-- =================================================================

CREATE TABLE IF NOT EXISTS public.dynamic_warehouse_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT UNIQUE NOT NULL DEFAULT generate_dynamic_order_number(), -- <--- THE FIX
  warehouse_id UUID,
  warehouse_name TEXT,
  order_date DATE DEFAULT CURRENT_DATE,
  upload_date TIMESTAMPTZ DEFAULT NOW(),
  notes TEXT,
  status TEXT DEFAULT 'Ordered',
  created_by UUID REFERENCES auth.users(id),
  
  -- Receipt Fields
  received_type TEXT,
  courier_name TEXT,
  lr_toi_number TEXT,
  dispatch_date DATE,
  received_date DATE,
  stock_checked_date DATE,
  
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Force the DEFAULT if table already exists
ALTER TABLE public.dynamic_warehouse_orders 
ALTER COLUMN order_number SET DEFAULT generate_dynamic_order_number();

-- Safely add columns if they are missing
DO $$
BEGIN
    ALTER TABLE public.dynamic_warehouse_orders ADD COLUMN IF NOT EXISTS warehouse_name TEXT;
    ALTER TABLE public.dynamic_warehouse_orders ADD COLUMN IF NOT EXISTS received_type TEXT;
    ALTER TABLE public.dynamic_warehouse_orders ADD COLUMN IF NOT EXISTS courier_name TEXT;
    ALTER TABLE public.dynamic_warehouse_orders ADD COLUMN IF NOT EXISTS lr_toi_number TEXT;
    ALTER TABLE public.dynamic_warehouse_orders ADD COLUMN IF NOT EXISTS dispatch_date DATE;
    ALTER TABLE public.dynamic_warehouse_orders ADD COLUMN IF NOT EXISTS received_date DATE;
    ALTER TABLE public.dynamic_warehouse_orders ADD COLUMN IF NOT EXISTS stock_checked_date DATE;
EXCEPTION
    WHEN duplicate_column THEN RAISE NOTICE 'Column already exists, ignoring.';
END $$;

ALTER TABLE public.dynamic_warehouse_orders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all access for authenticated users" ON public.dynamic_warehouse_orders;
CREATE POLICY "Enable all access for authenticated users" ON public.dynamic_warehouse_orders FOR ALL USING (auth.role() = 'authenticated');

-- Products Table
CREATE TABLE IF NOT EXISTS public.dynamic_order_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES public.dynamic_warehouse_orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id),
  quantity_ordered DECIMAL(10,2) NOT NULL,
  unit_price DECIMAL(10,2) NOT NULL,
  quantity_received DECIMAL(10,2) DEFAULT 0,
  has_mismatch BOOLEAN DEFAULT FALSE,
  quantity_pending DECIMAL(10,2) GENERATED ALWAYS AS (quantity_ordered - quantity_received) STORED
);

ALTER TABLE public.dynamic_order_products ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all access for authenticated users" ON public.dynamic_order_products;
CREATE POLICY "Enable all access for authenticated users" ON public.dynamic_order_products FOR ALL USING (auth.role() = 'authenticated');

-- Receipt Logs
CREATE TABLE IF NOT EXISTS public.dynamic_order_receipt_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES public.dynamic_warehouse_orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id),
  quantity_received DECIMAL(10,2) NOT NULL,
  received_date DATE DEFAULT CURRENT_DATE,
  received_by UUID REFERENCES auth.users(id),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.dynamic_order_receipt_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all access for authenticated users" ON public.dynamic_order_receipt_logs;
CREATE POLICY "Enable all access for authenticated users" ON public.dynamic_order_receipt_logs FOR ALL USING (auth.role() = 'authenticated');

-- =================================================================
-- PART 3: REMOVE OBSOLETE TRIGGERS AND FUNCTIONS
-- =================================================================

DROP TRIGGER IF EXISTS trg_set_dynamic_order_number ON public.dynamic_warehouse_orders;
DROP FUNCTION IF EXISTS set_dynamic_order_number();
DROP FUNCTION IF EXISTS create_dynamic_order(UUID, TEXT, DATE, TEXT, UUID);
DROP FUNCTION IF EXISTS create_dynamic_order(TEXT, TEXT, DATE, TEXT, TEXT);
DROP FUNCTION IF EXISTS create_dynamic_order(JSONB);
DROP FUNCTION IF EXISTS create_dynamic_order_v2(JSONB);

-- =================================================================
-- PART 4: DATA REPAIR (Fix any existing rows with bad order numbers if possible)
-- =================================================================
-- Optional: could add update logic here if needed, but risky without context.

-- =================================================================
-- PART 5: VIEW FOR ORDER RECEIPT FORM
-- =================================================================

CREATE OR REPLACE VIEW public.vw_dynamic_orders_detail AS
SELECT 
  o.id,
  o.order_number,
  o.warehouse_name,
  o.order_date,
  o.status,
  COUNT(p.id) as total_products,
  COALESCE(SUM(p.quantity_ordered), 0) as total_ordered_qty,
  COALESCE(SUM(p.quantity_ordered * p.unit_price), 0) as total_ordered_value,
  COALESCE(SUM(p.quantity_pending), 0) as pending_qty,
  COALESCE(SUM(p.quantity_pending * p.unit_price), 0) as pending_value
FROM public.dynamic_warehouse_orders o
LEFT JOIN public.dynamic_order_products p ON p.order_id = o.id
GROUP BY o.id, o.order_number, o.warehouse_name, o.order_date, o.status;

GRANT SELECT ON public.vw_dynamic_orders_detail TO authenticated;

-- =================================================================
-- PART 6: WAREHOUSE DUE TABLES
-- =================================================================
-- (Included to keep the script comprehensive)

CREATE TABLE IF NOT EXISTS public.warehouse_due (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_number TEXT UNIQUE,
  due_type TEXT NOT NULL,
  warehouse_id UUID, 
  warehouse_name TEXT,
  dispatch_date DATE,
  stock_received_date DATE,
  stock_checked_date DATE,
  toi_number TEXT,
  courier_name TEXT,
  total_quantity DECIMAL(14,4) DEFAULT 0,
  total_value DECIMAL(14,2) DEFAULT 0,
  recovery_status TEXT DEFAULT 'pending',
  audit_classification TEXT DEFAULT 'due',
  included_in_audit BOOLEAN DEFAULT TRUE,
  locked_for_audit BOOLEAN DEFAULT FALSE,
  notes TEXT,
  status TEXT DEFAULT 'active',
  created_by UUID REFERENCES auth.users(id),
  
  -- Extra columns required by frontend
  supplier TEXT,
  packaging_type TEXT,
  mailed_date DATE,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Safely add missing columns
DO $$
BEGIN
    ALTER TABLE public.warehouse_due ADD COLUMN IF NOT EXISTS supplier TEXT;
    ALTER TABLE public.warehouse_due ADD COLUMN IF NOT EXISTS packaging_type TEXT;
    ALTER TABLE public.warehouse_due ADD COLUMN IF NOT EXISTS mailed_date DATE;
EXCEPTION
    WHEN duplicate_column THEN RAISE NOTICE 'Column already exists, ignoring.';
END $$;

ALTER TABLE public.warehouse_due ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all for authenticated users" ON public.warehouse_due;
CREATE POLICY "Enable all for authenticated users" ON public.warehouse_due FOR ALL USING (auth.role() = 'authenticated');

CREATE TABLE IF NOT EXISTS public.warehouse_due_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  warehouse_due_id UUID REFERENCES public.warehouse_due(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id),
  product_name TEXT,
  product_code TEXT,
  quantity DECIMAL(14,4),
  unit_price DECIMAL(10,2),
  stock_value DECIMAL(14,2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
  remaining_quantity DECIMAL(14,4) GENERATED ALWAYS AS (quantity) STORED,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.warehouse_due_products ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all for authenticated users" ON public.warehouse_due_products;
CREATE POLICY "Enable all for authenticated users" ON public.warehouse_due_products FOR ALL USING (auth.role() = 'authenticated');

-- Entry Number Trigger
CREATE OR REPLACE FUNCTION generate_warehouse_due_entry_number()
RETURNS TRIGGER AS $$
BEGIN
  NEW.entry_number := 'WD-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || 
    LPAD((SELECT COALESCE(MAX(CAST(SUBSTRING(entry_number FROM 13) AS INTEGER)), 0) + 1 
          FROM warehouse_due 
          WHERE entry_number LIKE 'WD-' || TO_CHAR(NOW(), 'YYYYMMDD') || '%')::TEXT, 4, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_warehouse_due_entry_number ON public.warehouse_due;
CREATE TRIGGER trg_warehouse_due_entry_number
  BEFORE INSERT ON public.warehouse_due
  FOR EACH ROW
  WHEN (NEW.entry_number IS NULL)
  EXECUTE FUNCTION generate_warehouse_due_entry_number();

-- =================================================================
-- PART 7: WAREHOUSE DISPATCH (Required by Due Table frontend)
-- =================================================================

CREATE TABLE IF NOT EXISTS public.warehouse_dispatch (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  warehouse_name TEXT NOT NULL,
  dispatch_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','partial_return','all_returned','cancelled')),
  all_returned BOOLEAN NOT NULL DEFAULT false,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.warehouse_dispatch_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dispatch_id UUID NOT NULL REFERENCES public.warehouse_dispatch(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  qty_given DECIMAL(10,2) NOT NULL,
  qty_returned DECIMAL(10,2) NOT NULL DEFAULT 0,
  unit_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.warehouse_dispatch ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all" ON public.warehouse_dispatch;
CREATE POLICY "Enable all" ON public.warehouse_dispatch FOR ALL USING (auth.role() = 'authenticated');

ALTER TABLE public.warehouse_dispatch_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Enable all" ON public.warehouse_dispatch_items;
CREATE POLICY "Enable all" ON public.warehouse_dispatch_items FOR ALL USING (auth.role() = 'authenticated');

NOTIFY pgrst, 'reload schema';

SELECT 'SYSTEM REPAIR COMPLETED - DEFAULT CONSTRAINT APPLIED' as result;
