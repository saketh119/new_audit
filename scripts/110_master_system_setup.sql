-- =====================================================
-- MASTER SYSTEM SETUP SCRIPT (110)
-- =====================================================
-- Target: warehouse_due, dynamic_orders, stock_adjustment
-- Description: Consolidates all required schema and triggers.

-- Ensure extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================
-- 1. WAREHOUSE DUE SYSTEM
-- =====================================================

CREATE TABLE IF NOT EXISTS public.warehouse_due (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    due_type TEXT,
    warehouse_id UUID REFERENCES public.warehouses(id) ON DELETE SET NULL,
    warehouse_name TEXT,
    dispatch_date DATE NOT NULL,
    stock_received_date DATE,
    courier_name TEXT,
    received_with_other_stock TEXT,
    stock_received_invoice TEXT,
    stock_checked_date DATE,
    toi_number TEXT,
    mailed_date DATE,
    proof_url TEXT,
    total_quantity NUMERIC(10,2) DEFAULT 0,
    total_value NUMERIC(14,2) DEFAULT 0,
    recovery_status TEXT DEFAULT 'pending',
    recovery_date DATE,
    recovery_reference TEXT,
    recovery_remarks TEXT,
    audit_classification TEXT DEFAULT 'due',
    notes TEXT,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure all columns exist in warehouse_due if table was pre-existing
DO $$ 
BEGIN
  -- Rename stock_value to total_value if found
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='stock_value') THEN
    ALTER TABLE public.warehouse_due RENAME COLUMN stock_value TO total_value;
  END IF;

  -- Add warehouse_id if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='warehouse_id') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN warehouse_id UUID REFERENCES public.warehouses(id) ON DELETE SET NULL;
  END IF;

  -- Add due_type if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='due_type') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN due_type TEXT;
  END IF;

  -- Add dispatch_date if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='dispatch_date') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN dispatch_date DATE;
  END IF;

  -- Add stock_received_date if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='stock_received_date') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN stock_received_date DATE;
  END IF;

  -- Add courier_name if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='courier_name') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN courier_name TEXT;
  END IF;

  -- Add received_with_other_stock if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='received_with_other_stock') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN received_with_other_stock TEXT;
  END IF;

  -- Add stock_received_invoice if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='stock_received_invoice') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN stock_received_invoice TEXT;
  END IF;

  -- Add stock_checked_date if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='stock_checked_date') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN stock_checked_date DATE;
  END IF;

  -- Add toi_number if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='toi_number') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN toi_number TEXT;
  END IF;

  -- Add mailed_date if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='mailed_date') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN mailed_date DATE;
  END IF;

  -- Add audit_classification if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='audit_classification') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN audit_classification TEXT DEFAULT 'due';
  END IF;

  -- Add recovery_status if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='recovery_status') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN recovery_status TEXT DEFAULT 'pending';
  END IF;

  -- Add recovery_date if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='recovery_date') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN recovery_date DATE;
  END IF;

  -- Add recovery_reference if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='recovery_reference') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN recovery_reference TEXT;
  END IF;

  -- Add recovery_remarks if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='recovery_remarks') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN recovery_remarks TEXT;
  END IF;

  -- Add proof_url if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='proof_url') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN proof_url TEXT;
  END IF;
  
  -- Add warehouse_name if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='warehouse_name') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN warehouse_name TEXT;
  END IF;

  -- Add total_quantity if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='total_quantity') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN total_quantity NUMERIC(10,2) DEFAULT 0;
  END IF;

  -- Add total_value if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due' AND column_name='total_value') THEN
    ALTER TABLE public.warehouse_due ADD COLUMN total_value NUMERIC(14,2) DEFAULT 0;
  END IF;

  -- Remove legacy CHECK constraint that causes due_type errors
  ALTER TABLE public.warehouse_due DROP CONSTRAINT IF EXISTS warehouse_due_due_type_check;

  -- Remove legacy CHECK constraint that causes recovery_status errors
  ALTER TABLE public.warehouse_due DROP CONSTRAINT IF EXISTS warehouse_due_recovery_status_check;
END $$;

CREATE TABLE IF NOT EXISTS public.warehouse_due_products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    warehouse_due_id UUID REFERENCES public.warehouse_due(id) ON DELETE CASCADE,
    product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
    product_name TEXT,
    product_code TEXT,
    quantity NUMERIC(10,2) NOT NULL,
    unit_price NUMERIC(14,2) NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure all columns exist in warehouse_due_products
