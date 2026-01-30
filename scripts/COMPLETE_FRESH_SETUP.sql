-- ============================================================
-- COMPLETE FRESH DATABASE SETUP FOR STOCK AUDIT SOFTWARE
-- Run this in a NEW Supabase project's SQL Editor
-- Date: January 24, 2026
-- ============================================================
-- This script creates ALL tables needed for the application 
-- with correct calculations for stock qty and money tracking
-- 
-- CALCULATION FORMULAS:
-- Unbilled Stock: remaining_due = total_bill_value - advance_amount - amount_paid
-- Customer Due: remaining_value = total_value - fulfilled_value
-- Staff Usage: total_value = quantity_used * unit_price
-- ============================================================

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- SECTION 1: CORE TABLES
-- ============================================================

-- 1. Profiles (User Management)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  email TEXT,
  role TEXT DEFAULT 'staff' CHECK (role IN ('admin', 'manager', 'staff')),
  phone TEXT,
  avatar_url TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Products (Master Product List)
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  product_code TEXT UNIQUE,
  barcode TEXT,
  category TEXT,
  unit TEXT DEFAULT 'pcs',
  
  -- Pricing
  cost_price DECIMAL(10, 2) DEFAULT 0,
  selling_price DECIMAL(10, 2) DEFAULT 0,
  mrp DECIMAL(10, 2) DEFAULT 0,
  distributor_price DECIMAL(10, 2) DEFAULT 0,
  pv DECIMAL(10, 2) DEFAULT 0,
  
  -- Stock
  current_stock DECIMAL(10, 2) DEFAULT 0,
  min_stock_level DECIMAL(10, 2) DEFAULT 0,
  max_stock_level DECIMAL(10, 2) DEFAULT 0,
  
  -- Status
  is_active BOOLEAN DEFAULT true,
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Customers
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  mobile_number TEXT NOT NULL,
  customer_id TEXT,
  customer_code TEXT,
  email TEXT,
  address TEXT,
  upline_name TEXT,
  pv_type TEXT DEFAULT 'retail' CHECK (pv_type IN ('retail', 'wholesale', 'distributor')),
  
  -- Credit Management
  credit_limit DECIMAL(10, 2) DEFAULT 50000,
  current_balance DECIMAL(10, 2) DEFAULT 0,
  
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Staff
CREATE TABLE IF NOT EXISTS public.staff (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  employee_code TEXT UNIQUE,
  phone_number TEXT,
  email TEXT,
  designation TEXT,
  department TEXT,
  salary DECIMAL(10, 2) DEFAULT 0,
  join_date DATE,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- SECTION 2: UNBILLED STOCK (Customer Due from Store)
-- Formula: remaining_due = total_bill_value - advance_amount - amount_paid
-- ============================================================

CREATE TABLE IF NOT EXISTS public.unbilled_stock (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  -- Reference
  reference_number TEXT UNIQUE,
  
  -- Customer Info
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_name TEXT,
  customer_mobile TEXT,
  
  -- Old single product fields (legacy support)
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  quantity DECIMAL(10, 2) DEFAULT 0,
  cost_price DECIMAL(10, 2) DEFAULT 0,
  total_value DECIMAL(10, 2) DEFAULT 0,
  
  -- Multi-product aggregate fields
  total_quantity DECIMAL(10, 2) DEFAULT 0,
  total_bill_value DECIMAL(10, 2) DEFAULT 0,
  potential_mrp_value DECIMAL(10, 2) DEFAULT 0,
  pv_value DECIMAL(10, 2) DEFAULT 0,
  
  -- Payment Tracking (KEY FORMULAS HERE)
  advance_amount DECIMAL(10, 2) DEFAULT 0,  -- Initial advance paid
  amount_paid DECIMAL(10, 2) DEFAULT 0,     -- Additional payments made
  remaining_due DECIMAL(10, 2) DEFAULT 0,   -- = total_bill_value - advance_amount - amount_paid
  due_amount DECIMAL(10, 2) DEFAULT 0,      -- Alias for remaining_due
  
  -- Dates
  given_date DATE,
  received_date DATE,
  bill_due_date DATE,
  settlement_date TIMESTAMPTZ,
  
  -- Status
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'billed', 'partial', 'returned', 'cancelled')),
  billing_status TEXT DEFAULT 'pending',
  settlement_status TEXT DEFAULT 'pending' CHECK (settlement_status IN ('pending', 'partial_settled', 'fully_settled', 'closed')),
  
  -- Staff/Store info
  staff_id UUID REFERENCES public.staff(id) ON DELETE SET NULL,
  staff_name TEXT,
  store_name TEXT,
  supplier TEXT,
  
  -- Payment
  payment_mode TEXT CHECK (payment_mode IN ('cash', 'upi', 'card', 'cheque', 'bank_transfer', 'other', NULL)),
  billing_reference TEXT,
  
  -- Audit
  notes TEXT,
  settlement_notes TEXT,
  is_editable BOOLEAN DEFAULT true,
  audit_auto_included BOOLEAN DEFAULT true,
  
  -- Tracking
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  settled_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Unbilled Stock Products (Line Items)
CREATE TABLE IF NOT EXISTS public.unbilled_stock_products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  unbilled_stock_id UUID REFERENCES public.unbilled_stock(id) ON DELETE CASCADE,
  
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT,
  product_code TEXT,
  
  quantity_given DECIMAL(10, 2) DEFAULT 0,
  quantity_billed DECIMAL(10, 2) DEFAULT 0,
  quantity_remaining DECIMAL(10, 2) DEFAULT 0,
  quantity_sold DECIMAL(10, 2) DEFAULT 0,
  quantity_returned DECIMAL(10, 2) DEFAULT 0,
  
  unit_price DECIMAL(10, 2) DEFAULT 0,
  unit_mrp DECIMAL(10, 2) DEFAULT 0,
  total_value DECIMAL(10, 2) DEFAULT 0,
  potential_mrp_value DECIMAL(10, 2) DEFAULT 0,
  pv DECIMAL(10, 2) DEFAULT 0,
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Unbilled Stock Payments
CREATE TABLE IF NOT EXISTS public.unbilled_stock_payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  unbilled_stock_id UUID REFERENCES public.unbilled_stock(id) ON DELETE CASCADE,
  
  payment_mode TEXT CHECK (payment_mode IN ('cash', 'upi', 'card', 'cheque', 'bank_transfer', 'other')),
  amount DECIMAL(10, 2) NOT NULL,
  payment_date DATE,
  payment_reference TEXT,
  notes TEXT,
  
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- SECTION 3: STAFF USAGE
-- Formula: total_value = quantity_used * unit_price
-- ============================================================

