-- Migration: Enhanced Near-Expiry / Expired / Damaged Products Module
-- Date: 2026-01-13
-- Description: Upgrade expired_damaged_stock table to support multi-product entries,
--              damage type classification, and enhanced tracking

-- ============================================
-- 1. ADD NEW COLUMNS TO EXISTING TABLE
-- ============================================

-- Add damage/expiry type classification
ALTER TABLE public.expired_damaged_stock
ADD COLUMN IF NOT EXISTS damage_type TEXT CHECK (damage_type IN (
  'physical_damage_courier',
  'near_expiry',
  'expired',
  'physical_damage_store'
));

-- Add identified date (when issue was discovered)
ALTER TABLE public.expired_damaged_stock
ADD COLUMN IF NOT EXISTS identified_date DATE;

-- Add proof upload URL (for photos/documents)
ALTER TABLE public.expired_damaged_stock
ADD COLUMN IF NOT EXISTS proof_upload_url TEXT;

-- Add batch number for tracking
ALTER TABLE public.expired_damaged_stock
ADD COLUMN IF NOT EXISTS batch_number TEXT;

-- Add expiry date for near-expiry tracking
ALTER TABLE public.expired_damaged_stock
ADD COLUMN IF NOT EXISTS expiry_date DATE;

-- Add entered by user details
ALTER TABLE public.expired_damaged_stock
ADD COLUMN IF NOT EXISTS entered_by_name TEXT;

-- Add entered by role
ALTER TABLE public.expired_damaged_stock
ADD COLUMN IF NOT EXISTS entered_by_role TEXT;

-- Add confirmation status (for manager/owner approval)
ALTER TABLE public.expired_damaged_stock
ADD COLUMN IF NOT EXISTS confirmed BOOLEAN DEFAULT FALSE;

-- Add confirmed date
ALTER TABLE public.expired_damaged_stock
ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMPTZ;

-- ============================================
-- 2. UPDATE EXISTING REASON CHECK CONSTRAINT
-- ============================================

-- Drop old constraint if exists
ALTER TABLE public.expired_damaged_stock
DROP CONSTRAINT IF EXISTS expired_damaged_stock_reason_check;

-- Add new comprehensive reason constraint
ALTER TABLE public.expired_damaged_stock
ADD CONSTRAINT expired_damaged_stock_reason_check 
CHECK (reason IN ('expired', 'damaged', 'theft', 'missing', 'near_expiry', 'physical_damage'));

-- ============================================
-- 3. CREATE INDEXES FOR BETTER PERFORMANCE
-- ============================================

CREATE INDEX IF NOT EXISTS idx_expired_damaged_damage_type 
  ON public.expired_damaged_stock(damage_type);

CREATE INDEX IF NOT EXISTS idx_expired_damaged_identified_date 
  ON public.expired_damaged_stock(identified_date);

CREATE INDEX IF NOT EXISTS idx_expired_damaged_confirmed 
  ON public.expired_damaged_stock(confirmed);

CREATE INDEX IF NOT EXISTS idx_expired_damaged_batch_number 
  ON public.expired_damaged_stock(batch_number);

CREATE INDEX IF NOT EXISTS idx_expired_damaged_expiry_date 
  ON public.expired_damaged_stock(expiry_date);

-- ============================================
-- 4. MIGRATE EXISTING DATA
-- ============================================

-- Map existing 'reason' to new 'damage_type' for existing records
UPDATE public.expired_damaged_stock
SET damage_type = CASE 
  WHEN reason = 'expired' THEN 'expired'
  WHEN reason = 'damaged' THEN 'physical_damage_store'
  ELSE 'physical_damage_store'
END
WHERE damage_type IS NULL;

-- Set identified_date to reported_date for existing records
UPDATE public.expired_damaged_stock
SET identified_date = reported_date
WHERE identified_date IS NULL;

-- ============================================
-- 5. CREATE VIEW FOR LOSS SUMMARY BY TYPE
-- ============================================

CREATE OR REPLACE VIEW near_expiry_expired_damaged_summary AS
SELECT 
  damage_type,
  COUNT(*) as total_entries,
  SUM(quantity) as total_quantity,
  SUM(loss_value) as total_loss_value,
  status
FROM expired_damaged_stock
WHERE damage_type IS NOT NULL
GROUP BY damage_type, status
ORDER BY total_loss_value DESC;

-- ============================================
-- 6. CREATE FUNCTION TO VALIDATE DAMAGE ENTRY
-- ============================================

CREATE OR REPLACE FUNCTION validate_damage_entry()
RETURNS TRIGGER AS $$
BEGIN
  -- Ensure quantity is positive
  IF NEW.quantity <= 0 THEN
    RAISE EXCEPTION 'Quantity must be greater than zero';
  END IF;

  -- Ensure damage_type is provided
  IF NEW.damage_type IS NULL THEN
    RAISE EXCEPTION 'Damage type must be specified';
  END IF;

  -- Ensure identified_date is not in future
  IF NEW.identified_date > CURRENT_DATE THEN
    RAISE EXCEPTION 'Identified date cannot be in the future';
  END IF;

  -- Auto-set identified_date if not provided
  IF NEW.identified_date IS NULL THEN
    NEW.identified_date := CURRENT_DATE;
  END IF;

  -- Auto-calculate loss_value if not provided
  IF NEW.loss_value IS NULL OR NEW.loss_value = 0 THEN
    -- Fetch distributor_price from products table
    SELECT (p.distributor_price * NEW.quantity) INTO NEW.loss_value
    FROM products p
    WHERE p.id = NEW.product_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 7. CREATE TRIGGER FOR VALIDATION