DO $$ 
BEGIN
  -- Add product_name if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due_products' AND column_name='product_name') THEN
    ALTER TABLE public.warehouse_due_products ADD COLUMN product_name TEXT;
  END IF;

  -- Add product_code if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due_products' AND column_name='product_code') THEN
    ALTER TABLE public.warehouse_due_products ADD COLUMN product_code TEXT;
  END IF;

  -- Add quantity if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due_products' AND column_name='quantity') THEN
    ALTER TABLE public.warehouse_due_products ADD COLUMN quantity NUMERIC(10,2) DEFAULT 0;
  END IF;

  -- Add unit_price if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due_products' AND column_name='unit_price') THEN
    ALTER TABLE public.warehouse_due_products ADD COLUMN unit_price NUMERIC(14,2) DEFAULT 0;
  END IF;

  -- Add notes if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='warehouse_due_products' AND column_name='notes') THEN
    ALTER TABLE public.warehouse_due_products ADD COLUMN notes TEXT;
  END IF;
END $$;

-- =====================================================
-- 2. DYNAMIC ORDERS SYSTEM
-- =====================================================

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

CREATE TABLE IF NOT EXISTS public.dynamic_warehouse_orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    warehouse_id UUID REFERENCES public.warehouses(id) ON DELETE SET NULL,
    warehouse_name TEXT,
    order_number TEXT UNIQUE,
    order_date DATE NOT NULL,
    upload_date TIMESTAMPTZ DEFAULT NOW(),
    total_products INTEGER DEFAULT 0,
    total_ordered_qty NUMERIC(15,3) DEFAULT 0,
    total_received_qty NUMERIC(15,3) DEFAULT 0,
    total_ordered_value NUMERIC(15,2) DEFAULT 0,
    total_received_value NUMERIC(15,2) DEFAULT 0,
    status TEXT DEFAULT 'ordered', -- ordered, partial, completed
    notes TEXT,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Alignment for existing tables
DO $$ 
BEGIN
  -- Rename total_value if exists
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='dynamic_warehouse_orders' AND column_name='total_value') THEN
    ALTER TABLE public.dynamic_warehouse_orders RENAME COLUMN total_value TO total_ordered_value;
  END IF;

  -- Add total_received_qty if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='dynamic_warehouse_orders' AND column_name='total_received_qty') THEN
    ALTER TABLE public.dynamic_warehouse_orders ADD COLUMN total_received_qty NUMERIC(15,3) DEFAULT 0;
  END IF;

  -- Add total_received_value if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='dynamic_warehouse_orders' AND column_name='total_received_value') THEN
    ALTER TABLE public.dynamic_warehouse_orders ADD COLUMN total_received_value NUMERIC(15,2) DEFAULT 0;
  END IF;
  
  -- Add warehouse_name if missing
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='dynamic_warehouse_orders' AND column_name='warehouse_name') THEN
    ALTER TABLE public.dynamic_warehouse_orders ADD COLUMN warehouse_name TEXT;
  END IF;

  -- Remove legacy CHECK constraint that causes case-sensitivity errors
  ALTER TABLE public.dynamic_warehouse_orders DROP CONSTRAINT IF EXISTS dynamic_warehouse_orders_status_check;
  
  -- Ensure status column is lowercase compatible
  ALTER TABLE public.dynamic_warehouse_orders ALTER COLUMN status SET DEFAULT 'ordered';
END $$;

-- Order Products with Generated Columns
CREATE TABLE IF NOT EXISTS public.dynamic_order_products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID REFERENCES public.dynamic_warehouse_orders(id) ON DELETE CASCADE,
    product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
    quantity_ordered NUMERIC(15,3) NOT NULL CHECK (quantity_ordered > 0),
    quantity_received NUMERIC(15,3) DEFAULT 0 CHECK (quantity_received >= 0),
    unit_price NUMERIC(14,2) NOT NULL DEFAULT 0,
    -- Generated columns for performance & consistency
    ordered_value NUMERIC(15,2) GENERATED ALWAYS AS (quantity_ordered * unit_price) STORED,
    received_value NUMERIC(15,2) GENERATED ALWAYS AS (quantity_received * unit_price) STORED,
    quantity_pending NUMERIC(15,3) GENERATED ALWAYS AS (quantity_ordered - quantity_received) STORED,
    is_fully_received BOOLEAN GENERATED ALWAYS AS (quantity_received >= quantity_ordered) STORED,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT unique_order_product UNIQUE(order_id, product_id)
);