CREATE TABLE IF NOT EXISTS public.staff_usage (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  -- Reference
  reference_code TEXT,
  
  -- Staff Info
  staff_id UUID REFERENCES public.staff(id) ON DELETE SET NULL,
  staff_name TEXT,
  employee_code TEXT,
  employee_id TEXT,
  phone_number TEXT,
  mobile TEXT,
  designation TEXT,
  
  -- Product Info
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT,
  
  -- Quantity & Value
  quantity DECIMAL(10, 2) DEFAULT 0,
  quantity_used DECIMAL(10, 2) DEFAULT 0,
  unit_price DECIMAL(10, 2) DEFAULT 0,
  total_value DECIMAL(10, 2) DEFAULT 0,  -- = quantity_used * unit_price
  pv_value DECIMAL(10, 2) DEFAULT 0,
  total_pv DECIMAL(10, 2) DEFAULT 0,
  
  -- Billing / Payment
  billing_status VARCHAR(20) DEFAULT 'PENDING' CHECK (billing_status IN ('BILLED', 'PENDING', 'PARTIAL_BILLED', 'RETURN')),
  total_bill_amount DECIMAL(10, 2) DEFAULT 0,
  total_billed_amount DECIMAL(10, 2) DEFAULT 0,
  advance_amount DECIMAL(10, 2) DEFAULT 0,
  total_advance_received DECIMAL(10, 2) DEFAULT 0,
  total_paid_amount DECIMAL(10, 2) DEFAULT 0,
  remaining_due DECIMAL(10, 2) DEFAULT 0,
  final_bill_amount DECIMAL(10, 2) DEFAULT 0,  -- = total_value - total_returned_value - advance_amount
  total_returned_value DECIMAL(10, 2) DEFAULT 0,
  total_return_value DECIMAL(10, 2) DEFAULT 0,
  
  -- Billing Details
  billed_date DATE,
  billed_at TIMESTAMPTZ,
  bill_due_date DATE,
  invoice_number TEXT,
  invoice_proof TEXT,
  money_proof TEXT,
  billing_notes TEXT,
  billing_method TEXT,
  product_billing_details JSONB,
  
  -- Return
  return_date DATE,
  return_status TEXT,
  return_notes TEXT,
  returned_items JSONB,
  
  -- Usage Details
  reason TEXT,
  recovery_method TEXT CHECK (recovery_method IN ('salary_deduction', 'billed', 'approved_consumption', NULL)),
  purpose TEXT,
  notes TEXT,
  
  -- Dates
  usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
  stock_taken_date DATE DEFAULT CURRENT_DATE,
  
  -- Category
  usage_category VARCHAR(20) DEFAULT 'employee' CHECK (usage_category IN ('employee', 'owner', 'store')),
  
  -- Status
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  salary_deduction_status TEXT,
  
  -- Tracking
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- SECTION 4: CUSTOMER DUE STOCK (Store Owes to Customer)
-- Formula: remaining_value = total_value - fulfilled_value
--          remaining_quantity = total_quantity - fulfilled_quantity
-- ============================================================

CREATE TABLE IF NOT EXISTS public.customer_due_stock (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  -- Auto-generated Reference
  record_number TEXT UNIQUE DEFAULT ('DS-' || to_char(NOW(), 'YYYYMMDD') || '-' || substr(md5(random()::text), 1, 6)),
  
  -- Customer Info
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_name TEXT,
  customer_mobile TEXT,
  
  -- Entry Mode
  entry_mode TEXT DEFAULT 'product_wise' CHECK (entry_mode IN ('product_wise', 'invoice_level')),
  
  -- Invoice Details
  invoice_number TEXT,
  invoice_date DATE,
  invoice_amount DECIMAL(10, 2) DEFAULT 0,
  
  -- Totals
  total_quantity DECIMAL(10, 2) DEFAULT 0,
  total_value DECIMAL(10, 2) DEFAULT 0,
  
  -- Fulfillment Tracking (KEY FORMULAS)
  fulfilled_quantity DECIMAL(10, 2) DEFAULT 0,
  fulfilled_value DECIMAL(10, 2) DEFAULT 0,
  remaining_quantity DECIMAL(10, 2) DEFAULT 0,  -- = total_quantity - fulfilled_quantity
  remaining_value DECIMAL(10, 2) DEFAULT 0,     -- = total_value - fulfilled_value
  
  -- Status
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'pending_allocation', 'partially_fulfilled', 'fully_fulfilled', 'cancelled')),
  
  -- Dispatch
  dispatch_status TEXT CHECK (dispatch_status IN ('pending', 'dispatched', 'in_transit', 'delivered', 'cancelled', NULL)),
  dispatch_date TIMESTAMPTZ,
  dispatched_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  
  -- Reason
  reason TEXT DEFAULT 'zero_stock' CHECK (reason IN ('zero_stock', 'dynamic_order', 'billing_adjustment')),
  
  -- Dates
  expected_delivery_date DATE,
  fulfilled_date DATE,
  
  -- Notes
  notes TEXT,
  locked_for_audit BOOLEAN DEFAULT false,
  
  -- Tracking
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Customer Due Products (Line Items)
CREATE TABLE IF NOT EXISTS public.customer_due_products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  due_stock_id UUID REFERENCES public.customer_due_stock(id) ON DELETE CASCADE,
  
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT,
  product_code TEXT,
  
  quantity_due DECIMAL(10, 2) DEFAULT 0,
  quantity_fulfilled DECIMAL(10, 2) DEFAULT 0,
  quantity_remaining DECIMAL(10, 2) GENERATED ALWAYS AS (quantity_due - quantity_fulfilled) STORED,
  
  unit_price DECIMAL(10, 2) DEFAULT 0,
  total_value DECIMAL(10, 2) GENERATED ALWAYS AS (quantity_due * unit_price) STORED,
  
  fulfillment_status TEXT DEFAULT 'pending' CHECK (fulfillment_status IN ('pending', 'partially_fulfilled', 'fully_fulfilled')),
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Customer Due Fulfillments (Delivery History)
CREATE TABLE IF NOT EXISTS public.customer_due_fulfillments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  due_stock_id UUID REFERENCES public.customer_due_stock(id) ON DELETE CASCADE,
  due_product_id UUID REFERENCES public.customer_due_products(id) ON DELETE CASCADE,
  
  quantity_delivered DECIMAL(10, 2) NOT NULL,
  value_delivered DECIMAL(10, 2) DEFAULT 0,
  
  fulfillment_date DATE,
  delivery_time TIME,
  
  delivery_person_name TEXT,
  delivery_person_relation TEXT,
  delivery_method TEXT DEFAULT 'manual' CHECK (delivery_method IN ('manual', 'otp')),
  
  otp_required BOOLEAN DEFAULT false,
  otp_verified BOOLEAN DEFAULT false,
  otp_value TEXT,
  
  delivery_note TEXT,
  received_by TEXT,
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- SECTION 5: WAREHOUSE DUE (Shortage/Damage from Warehouse)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.warehouse_due (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  reference_number TEXT UNIQUE,
  
  -- Single product (legacy)
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  quantity DECIMAL(10, 2) DEFAULT 0,
  
  -- Multi-product aggregate
  total_quantity DECIMAL(10, 2) DEFAULT 0,
  total_value DECIMAL(10, 2) DEFAULT 0,
  total_mrp_value DECIMAL(10, 2) DEFAULT 0,
  
  -- Warehouse/Supplier
  warehouse_name TEXT,
  supplier TEXT,
  courier_name TEXT,
  awb_number TEXT,
  
  -- Due Type
  due_type TEXT DEFAULT 'shortage' CHECK (due_type IN ('shortage', 'damage', 'missing', 'other')),
  
  -- Claim/Recovery
  claim_amount DECIMAL(10, 2) DEFAULT 0,
  recovered_amount DECIMAL(10, 2) DEFAULT 0,
  recovery_status TEXT DEFAULT 'pending' CHECK (recovery_status IN ('pending', 'partial', 'recovered', 'written_off')),
  recovery_date DATE,
  recovery_notes TEXT,
  
  -- Dates
  expected_date DATE,
  order_reference TEXT,
  order_date DATE,
  
  -- Status
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'received', 'claimed', 'resolved', 'cancelled')),
  
  notes TEXT,
  proof_images JSONB,
  
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Warehouse Due Products
CREATE TABLE IF NOT EXISTS public.warehouse_due_products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  warehouse_due_id UUID REFERENCES public.warehouse_due(id) ON DELETE CASCADE,
  
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT,
  product_code TEXT,
  
  expected_quantity DECIMAL(10, 2) DEFAULT 0,
  received_quantity DECIMAL(10, 2) DEFAULT 0,
  shortage_quantity DECIMAL(10, 2) DEFAULT 0,
  damaged_quantity DECIMAL(10, 2) DEFAULT 0,
  
  unit_price DECIMAL(10, 2) DEFAULT 0,
  mrp DECIMAL(10, 2) DEFAULT 0,
  shortage_value DECIMAL(10, 2) DEFAULT 0,
  damaged_value DECIMAL(10, 2) DEFAULT 0,
  
  issue_type TEXT CHECK (issue_type IN ('shortage', 'damage', 'both', NULL)),
  damage_description TEXT,
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- SECTION 6: EXPIRED / DAMAGED STOCK
-- ============================================================