-- ============================================

DROP TRIGGER IF EXISTS validate_damage_entry_trigger ON public.expired_damaged_stock;

CREATE TRIGGER validate_damage_entry_trigger
  BEFORE INSERT OR UPDATE ON public.expired_damaged_stock
  FOR EACH ROW
  EXECUTE FUNCTION validate_damage_entry();

-- ============================================
-- 8. UPDATE RLS POLICIES
-- ============================================

-- Drop existing policies (including new policy names)
DROP POLICY IF EXISTS "Users can view expired/damaged stock" ON public.expired_damaged_stock;
DROP POLICY IF EXISTS "Users can insert expired/damaged stock" ON public.expired_damaged_stock;
DROP POLICY IF EXISTS "Only managers can update expired/damaged stock" ON public.expired_damaged_stock;
DROP POLICY IF EXISTS "Only managers can delete expired/damaged stock" ON public.expired_damaged_stock;
DROP POLICY IF EXISTS "Users can view all near-expiry/expired/damaged entries" ON public.expired_damaged_stock;
DROP POLICY IF EXISTS "Managers and owners can insert entries" ON public.expired_damaged_stock;
DROP POLICY IF EXISTS "Only managers can update entries" ON public.expired_damaged_stock;
DROP POLICY IF EXISTS "Only admins can delete entries" ON public.expired_damaged_stock;

-- Recreate policies with enhanced security
CREATE POLICY "Users can view all near-expiry/expired/damaged entries"
  ON public.expired_damaged_stock FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Managers and owners can insert entries"
  ON public.expired_damaged_stock FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'manager')
    )
  );

CREATE POLICY "Only managers can update entries"
  ON public.expired_damaged_stock FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND role IN ('admin', 'manager')
    )
  );

CREATE POLICY "Only admins can delete entries"
  ON public.expired_damaged_stock FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND role = 'admin'
    )
  );

-- ============================================
-- 9. ADD COMMENTS FOR DOCUMENTATION
-- ============================================

COMMENT ON COLUMN expired_damaged_stock.damage_type IS 
  'Type of damage/expiry: physical_damage_courier, near_expiry, expired, physical_damage_store';

COMMENT ON COLUMN expired_damaged_stock.identified_date IS 
  'Date when the damage or expiry was identified/discovered';

COMMENT ON COLUMN expired_damaged_stock.proof_upload_url IS 
  'URL to uploaded photo or document proof of damage/expiry';

COMMENT ON COLUMN expired_damaged_stock.confirmed IS 
  'Whether the entry has been confirmed by manager/owner';

COMMENT ON COLUMN expired_damaged_stock.expiry_date IS 
  'Product expiry date for near-expiry tracking and stats';

COMMENT ON TABLE expired_damaged_stock IS 
  'Tracks near-expiry, expired, and physically damaged products with automatic audit integration';

-- ============================================
-- 10. CREATE FUNCTION FOR NEAR-EXPIRY DETECTION
-- ============================================

CREATE OR REPLACE FUNCTION detect_near_expiry_products(days_threshold INTEGER DEFAULT 30)
RETURNS TABLE (
  product_id UUID,
  product_name TEXT,
  product_code TEXT,
  expiry_date DATE,
  days_remaining INTEGER,
  current_stock DECIMAL,
  severity TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id,
    p.name,
    p.product_code,
    p.expiry_date,
    (p.expiry_date - CURRENT_DATE)::INTEGER as days_remaining,
    p.current_stock,
    CASE 
      WHEN p.expiry_date <= CURRENT_DATE THEN 'EXPIRED'
      WHEN p.expiry_date <= CURRENT_DATE + INTERVAL '7 days' THEN 'CRITICAL'
      WHEN p.expiry_date <= CURRENT_DATE + INTERVAL '15 days' THEN 'HIGH'
      WHEN p.expiry_date <= CURRENT_DATE + days_threshold * INTERVAL '1 day' THEN 'MEDIUM'
      ELSE 'LOW'
    END as severity
  FROM products p
  WHERE p.expiry_date IS NOT NULL
    AND p.expiry_date <= CURRENT_DATE + days_threshold * INTERVAL '1 day'
    AND p.current_stock > 0
  ORDER BY p.expiry_date ASC;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- MIGRATION COMPLETE
-- ============================================

-- Add migration tracking comment
COMMENT ON TABLE expired_damaged_stock IS 
  'Enhanced Near-Expiry / Expired / Damaged Products module - supports multi-product entries, damage type classification, and automatic audit integration. Migration: 022 completed on 2026-01-13';
