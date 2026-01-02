-- Clear Audit Pro - Complete Database Schema
-- Version: 2.0 - Full Feature Implementation
-- Date: January 2, 2026

-- ============================================
-- MISSING TABLES FOR CLEAR AUDIT PRO
-- ============================================

-- 1. Add PV (Point Value) to products table
ALTER TABLE public.products 
ADD COLUMN IF NOT EXISTS pv DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS distributor_price DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS product_code TEXT UNIQUE,
ADD COLUMN IF NOT EXISTS expiry_date DATE,
ADD COLUMN IF NOT EXISTS expiry_alert_days INTEGER DEFAULT 30;

-- 2. Expired/Damaged Stock Table
CREATE TABLE IF NOT EXISTS public.expired_damaged_stock (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  quantity DECIMAL(10, 2) NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('expired', 'damaged', 'theft', 'missing')),
  loss_value DECIMAL(10, 2) NOT NULL,
  evidence_url TEXT, -- CCTV/photo proof
  reported_date DATE NOT NULL,
  approved_by UUID REFERENCES auth.users(id), -- Only Manager/Owner can approve
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Courier/In-Transit Stock Table
CREATE TABLE IF NOT EXISTS public.courier_stock (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  quantity DECIMAL(10, 2) NOT NULL,
  tracking_number TEXT,
  courier_service TEXT,
  sent_to TEXT NOT NULL, -- Destination
  sent_date DATE NOT NULL,
  expected_delivery DATE,
  status TEXT DEFAULT 'in_transit' CHECK (status IN ('in_transit', 'delivered', 'returned', 'lost')),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Dynamic/Billing Adjustment Stock Table
CREATE TABLE IF NOT EXISTS public.dynamic_adjustment_stock (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  quantity DECIMAL(10, 2) NOT NULL,
  adjustment_type TEXT NOT NULL CHECK (adjustment_type IN ('billing_adjustment', 'dynamic_stock', 'system_correction')),
  invoice_number TEXT,
  adjustment_date DATE NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'resolved', 'cancelled')),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Customer/Person Management (for unbilled stock tracking)
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  mobile_number TEXT UNIQUE NOT NULL,
  credit_limit DECIMAL(10, 2) DEFAULT 0,
  current_outstanding DECIMAL(10, 2) DEFAULT 0,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'blocked', 'inactive')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add customer reference to unbilled_stock
ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS customer_id UUID REFERENCES public.customers(id),
ADD COLUMN IF NOT EXISTS customer_name TEXT,
ADD COLUMN IF NOT EXISTS customer_mobile TEXT,
ADD COLUMN IF NOT EXISTS pv_total DECIMAL(10, 2) DEFAULT 0;

-- Add customer reference to staff_usage
ALTER TABLE public.staff_usage 
ADD COLUMN IF NOT EXISTS staff_name TEXT,
ADD COLUMN IF NOT EXISTS staff_mobile TEXT,
ADD COLUMN IF NOT EXISTS salary_deduction_status TEXT DEFAULT 'pending' CHECK (salary_deduction_status IN ('pending', 'deducted', 'billed'));

-- 6. Audit History Table (for comparison)
CREATE TABLE IF NOT EXISTS public.audit_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  audit_date DATE NOT NULL,
  financial_year TEXT NOT NULL, -- e.g., "2025-2026"
  audit_period TEXT NOT NULL, -- e.g., "January 2026", "Q1 2026"
  total_system_stock_qty DECIMAL(10, 2) NOT NULL,
  total_physical_stock_qty DECIMAL(10, 2) NOT NULL,
  total_system_value DECIMAL(10, 2) NOT NULL,
  total_physical_value DECIMAL(10, 2) NOT NULL,
  shortage_qty DECIMAL(10, 2) DEFAULT 0,
  shortage_value DECIMAL(10, 2) DEFAULT 0,
  excess_qty DECIMAL(10, 2) DEFAULT 0,
  excess_value DECIMAL(10, 2) DEFAULT 0,
  net_loss DECIMAL(10, 2) DEFAULT 0,
  audit_status TEXT DEFAULT 'in_progress' CHECK (audit_status IN ('in_progress', 'completed', 'locked')),
  approved_by UUID REFERENCES auth.users(id),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Audit Details Table (product-wise audit records)