CREATE TABLE IF NOT EXISTS public.expired_damaged_stock (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  
  reference_number TEXT UNIQUE,
  
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT,
  product_code TEXT,
  
  quantity DECIMAL(10, 2) NOT NULL,
  unit_price DECIMAL(10, 2) DEFAULT 0,
  total_value DECIMAL(10, 2) DEFAULT 0,
  
  stock_type TEXT NOT NULL CHECK (stock_type IN ('expired', 'damaged', 'near_expiry')),
  
  expiry_date DATE,
  batch_number TEXT,
  manufacture_date DATE,
  
  damage_reason TEXT,
  damage_description TEXT,
  
  action_taken TEXT CHECK (action_taken IN ('disposed', 'returned_supplier', 'sold_discount', 'pending', NULL)),
  action_date DATE,
  action_notes TEXT,
  
  recovery_amount DECIMAL(10, 2) DEFAULT 0,
  
  proof_images JSONB,
  notes TEXT,
  
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- SECTION 7: SUPPORTING TABLES
-- ============================================================

-- Bills
CREATE TABLE IF NOT EXISTS public.bills (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  bill_number TEXT UNIQUE NOT NULL,
  supplier TEXT,
  bill_date DATE NOT NULL,
  total_amount DECIMAL(10, 2) NOT NULL,
  paid_amount DECIMAL(10, 2) DEFAULT 0,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'partial', 'paid', 'cancelled')),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bill Items
