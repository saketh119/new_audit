-- Migration: Customer Due Stock Enhancements
-- Date: 2026-01-22
-- Description: Add record numbers, delivery person details, OTP support, and enhanced tracking

-- ============================================
-- 1. ADD RECORD NUMBER TO CUSTOMER_DUE_STOCK
-- ============================================

-- Add record_number column
ALTER TABLE public.customer_due_stock 
  ADD COLUMN IF NOT EXISTS record_number TEXT UNIQUE;

-- Create sequence for record number generation
CREATE SEQUENCE IF NOT EXISTS customer_due_record_seq START WITH 1;

-- Create function to generate record number
CREATE OR REPLACE FUNCTION generate_customer_due_record_number()
RETURNS TEXT AS $$
DECLARE
  v_date TEXT;
  v_seq TEXT;
BEGIN
  v_date := TO_CHAR(CURRENT_DATE, 'YYYYMMDD');
  v_seq := LPAD(NEXTVAL('customer_due_record_seq')::TEXT, 4, '0');
  RETURN 'DUE-' || v_date || '-' || v_seq;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-generate record number on insert
CREATE OR REPLACE FUNCTION set_customer_due_record_number()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.record_number IS NULL THEN
    NEW.record_number := generate_customer_due_record_number();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_set_customer_due_record_number ON public.customer_due_stock;
CREATE TRIGGER trigger_set_customer_due_record_number
  BEFORE INSERT ON public.customer_due_stock
  FOR EACH ROW
  EXECUTE FUNCTION set_customer_due_record_number();

-- Create index for record number searches
CREATE INDEX IF NOT EXISTS idx_customer_due_stock_record_number 
  ON public.customer_due_stock(record_number);

-- ============================================
-- 2. ENHANCE FULFILLMENTS TABLE
-- ============================================

-- Add delivery person and OTP tracking
ALTER TABLE public.customer_due_fulfillments
  ADD COLUMN IF NOT EXISTS delivery_person_name TEXT,
  ADD COLUMN IF NOT EXISTS delivery_person_relation TEXT,
  ADD COLUMN IF NOT EXISTS delivery_time TIME,
  ADD COLUMN IF NOT EXISTS otp_required BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS otp_verified BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS otp_value TEXT,
  ADD COLUMN IF NOT EXISTS delivery_method TEXT CHECK (delivery_method IN ('manual', 'otp')) DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

-- Create index for OTP verification tracking
CREATE INDEX IF NOT EXISTS idx_customer_due_fulfillments_otp 
  ON public.customer_due_fulfillments(otp_verified, otp_required);

-- ============================================
-- 3. ADD STORE CONFIGURATION FOR OTP
-- ============================================

-- Create store_settings table if not exists
CREATE TABLE IF NOT EXISTS public.store_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  setting_key TEXT UNIQUE NOT NULL,
  setting_value JSONB NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default OTP setting
INSERT INTO public.store_settings (setting_key, setting_value, description)
VALUES (
  'customer_due_delivery_otp',
  '{"enabled": false, "mandatory": false, "otp_length": 6, "expiry_minutes": 15}'::JSONB,
  'OTP configuration for customer due stock delivery confirmation'
)
ON CONFLICT (setting_key) DO NOTHING;

-- ============================================
-- 4. CREATE CUSTOMER HISTORY VIEW
-- ============================================