-- Receipt Logs (Required for updating delivery details)
CREATE TABLE IF NOT EXISTS public.dynamic_order_receipt_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID REFERENCES public.dynamic_warehouse_orders(id) ON DELETE CASCADE,
    product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
    quantity_received NUMERIC(15,3) NOT NULL,
    received_date DATE NOT NULL DEFAULT CURRENT_DATE,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- DYNAMIC ORDER NUMBER GENERATOR
CREATE OR REPLACE FUNCTION generate_dynamic_order_number()
RETURNS TEXT 
SECURITY DEFINER 
SET search_path = public
AS $$
DECLARE
  new_number TEXT;
  sequence_num INT;
BEGIN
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

-- RPC FUNCTION for Frontend
CREATE OR REPLACE FUNCTION get_next_order_number()
RETURNS TEXT AS $$
BEGIN
  RETURN generate_dynamic_order_number();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- TRIGGER FOR ORDER NUMBER
CREATE OR REPLACE FUNCTION set_dynamic_order_number()
RETURNS TRIGGER 
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.order_number IS NULL OR NEW.order_number = '' THEN
    NEW.order_number := generate_dynamic_order_number();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_set_dynamic_order_number ON public.dynamic_warehouse_orders;
CREATE TRIGGER trg_set_dynamic_order_number
  BEFORE INSERT ON public.dynamic_warehouse_orders
  FOR EACH ROW
  EXECUTE FUNCTION set_dynamic_order_number();

-- =====================================================
-- 3. STOCK ADJUSTMENT SYSTEM
-- =====================================================

-- =====================================================
-- 3. STOCK ADJUSTMENT SYSTEM
-- =====================================================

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
  billed_products JSONB NOT NULL,
  given_products JSONB NOT NULL,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Expired / Damaged Stock Table
CREATE TABLE IF NOT EXISTS public.expired_damaged_stock (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  quantity NUMERIC(10,2) NOT NULL CHECK (quantity > 0),
  reason TEXT NOT NULL, -- expired, damaged, theft, missing, near_expiry, physical_damage
  loss_value NUMERIC(14,2),
  reported_date DATE NOT NULL DEFAULT CURRENT_DATE,
  identified_date DATE,
  damage_type TEXT,
  proof_upload_url TEXT,
  batch_number TEXT,
  expiry_date DATE,
  entered_by_name TEXT,
  entered_by_role TEXT,
  status TEXT DEFAULT 'pending',
  confirmed BOOLEAN DEFAULT FALSE,
  confirmed_at TIMESTAMPTZ,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Alignment for existing expired_damaged_stock table
DO $$ 
BEGIN
  -- Add missing columns
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='expired_damaged_stock' AND column_name='reason') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN reason TEXT;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='expired_damaged_stock' AND column_name='quantity') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN quantity NUMERIC(10,2) DEFAULT 0;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='expired_damaged_stock' AND column_name='confirmed') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN confirmed BOOLEAN DEFAULT FALSE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='expired_damaged_stock' AND column_name='damage_type') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN damage_type TEXT;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='expired_damaged_stock' AND column_name='identified_date') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN identified_date DATE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='expired_damaged_stock' AND column_name='batch_number') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN batch_number TEXT;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='expired_damaged_stock' AND column_name='expiry_date') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN expiry_date DATE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='expired_damaged_stock' AND column_name='entered_by_name') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN entered_by_name TEXT;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='expired_damaged_stock' AND column_name='entered_by_role') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN entered_by_role TEXT;
  END IF;

  -- Handle legacy stock_type column constraint
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='expired_damaged_stock' AND column_name='stock_type') THEN
    ALTER TABLE public.expired_damaged_stock ALTER COLUMN stock_type DROP NOT NULL;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='expired_damaged_stock' AND column_name='loss_value') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN loss_value NUMERIC(14,2);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='expired_damaged_stock' AND column_name='reported_date') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN reported_date DATE DEFAULT CURRENT_DATE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='expired_damaged_stock' AND column_name='status') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN status TEXT DEFAULT 'pending';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='expired_damaged_stock' AND column_name='confirmed_at') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN confirmed_at TIMESTAMPTZ;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='expired_damaged_stock' AND column_name='proof_upload_url') THEN
    ALTER TABLE public.expired_damaged_stock ADD COLUMN proof_upload_url TEXT;
  END IF;

  -- Ensure reason constraint is up to date
  ALTER TABLE public.expired_damaged_stock DROP CONSTRAINT IF EXISTS expired_damaged_stock_reason_check;
  -- Update data to valid reason if NULL before adding constraint
  UPDATE public.expired_damaged_stock SET reason = 'damaged' WHERE reason IS NULL;
  
  ALTER TABLE public.expired_damaged_stock ADD CONSTRAINT expired_damaged_stock_reason_check 
    CHECK (reason IN ('expired', 'damaged', 'theft', 'missing', 'near_expiry', 'physical_damage'));
