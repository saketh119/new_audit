-- Comprehensive Fix for Schema Issues
-- 1. Fix missing columns in expired_damaged_stock (PGRST204 error)
-- 2. Create missing dynamic_warehouse_orders tables (Relation does not exist error)
-- 3. Fix order_number generation in dynamic_warehouse_orders

-- ==========================================
-- 1. FIX EXPIRED DAMAGED STOCK TABLE
-- ==========================================

DO $$ 
BEGIN
  -- Add confirmed column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'expired_damaged_stock' AND column_name = 'confirmed') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN confirmed BOOLEAN DEFAULT FALSE;
  END IF;

  -- Add damage_type column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'expired_damaged_stock' AND column_name = 'damage_type') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN damage_type TEXT;
  END IF;

  -- Add identified_date column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'expired_damaged_stock' AND column_name = 'identified_date') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN identified_date DATE;
  END IF;

  -- Add batch_number column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'expired_damaged_stock' AND column_name = 'batch_number') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN batch_number TEXT;
  END IF;

  -- Add entered_by_name column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'expired_damaged_stock' AND column_name = 'entered_by_name') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN entered_by_name TEXT;
  END IF;

  -- Add entered_by_role column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'expired_damaged_stock' AND column_name = 'entered_by_role') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN entered_by_role TEXT;
  END IF;

  -- Add expiry_date column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'expired_damaged_stock' AND column_name = 'expiry_date') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN expiry_date DATE;
  END IF;
END $$;

-- Update constraint to allow new reason types
ALTER TABLE public.expired_damaged_stock DROP CONSTRAINT IF EXISTS expired_damaged_stock_reason_check;
ALTER TABLE public.expired_damaged_stock 
ADD CONSTRAINT expired_damaged_stock_reason_check 
CHECK (reason IN ('expired', 'damaged', 'theft', 'missing', 'near_expiry', 'physical_damage'));


-- ==========================================
-- 2. CREATE DYNAMIC WAREHOUSE ORDERS TABLES
-- ==========================================

-- 2.1 WAREHOUSES TABLE
CREATE TABLE IF NOT EXISTS public.warehouses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  warehouse_name TEXT NOT NULL UNIQUE,
  contact_person TEXT,
  contact_number TEXT,
  address TEXT,
  is_active BOOLEAN DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure warehouse_name column exists if table already existed with different schema
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'warehouses' AND column_name = 'warehouse_name') THEN
    ALTER TABLE public.warehouses ADD COLUMN warehouse_name TEXT;
  END IF;
END $$;

-- 2.2 DYNAMIC WAREHOUSE ORDERS (Header)
CREATE TABLE IF NOT EXISTS public.dynamic_warehouse_orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_number TEXT UNIQUE NOT NULL,
  warehouse_id UUID NOT NULL REFERENCES public.warehouses(id) ON DELETE RESTRICT,
  order_date DATE NOT NULL,
  upload_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  -- Receipt tracking
  received_type TEXT CHECK (received_type IN ('Courier', 'Transport', 'Other', NULL)),
  courier_name TEXT,
  received_date DATE,
  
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

-- 2.3 DYNAMIC ORDER PRODUCTS (Line Items)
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

-- 2.4 DYNAMIC ORDER RECEIPT LOGS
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

-- Enable RLS
ALTER TABLE public.dynamic_warehouse_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dynamic_order_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dynamic_order_receipt_logs ENABLE ROW LEVEL SECURITY;

-- Add policies if they don't exist
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'dynamic_warehouse_orders') THEN
    CREATE POLICY "Users can manage orders" ON public.dynamic_warehouse_orders FOR ALL USING (auth.uid() IS NOT NULL);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'dynamic_order_products') THEN
    CREATE POLICY "Users can manage order products" ON public.dynamic_order_products FOR ALL USING (auth.uid() IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'dynamic_order_receipt_logs') THEN
     CREATE POLICY "Users can manage receipts" ON public.dynamic_order_receipt_logs FOR ALL USING (auth.uid() IS NOT NULL);
  END IF;
END $$;


-- ==========================================
-- 3. FIX DYNAMIC WAREHOUSE ORDERS TRIGGER
-- ==========================================

-- Function to generate order number
CREATE OR REPLACE FUNCTION generate_dynamic_order_number()
RETURNS TEXT AS $$
DECLARE
  new_number TEXT;
  sequence_num INT;
BEGIN
  -- Format: DYN-YYYYMMDD-XXXX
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
$$ LANGUAGE plpgsql;

-- Trigger function
CREATE OR REPLACE FUNCTION set_dynamic_order_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.order_number IS NULL OR NEW.order_number = '' THEN
    NEW.order_number := generate_dynamic_order_number();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Recreate Trigger
DROP TRIGGER IF EXISTS trg_set_dynamic_order_number ON public.dynamic_warehouse_orders;

CREATE TRIGGER trg_set_dynamic_order_number
  BEFORE INSERT ON public.dynamic_warehouse_orders
  FOR EACH ROW
  EXECUTE FUNCTION set_dynamic_order_number();


-- ==========================================
-- 4. RELOAD SCHEMA CACHE
-- ==========================================
NOTIFY pgrst, 'reload schema';