CREATE TABLE IF NOT EXISTS public.bill_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  bill_id UUID REFERENCES public.bills(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  quantity DECIMAL(10, 2) NOT NULL,
  unit_price DECIMAL(10, 2) NOT NULL,
  total_price DECIMAL(10, 2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Closing Stock
CREATE TABLE IF NOT EXISTS public.closing_stock (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  quantity DECIMAL(10, 2) NOT NULL,
  closing_date DATE NOT NULL,
  verified_by UUID REFERENCES auth.users(id),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Transactions Log
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('purchase', 'sale', 'return', 'adjustment', 'staff_usage', 'due_stock', 'warehouse')),
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  quantity DECIMAL(10, 2) NOT NULL,
  amount DECIMAL(10, 2),
  reference_id UUID,
  reference_type TEXT,
  created_by UUID REFERENCES auth.users(id),
  transaction_date TIMESTAMPTZ DEFAULT NOW(),
  notes TEXT
);

-- Store Expenses
CREATE TABLE IF NOT EXISTS public.store_expenses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  expense_date DATE NOT NULL,
  category TEXT,
  description TEXT,
  amount DECIMAL(10, 2) NOT NULL,
  payment_mode TEXT,
  receipt_number TEXT,
  vendor_name TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- SECTION 8: DISABLE RLS (Open Access)
-- ============================================================

ALTER TABLE public.profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.products DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.unbilled_stock DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.unbilled_stock_products DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.unbilled_stock_payments DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_usage DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_due_stock DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_due_products DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_due_fulfillments DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouse_due DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouse_due_products DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.expired_damaged_stock DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.bills DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.bill_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.closing_stock DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_expenses DISABLE ROW LEVEL SECURITY;

-- ============================================================
-- SECTION 9: TRIGGERS FOR AUTO-CALCULATIONS
-- ============================================================

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to all tables with updated_at (exclude views)
DO $$
DECLARE
  t TEXT;
BEGIN
  FOR t IN SELECT c.table_name 
           FROM information_schema.columns c
           JOIN information_schema.tables tbl 
             ON c.table_name = tbl.table_name 
             AND c.table_schema = tbl.table_schema
           WHERE c.column_name = 'updated_at' 
             AND c.table_schema = 'public'
             AND tbl.table_type = 'BASE TABLE'
  LOOP
    EXECUTE format('
      DROP TRIGGER IF EXISTS update_%s_updated_at ON public.%s;
      CREATE TRIGGER update_%s_updated_at 
        BEFORE UPDATE ON public.%s
        FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
    ', t, t, t, t);
  END LOOP;
END $$;

-- Auto-calculate remaining_due for unbilled_stock
CREATE OR REPLACE FUNCTION public.calculate_unbilled_remaining()
RETURNS TRIGGER AS $$
BEGIN
  NEW.remaining_due = GREATEST(0, COALESCE(NEW.total_bill_value, 0) - COALESCE(NEW.advance_amount, 0) - COALESCE(NEW.amount_paid, 0));
  NEW.due_amount = NEW.remaining_due;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS calculate_unbilled_remaining_trigger ON public.unbilled_stock;
CREATE TRIGGER calculate_unbilled_remaining_trigger
  BEFORE INSERT OR UPDATE ON public.unbilled_stock
  FOR EACH ROW EXECUTE FUNCTION public.calculate_unbilled_remaining();

-- Auto-calculate remaining for customer_due_stock
CREATE OR REPLACE FUNCTION public.calculate_customer_due_remaining()
RETURNS TRIGGER AS $$
BEGIN
  NEW.remaining_quantity = GREATEST(0, COALESCE(NEW.total_quantity, 0) - COALESCE(NEW.fulfilled_quantity, 0));
  NEW.remaining_value = GREATEST(0, COALESCE(NEW.total_value, 0) - COALESCE(NEW.fulfilled_value, 0));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS calculate_customer_due_remaining_trigger ON public.customer_due_stock;
CREATE TRIGGER calculate_customer_due_remaining_trigger
  BEFORE INSERT OR UPDATE ON public.customer_due_stock
  FOR EACH ROW EXECUTE FUNCTION public.calculate_customer_due_remaining();

-- Auto-calculate total_value for staff_usage
CREATE OR REPLACE FUNCTION public.calculate_staff_usage_total()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.total_value IS NULL OR NEW.total_value = 0 THEN
    NEW.total_value = COALESCE(NEW.quantity_used, NEW.quantity, 0) * COALESCE(NEW.unit_price, 0);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS calculate_staff_usage_total_trigger ON public.staff_usage;
CREATE TRIGGER calculate_staff_usage_total_trigger
  BEFORE INSERT OR UPDATE ON public.staff_usage
  FOR EACH ROW EXECUTE FUNCTION public.calculate_staff_usage_total();

-- ============================================================
-- SECTION 10: INDEXES FOR PERFORMANCE
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_products_code ON public.products(product_code);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);
CREATE INDEX IF NOT EXISTS idx_products_barcode ON public.products(barcode);

CREATE INDEX IF NOT EXISTS idx_customers_mobile ON public.customers(mobile_number);
CREATE INDEX IF NOT EXISTS idx_customers_name ON public.customers(name);

CREATE INDEX IF NOT EXISTS idx_staff_code ON public.staff(employee_code);

CREATE INDEX IF NOT EXISTS idx_unbilled_customer ON public.unbilled_stock(customer_id);
CREATE INDEX IF NOT EXISTS idx_unbilled_status ON public.unbilled_stock(billing_status);
CREATE INDEX IF NOT EXISTS idx_unbilled_date ON public.unbilled_stock(given_date);
CREATE INDEX IF NOT EXISTS idx_unbilled_reference ON public.unbilled_stock(reference_number);

CREATE INDEX IF NOT EXISTS idx_staff_usage_staff ON public.staff_usage(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_usage_status ON public.staff_usage(billing_status);
CREATE INDEX IF NOT EXISTS idx_staff_usage_date ON public.staff_usage(usage_date);

CREATE INDEX IF NOT EXISTS idx_customer_due_customer ON public.customer_due_stock(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_due_status ON public.customer_due_stock(status);

CREATE INDEX IF NOT EXISTS idx_warehouse_due_status ON public.warehouse_due(status);

-- ============================================================
-- SECTION 11: USER PROFILE TRIGGER
-- ============================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'role', 'staff')
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- SECTION 12: VERIFICATION
-- ============================================================

-- Force schema cache refresh
NOTIFY pgrst, 'reload schema';

-- Final verification
SELECT 'Setup complete! Tables created:' as status;

SELECT table_name, 
       (SELECT COUNT(*) FROM information_schema.columns c2 
        WHERE c2.table_name = t.table_name AND c2.table_schema = 'public') as column_count
FROM information_schema.tables t
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
ORDER BY table_name;