END $$;

-- 4. STOCK SUBSTITUTION TRIGGER
-- Logic: When a record is inserted into product_substitutions, 
-- deduct the quantities from the corresponding excess_stock records.

CREATE OR REPLACE FUNCTION public.handle_stock_substitution()
RETURNS TRIGGER AS $$
DECLARE
  item JSONB;
  v_excess_id UUID;
  v_qty INTEGER;
BEGIN
  -- Loop through given items in JSONB array
  -- format: [{product_id, product_name, quantity, excess_stock_id}]
  FOR item IN SELECT * FROM jsonb_array_elements(NEW.given_products)
  LOOP
    v_excess_id := (item->>'excess_stock_id')::UUID;
    v_qty := (item->>'quantity')::INTEGER;

    IF v_excess_id IS NOT NULL THEN
      -- Update available_quantity
      UPDATE public.excess_stock
      SET available_quantity = available_quantity - v_qty
      WHERE id = v_excess_id;

      -- Delete record if fully used
      DELETE FROM public.excess_stock
      WHERE id = v_excess_id AND available_quantity <= 0;
    END IF;
  END LOOP;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop legacy triggers if any to prevent double deduction
DROP TRIGGER IF EXISTS trg_handle_stock_substitution ON public.product_substitutions;
CREATE TRIGGER trg_handle_stock_substitution
  AFTER INSERT ON public.product_substitutions
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_stock_substitution();

-- Helper for updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at to new tables
DROP TRIGGER IF EXISTS trg_update_excess_stock_updated_at ON public.excess_stock;
CREATE TRIGGER trg_update_excess_stock_updated_at
    BEFORE UPDATE ON public.excess_stock
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS trg_update_expired_damaged_updated_at ON public.expired_damaged_stock;
CREATE TRIGGER trg_update_expired_damaged_updated_at
    BEFORE UPDATE ON public.expired_damaged_stock
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================================
-- 4. STORAGE BUCKET: PROOFS
-- =====================================================

DO $$
BEGIN
  -- Insert bucket if not exists
  INSERT INTO storage.buckets (id, name, public)
  VALUES ('proofs', 'proofs', true)
  ON CONFLICT (id) DO NOTHING;

  -- Create policies for the bucket
  -- 1. Public Read
  DROP POLICY IF EXISTS "Public Read Access" ON storage.objects;
  CREATE POLICY "Public Read Access" ON storage.objects FOR SELECT USING (bucket_id = 'proofs');

  -- 2. Authenticated Upload
  DROP POLICY IF EXISTS "Authenticated Upload" ON storage.objects;
  CREATE POLICY "Authenticated Upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'proofs');

  -- 3. Authenticated Delete
  DROP POLICY IF EXISTS "Authenticated Delete" ON storage.objects;
  CREATE POLICY "Authenticated Delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'proofs');
END $$;

-- =====================================================
-- 6. AGGREGATION TRIGGERS (Auto-update Header Totals)
-- =====================================================

CREATE OR REPLACE FUNCTION public.update_order_aggregates()
RETURNS TRIGGER AS $$
BEGIN
  -- When order_products are modified, update the parent order
  UPDATE public.dynamic_warehouse_orders
  SET 
    total_products = (SELECT COUNT(*) FROM public.dynamic_order_products WHERE order_id = COALESCE(NEW.order_id, OLD.order_id)),
    total_ordered_qty = (SELECT COALESCE(SUM(quantity_ordered), 0) FROM public.dynamic_order_products WHERE order_id = COALESCE(NEW.order_id, OLD.order_id)),
    total_ordered_value = (SELECT COALESCE(SUM(ordered_value), 0) FROM public.dynamic_order_products WHERE order_id = COALESCE(NEW.order_id, OLD.order_id)),
    total_received_qty = (SELECT COALESCE(SUM(quantity_received), 0) FROM public.dynamic_order_products WHERE order_id = COALESCE(NEW.order_id, OLD.order_id)),
    total_received_value = (SELECT COALESCE(SUM(received_value), 0) FROM public.dynamic_order_products WHERE order_id = COALESCE(NEW.order_id, OLD.order_id)),
    -- Update status based on progress
    status = CASE 
      WHEN (SELECT COALESCE(SUM(quantity_received), 0) FROM public.dynamic_order_products WHERE order_id = COALESCE(NEW.order_id, OLD.order_id)) = 0 THEN 'ordered'
      WHEN (SELECT COALESCE(SUM(quantity_received), 0) FROM public.dynamic_order_products WHERE order_id = COALESCE(NEW.order_id, OLD.order_id)) >= (SELECT COALESCE(SUM(quantity_ordered), 0) FROM public.dynamic_order_products WHERE order_id = COALESCE(NEW.order_id, OLD.order_id)) THEN 'completed'
      ELSE 'partial'
    END,
    updated_at = NOW()
  WHERE id = COALESCE(NEW.order_id, OLD.order_id);
  
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_update_order_aggregates ON public.dynamic_order_products;
CREATE TRIGGER trg_update_order_aggregates
  AFTER INSERT OR UPDATE OR DELETE ON public.dynamic_order_products
  FOR EACH ROW
  EXECUTE FUNCTION public.update_order_aggregates();