CREATE OR REPLACE VIEW customer_due_history AS
SELECT 
  cds.customer_id,
  cds.customer_name,
  cds.customer_mobile,
  
  -- Pending Stock
  COUNT(DISTINCT CASE WHEN cds.status IN ('pending', 'pending_allocation', 'partially_fulfilled') THEN cds.id END) as pending_records,
  SUM(CASE WHEN cds.status IN ('pending', 'pending_allocation', 'partially_fulfilled') THEN cds.remaining_quantity ELSE 0 END) as pending_quantity,
  SUM(CASE WHEN cds.status IN ('pending', 'pending_allocation', 'partially_fulfilled') THEN cds.remaining_value ELSE 0 END) as pending_value,
  
  -- Delivered Stock
  COUNT(DISTINCT CASE WHEN cds.status = 'fully_fulfilled' THEN cds.id END) as delivered_records,
  SUM(cds.fulfilled_quantity) as total_delivered_quantity,
  SUM(cds.fulfilled_value) as total_delivered_value,
  
  -- Overall Stats
  COUNT(DISTINCT cds.id) as total_records,
  SUM(cds.total_quantity) as total_quantity,
  SUM(cds.total_value) as total_value,
  
  -- Latest Activity
  MAX(cds.created_at) as last_due_created,
  MAX(cds.fulfilled_date) as last_fulfilled_date
  
FROM public.customer_due_stock cds
WHERE cds.customer_id IS NOT NULL
GROUP BY cds.customer_id, cds.customer_name, cds.customer_mobile;

-- ============================================
-- 5. CREATE DELIVERY HISTORY VIEW
-- ============================================

CREATE OR REPLACE VIEW customer_due_delivery_history AS
SELECT 
  cdf.id as fulfillment_id,
  cds.record_number,
  cds.customer_name,
  cds.customer_mobile,
  cdp.product_name,
  cdf.quantity_delivered,
  cdf.value_delivered,
  cdf.fulfillment_date,
  cdf.delivery_time,
  cdf.delivery_person_name,
  cdf.delivery_person_relation,
  cdf.delivery_method,
  cdf.otp_verified,
  cdf.delivery_note,
  cdf.received_by,
  cdf.created_at as delivery_recorded_at
FROM public.customer_due_fulfillments cdf
JOIN public.customer_due_stock cds ON cdf.due_stock_id = cds.id
LEFT JOIN public.customer_due_products cdp ON cdf.due_product_id = cdp.id
ORDER BY cdf.fulfillment_date DESC, cdf.created_at DESC;

-- ============================================
-- 6. UPDATE VALIDATION FUNCTION
-- ============================================

CREATE OR REPLACE FUNCTION validate_customer_due_fulfillment()
RETURNS TRIGGER AS $$
DECLARE
  v_otp_setting JSONB;
  v_otp_enabled BOOLEAN;
  v_otp_mandatory BOOLEAN;
BEGIN
  -- Get OTP settings
  SELECT setting_value INTO v_otp_setting
  FROM public.store_settings
  WHERE setting_key = 'customer_due_delivery_otp';
  
  v_otp_enabled := COALESCE((v_otp_setting->>'enabled')::BOOLEAN, FALSE);
  v_otp_mandatory := COALESCE((v_otp_setting->>'mandatory')::BOOLEAN, FALSE);
  
  -- Validate OTP if required
  IF v_otp_enabled AND v_otp_mandatory AND NEW.otp_required THEN
    IF NOT NEW.otp_verified THEN
      RAISE EXCEPTION 'OTP verification is required for delivery confirmation';
    END IF;
  END IF;
  
  -- Set delivery time to current time if not provided
  IF NEW.delivery_time IS NULL THEN
    NEW.delivery_time := CURRENT_TIME;
  END IF;
  
  -- Set verified_at timestamp if OTP is verified
  IF NEW.otp_verified AND NEW.verified_at IS NULL THEN
    NEW.verified_at := NOW();
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_validate_customer_due_fulfillment ON public.customer_due_fulfillments;
CREATE TRIGGER trigger_validate_customer_due_fulfillment
  BEFORE INSERT OR UPDATE ON public.customer_due_fulfillments
  FOR EACH ROW
  EXECUTE FUNCTION validate_customer_due_fulfillment();

-- ============================================
-- 7. UPDATE RLS POLICIES
-- ============================================

-- Store settings policies
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view store settings" ON public.store_settings;
CREATE POLICY "Users can view store settings"
  ON public.store_settings FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Only admins can update store settings" ON public.store_settings;