CREATE TABLE IF NOT EXISTS public.audit_details (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  audit_id UUID REFERENCES public.audit_history(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  system_qty DECIMAL(10, 2) NOT NULL,
  physical_qty DECIMAL(10, 2) NOT NULL,
  unbilled_qty DECIMAL(10, 2) DEFAULT 0,
  staff_usage_qty DECIMAL(10, 2) DEFAULT 0,
  warehouse_due_qty DECIMAL(10, 2) DEFAULT 0,
  dynamic_qty DECIMAL(10, 2) DEFAULT 0,
  courier_qty DECIMAL(10, 2) DEFAULT 0,
  expired_damaged_qty DECIMAL(10, 2) DEFAULT 0,
  variance_qty DECIMAL(10, 2) NOT NULL, -- system - physical
  variance_value DECIMAL(10, 2) NOT NULL,
  distributor_price DECIMAL(10, 2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Subscriptions Table
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID REFERENCES auth.users(id), -- Owner's user ID
  plan_type TEXT NOT NULL CHECK (plan_type IN ('basic', 'standard', 'pro')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'expired', 'suspended', 'cancelled')),
  payment_amount DECIMAL(10, 2) NOT NULL,
  payment_status TEXT DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed')),
  grace_period_end DATE,
  auto_renew BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Subscription Features Table
CREATE TABLE IF NOT EXISTS public.subscription_features (
  plan_type TEXT PRIMARY KEY CHECK (plan_type IN ('basic', 'standard', 'pro')),
  stock_audit BOOLEAN DEFAULT TRUE,
  finance_value BOOLEAN DEFAULT FALSE,
  due_staff_tracking BOOLEAN DEFAULT FALSE,
  audit_comparison BOOLEAN DEFAULT FALSE,
  expiry_alerts BOOLEAN DEFAULT FALSE,
  barcode_scan BOOLEAN DEFAULT FALSE,
  pdf_export BOOLEAN DEFAULT FALSE,
  pv_arrestment BOOLEAN DEFAULT FALSE,
  extra_product_exchange BOOLEAN DEFAULT FALSE,
  monthly_price DECIMAL(10, 2) NOT NULL,
  quarterly_price DECIMAL(10, 2),
  yearly_price DECIMAL(10, 2)
);

-- 10. PV Arrestment Combinations Table
CREATE TABLE IF NOT EXISTS public.pv_combinations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  target_pv DECIMAL(10, 2) NOT NULL,
  combination_json JSONB NOT NULL, -- Array of {product_id, product_name, pv, quantity}
  total_pv DECIMAL(10, 2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. Extra Product Exchange Table
CREATE TABLE IF NOT EXISTS public.extra_product_exchange (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  excess_product_id UUID REFERENCES public.products(id),
  shortage_product_id UUID REFERENCES public.products(id),
  quantity DECIMAL(10, 2) NOT NULL,
  pv_match DECIMAL(10, 2) NOT NULL, -- Must match PV
  exchange_date DATE NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled')),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. Audit Reminders Table
CREATE TABLE IF NOT EXISTS public.audit_reminders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reminder_type TEXT NOT NULL CHECK (reminder_type IN ('daily', 'weekly', 'monthly', 'custom')),
  reminder_time TIME NOT NULL,
  reminder_days INTEGER[], -- For custom reminders: [1,15,30]
  is_active BOOLEAN DEFAULT TRUE,
  last_sent TIMESTAMPTZ,
  notify_users UUID[], -- Array of user IDs to notify
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- INDEXES FOR PERFORMANCE
-- ============================================

CREATE INDEX IF NOT EXISTS idx_products_code ON products(product_code);
CREATE INDEX IF NOT EXISTS idx_products_expiry ON products(expiry_date) WHERE expiry_date IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_products_pv ON products(pv);
CREATE INDEX IF NOT EXISTS idx_audit_history_date ON audit_history(audit_date DESC);
CREATE INDEX IF NOT EXISTS idx_audit_history_year ON audit_history(financial_year);
CREATE INDEX IF NOT EXISTS idx_audit_details_audit ON audit_details(audit_id);
CREATE INDEX IF NOT EXISTS idx_customers_mobile ON customers(mobile_number);
CREATE INDEX IF NOT EXISTS idx_subscriptions_store ON subscriptions(store_id, status);
CREATE INDEX IF NOT EXISTS idx_expired_damaged_status ON expired_damaged_stock(status, approved_by);

-- ============================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================

ALTER TABLE public.expired_damaged_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courier_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dynamic_adjustment_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.extra_product_exchange ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_reminders ENABLE ROW LEVEL SECURITY;

-- Expired/Damaged Stock Policies (Manager/Owner only for approval)
CREATE POLICY "Users can view expired/damaged stock" ON public.expired_damaged_stock FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Users can insert expired/damaged stock" ON public.expired_damaged_stock FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Only managers can approve expired/damaged" ON public.expired_damaged_stock FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'manager'))
);

-- Courier Stock Policies
CREATE POLICY "Users can view courier stock" ON public.courier_stock FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Users can manage courier stock" ON public.courier_stock FOR ALL USING (auth.uid() IS NOT NULL);

-- Dynamic Adjustment Policies
CREATE POLICY "Users can view dynamic adjustments" ON public.dynamic_adjustment_stock FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Managers can manage adjustments" ON public.dynamic_adjustment_stock FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'manager'))
);

-- Customer Policies
CREATE POLICY "Users can view customers" ON public.customers FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Users can manage customers" ON public.customers FOR ALL USING (auth.uid() IS NOT NULL);