-- =====================================================
-- 7. ROW LEVEL SECURITY (RLS)
-- =====================================================

-- DYNAMIC ORDER RLS
ALTER TABLE IF EXISTS public.warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.dynamic_warehouse_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.dynamic_order_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.dynamic_order_receipt_logs ENABLE ROW LEVEL SECURITY;

-- WAREHOUSE DUE RLS
ALTER TABLE IF EXISTS public.warehouse_due ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.warehouse_due_products ENABLE ROW LEVEL SECURITY;

-- STOCK ADJUSTMENT RLS
ALTER TABLE IF EXISTS public.excess_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.product_substitutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.expired_damaged_stock ENABLE ROW LEVEL SECURITY;

-- UNIFIED POLICIES (Authenticated users can view/manage data)
DO $$
DECLARE
    tbl TEXT;
    tbl_list TEXT[] := ARRAY[
        'warehouses', 'dynamic_warehouse_orders', 'dynamic_order_products', 'dynamic_order_receipt_logs',
        'warehouse_due', 'warehouse_due_products', 'excess_stock', 'product_substitutions', 'expired_damaged_stock'
    ];
BEGIN
    FOREACH tbl IN ARRAY tbl_list LOOP
        EXECUTE format('DROP POLICY IF EXISTS "Authenticated users can view %I" ON public.%I', tbl, tbl);
        EXECUTE format('CREATE POLICY "Authenticated users can view %I" ON public.%I FOR SELECT TO authenticated USING (true)', tbl, tbl);
        
        EXECUTE format('DROP POLICY IF EXISTS "Authenticated users can modify %I" ON public.%I', tbl, tbl);
        EXECUTE format('CREATE POLICY "Authenticated users can modify %I" ON public.%I FOR ALL TO authenticated USING (true) WITH CHECK (true)', tbl, tbl);
    END LOOP;
END $$;

-- =====================================================
-- 8. VIEWS
-- =====================================================

DROP VIEW IF EXISTS public.vw_dynamic_orders_detail;
CREATE OR REPLACE VIEW public.vw_dynamic_orders_detail AS
SELECT 
  o.id,
  o.order_number,
  o.warehouse_id,
  o.warehouse_name,
  o.order_date,
  o.upload_date,
  o.status,
  o.total_products,
  o.total_ordered_qty,
  o.total_received_qty,
  o.total_ordered_value,
  o.total_received_value,
  o.notes,
  o.created_by,
  o.created_at,
  o.updated_at,
  -- Calculated fields
  COALESCE(o.total_ordered_qty, 0) - COALESCE(o.total_received_qty, 0) AS pending_qty,
  COALESCE(o.total_ordered_value, 0) - COALESCE(o.total_received_value, 0) AS pending_value,
  CASE 
    WHEN COALESCE(o.total_ordered_qty, 0) = 0 THEN 0
    ELSE ROUND((COALESCE(o.total_received_qty, 0) / NULLIF(o.total_ordered_qty, 0) * 100)::NUMERIC, 2)
  END AS receipt_percentage
FROM public.dynamic_warehouse_orders o;

GRANT SELECT ON public.vw_dynamic_orders_detail TO authenticated;

-- =====================================================
-- 9. DATA SYNC (Retroactively fix any 0 totals)
-- =====================================================

UPDATE public.dynamic_order_products SET updated_at = NOW();

-- =====================================================
-- 10. CACHE RELOAD
-- =====================================================

NOTIFY pgrst, 'reload schema';
NOTIFY pgrst, 'reload config';

SELECT 'Master Setup Complete with Stock Adjustment Fixes!' as result;