CREATE POLICY "Only admins can update store settings"
  ON public.store_settings FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );

-- ============================================
-- 8. ADD COMMENTS
-- ============================================

COMMENT ON COLUMN public.customer_due_stock.record_number IS 
  'Unique record number for manual tracking on customer invoice (format: DUE-YYYYMMDD-XXXX)';

COMMENT ON COLUMN public.customer_due_fulfillments.delivery_person_name IS 
  'Name of person who collected the products (may be spouse, relative, or authorized person)';

COMMENT ON COLUMN public.customer_due_fulfillments.delivery_person_relation IS 
  'Relation to customer (e.g., spouse, son, daughter, authorized representative)';

COMMENT ON COLUMN public.customer_due_fulfillments.otp_required IS 
  'Whether OTP verification was required for this delivery';

COMMENT ON COLUMN public.customer_due_fulfillments.otp_verified IS 
  'Whether OTP was successfully verified';

COMMENT ON COLUMN public.customer_due_fulfillments.delivery_method IS 
  'How delivery was confirmed: manual (store staff confirmation) or otp (OTP verification)';

COMMENT ON VIEW customer_due_history IS 
  'Aggregated view of customer due stock history showing pending and delivered totals per customer';

COMMENT ON VIEW customer_due_delivery_history IS 
  'Complete delivery history with all fulfillment details';

-- ============================================
-- 9. BACKFILL EXISTING RECORDS
-- ============================================

-- Generate record numbers for existing entries
DO $$
DECLARE
  v_record RECORD;
BEGIN
  FOR v_record IN 
    SELECT id FROM public.customer_due_stock 
    WHERE record_number IS NULL
    ORDER BY created_at
  LOOP
    UPDATE public.customer_due_stock
    SET record_number = generate_customer_due_record_number()
    WHERE id = v_record.id;
  END LOOP;
END $$;

-- ============================================
-- 10. CREATE RPC FUNCTION FOR DELIVERY HISTORY
-- ============================================

CREATE OR REPLACE FUNCTION get_customer_delivery_history(p_customer_id UUID)
RETURNS TABLE (
  fulfillment_id UUID,
  record_number TEXT,
  customer_name TEXT,
  customer_mobile TEXT,
  product_name TEXT,
  quantity_delivered DECIMAL(10, 2),
  value_delivered DECIMAL(10, 2),
  fulfillment_date DATE,
  delivery_time TIME,
  delivery_person_name TEXT,
  delivery_person_relation TEXT,
  delivery_method TEXT,
  otp_verified BOOLEAN,
  delivery_note TEXT,
  received_by TEXT,
  delivery_recorded_at TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    cdf.id as fulfillment_id,
    cds.record_number,
    cds.customer_name,
    cds.customer_mobile,
    cdp.product_name,
    cdf.quantity_delivered,
    cdf.value_delivered,
    cdf.fulfillment_date,
    cdf.delivery_time,
    cdf.delivery_person_name,
    cdf.delivery_person_relation,
    cdf.delivery_method,
    cdf.otp_verified,
    cdf.delivery_note,
    cdf.received_by,
    cdf.created_at as delivery_recorded_at
  FROM public.customer_due_fulfillments cdf
  JOIN public.customer_due_stock cds ON cdf.due_stock_id = cds.id
  LEFT JOIN public.customer_due_products cdp ON cdf.due_product_id = cdp.id
  WHERE cds.customer_id = p_customer_id
  ORDER BY cdf.fulfillment_date DESC, cdf.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION get_customer_delivery_history(UUID) TO authenticated;

-- ============================================
-- MIGRATION COMPLETE
-- ============================================

COMMENT ON SCHEMA public IS 
  'Customer Due Stock Enhancements: Record numbers, delivery person tracking, OTP support. Migration 029 completed on 2026-01-22';
