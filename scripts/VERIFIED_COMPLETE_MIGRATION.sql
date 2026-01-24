-- ============================================================
-- VERIFIED COMPLETE MIGRATION - All Missing Columns
-- Run this in Supabase SQL Editor
-- Date: January 24, 2026
-- ============================================================

-- ============================================================
-- SECTION 1: STAFF_USAGE TABLE COLUMNS
-- ============================================================

-- Basic columns
ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS staff_name TEXT;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS employee_code TEXT;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS phone_number TEXT;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS designation TEXT;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS quantity_used DECIMAL(10, 2);

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS unit_price DECIMAL(10, 2);

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS total_value DECIMAL(10, 2);

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS reason TEXT;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS notes TEXT;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS recovery_method TEXT;

-- Billing columns
ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS billing_status VARCHAR(20) DEFAULT 'PENDING';

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS stock_taken_date DATE DEFAULT CURRENT_DATE;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS usage_category VARCHAR(20) DEFAULT 'employee';

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS product_name TEXT;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS billed_date DATE;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS billed_at TIMESTAMPTZ;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS invoice_number TEXT;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS invoice_proof TEXT;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS money_proof TEXT;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS billing_notes TEXT;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS bill_due_date DATE;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS return_date DATE;

-- Financial columns
ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS total_bill_amount DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS total_billed_amount DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS total_pv DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS pv_value DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS advance_amount DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS total_advance_received DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS total_paid_amount DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS remaining_due DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS total_returned_value DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS total_return_value DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS return_status TEXT;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS salary_deduction_status TEXT;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS product_billing_details JSONB;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS reference_code TEXT;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS mobile TEXT;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS employee_id TEXT;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS billing_method TEXT;

ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS created_by UUID;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_staff_usage_billing_status ON public.staff_usage(billing_status);
CREATE INDEX IF NOT EXISTS idx_staff_usage_usage_category ON public.staff_usage(usage_category);
CREATE INDEX IF NOT EXISTS idx_staff_usage_stock_taken_date ON public.staff_usage(stock_taken_date);
CREATE INDEX IF NOT EXISTS idx_staff_usage_staff_name ON public.staff_usage(staff_name);

-- ============================================================
-- SECTION 2: UNBILLED_STOCK TABLE COLUMNS
-- ============================================================

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS reference_number TEXT;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS customer_id UUID;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS customer_name TEXT;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS customer_mobile TEXT;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS given_date DATE;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS bill_due_date DATE;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS total_quantity DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS total_bill_value DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS advance_amount DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS amount_paid DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS remaining_due DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS due_amount DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS billing_status TEXT DEFAULT 'pending';

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS potential_mrp_value DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS pv_value DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS payment_mode TEXT;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS settlement_status TEXT DEFAULT 'pending';

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS settlement_date TIMESTAMPTZ;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS settlement_notes TEXT;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS billing_reference TEXT;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS store_name TEXT;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS staff_id UUID;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS staff_name TEXT;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS is_editable BOOLEAN DEFAULT true;

ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS audit_auto_included BOOLEAN DEFAULT true;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_unbilled_stock_customer_id ON public.unbilled_stock(customer_id);
CREATE INDEX IF NOT EXISTS idx_unbilled_stock_billing_status ON public.unbilled_stock(billing_status);
CREATE INDEX IF NOT EXISTS idx_unbilled_stock_reference_number ON public.unbilled_stock(reference_number);

-- ============================================================
-- SECTION 3: UNBILLED_STOCK_PRODUCTS TABLE (if not exists)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.unbilled_stock_products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  unbilled_stock_id UUID REFERENCES public.unbilled_stock(id) ON DELETE CASCADE,
  product_id UUID,
  product_name TEXT,
  product_code TEXT,
  quantity_given DECIMAL(10,2) DEFAULT 0,
  quantity_sold DECIMAL(10,2) DEFAULT 0,
  quantity_returned DECIMAL(10,2) DEFAULT 0,
  unit_price DECIMAL(10,2) DEFAULT 0,
  unit_mrp DECIMAL(10,2) DEFAULT 0,
  total_value DECIMAL(10,2) DEFAULT 0,
  potential_mrp_value DECIMAL(10,2) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Disable RLS on unbilled_stock_products (open access)
ALTER TABLE public.unbilled_stock_products DISABLE ROW LEVEL SECURITY;

-- ============================================================
-- SECTION 4: CUSTOMER_DUE_STOCK TABLE COLUMNS
-- ============================================================

ALTER TABLE public.customer_due_stock 
ADD COLUMN IF NOT EXISTS remaining_quantity DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.customer_due_stock 
ADD COLUMN IF NOT EXISTS remaining_value DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.customer_due_stock 
ADD COLUMN IF NOT EXISTS fulfilled_quantity DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.customer_due_stock 
ADD COLUMN IF NOT EXISTS fulfilled_value DECIMAL(10,2) DEFAULT 0;

ALTER TABLE public.customer_due_stock 
ADD COLUMN IF NOT EXISTS fulfilled_date DATE;

-- ============================================================
-- SECTION 5: VERIFICATION
-- ============================================================

-- Verify staff_usage columns
SELECT 'staff_usage columns:' as info;
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'staff_usage' AND table_schema = 'public'
ORDER BY ordinal_position;

-- Verify unbilled_stock columns  
SELECT 'unbilled_stock columns:' as info;
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'unbilled_stock' AND table_schema = 'public'
ORDER BY ordinal_position;

-- Force schema cache refresh
NOTIFY pgrst, 'reload schema';

SELECT 'Migration completed successfully!' as status;