-- Audit Policies
CREATE POLICY "Users can view audits" ON public.audit_history FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Users can insert audits" ON public.audit_history FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Only managers can update audits" ON public.audit_history FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'manager'))
);

CREATE POLICY "Users can view audit details" ON public.audit_details FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Users can insert audit details" ON public.audit_details FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Subscription Policies (Owner only)
CREATE POLICY "Users can view their subscription" ON public.subscriptions FOR SELECT USING (store_id = auth.uid());
CREATE POLICY "Admins can manage all subscriptions" ON public.subscriptions FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Exchange Policies
CREATE POLICY "Users can view exchanges" ON public.extra_product_exchange FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Users can manage exchanges" ON public.extra_product_exchange FOR ALL USING (auth.uid() IS NOT NULL);

-- Reminders Policies
CREATE POLICY "Users can view reminders" ON public.audit_reminders FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Managers can manage reminders" ON public.audit_reminders FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'manager'))
);

-- ============================================
-- TRIGGERS
-- ============================================

-- Add updated_at triggers for new tables
CREATE TRIGGER update_expired_damaged_updated_at BEFORE UPDATE ON public.expired_damaged_stock
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_courier_stock_updated_at BEFORE UPDATE ON public.courier_stock
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_dynamic_adjustment_updated_at BEFORE UPDATE ON public.dynamic_adjustment_stock
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- INSERT DEFAULT SUBSCRIPTION PLANS
-- ============================================

INSERT INTO public.subscription_features (
  plan_type, stock_audit, finance_value, due_staff_tracking, audit_comparison, 
  expiry_alerts, barcode_scan, pdf_export, pv_arrestment, extra_product_exchange,
  monthly_price, quarterly_price, yearly_price
) VALUES 
('basic', TRUE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 999, 2700, 9999),
('standard', TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, FALSE, FALSE, FALSE, 1999, 5400, 19999),
('pro', TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, 2999, 8100, 29999)
ON CONFLICT (plan_type) DO NOTHING;

-- ============================================
-- HELPER FUNCTIONS
-- ============================================

-- Function to check subscription status
CREATE OR REPLACE FUNCTION check_subscription_active(user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  is_active BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.subscriptions 
    WHERE store_id = user_id 
    AND status = 'active' 
    AND end_date >= CURRENT_DATE
  ) INTO is_active;
  
  RETURN COALESCE(is_active, FALSE);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to update customer outstanding
CREATE OR REPLACE FUNCTION update_customer_outstanding()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.customers
    SET current_outstanding = current_outstanding + NEW.total_value
    WHERE id = NEW.customer_id;
  ELSIF TG_OP = 'UPDATE' AND NEW.status = 'billed' AND OLD.status != 'billed' THEN
    UPDATE public.customers
    SET current_outstanding = current_outstanding - NEW.total_value
    WHERE id = NEW.customer_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.customers
    SET current_outstanding = current_outstanding - OLD.total_value
    WHERE id = OLD.customer_id;
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Separate triggers for INSERT/UPDATE and DELETE due to NEW/OLD reference constraints
CREATE TRIGGER unbilled_stock_customer_outstanding_ins_upd
  AFTER INSERT OR UPDATE ON public.unbilled_stock
  FOR EACH ROW
  WHEN (NEW.customer_id IS NOT NULL)
  EXECUTE FUNCTION update_customer_outstanding();

CREATE TRIGGER unbilled_stock_customer_outstanding_del
  AFTER DELETE ON public.unbilled_stock
  FOR EACH ROW
  WHEN (OLD.customer_id IS NOT NULL)
  EXECUTE FUNCTION update_customer_outstanding();

-- Function to check expiry alerts
CREATE OR REPLACE FUNCTION get_expiry_alerts(days INTEGER DEFAULT 30)
RETURNS TABLE (
  id UUID,
  product_name TEXT,
  expiry_date DATE,
  days_remaining INTEGER,
  current_stock DECIMAL,
  alert_type TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id,
    p.name,
    p.expiry_date,
    (p.expiry_date - CURRENT_DATE)::INTEGER as days_remaining,
    p.current_stock,
    CASE 
      WHEN p.expiry_date <= CURRENT_DATE THEN 'EXPIRED'
      WHEN p.expiry_date <= CURRENT_DATE + INTERVAL '30 days' THEN 'CRITICAL'
      WHEN p.expiry_date <= CURRENT_DATE + INTERVAL '60 days' THEN 'WARNING'
      WHEN p.expiry_date <= CURRENT_DATE + INTERVAL '90 days' THEN 'NOTICE'
      ELSE 'OK'
    END as alert_type
  FROM products p
  WHERE p.expiry_date IS NOT NULL
    AND p.expiry_date <= CURRENT_DATE + (days || ' days')::INTERVAL
  ORDER BY p.expiry_date ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION get_expiry_alerts TO authenticated;
GRANT EXECUTE ON FUNCTION check_subscription_active TO authenticated;
