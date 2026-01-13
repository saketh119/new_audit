-- ============================================================
-- Migration: 021 - Complete Unbilled Stock / Customer Due Enhancement
-- Purpose: Full implementation of enterprise-grade Customer Due module
-- Date: January 13, 2026
-- ============================================================

-- Add missing columns to unbilled_stock table for complete tracking
-- First, ensure core payment tracking columns exist (may have been added in migration 020)
ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS amount_paid DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS due_amount DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS store_name TEXT;

-- Then add new enhancement columns
ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS pv_value DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS payment_mode TEXT CHECK (payment_mode IN ('cash', 'upi', 'card', 'cheque', 'bank_transfer', 'other', NULL)),
ADD COLUMN IF NOT EXISTS settlement_status TEXT DEFAULT 'pending' CHECK (settlement_status IN ('pending', 'partial_settled', 'fully_settled', 'closed')),
ADD COLUMN IF NOT EXISTS settlement_date TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS settlement_notes TEXT,
ADD COLUMN IF NOT EXISTS billing_reference TEXT,
ADD COLUMN IF NOT EXISTS entry_type TEXT DEFAULT 'event_time' CHECK (entry_type IN ('event_time', 'retrospective')),
ADD COLUMN IF NOT EXISTS is_editable BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS settled_by UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS audit_auto_included BOOLEAN DEFAULT true;

-- Update existing records to have pv_value if products have pv
UPDATE public.unbilled_stock u
SET pv_value = u.quantity * COALESCE(p.pv, 0)
FROM public.products p
WHERE u.product_id = p.id AND u.pv_value = 0;

-- Add index for faster settlement queries
CREATE INDEX IF NOT EXISTS idx_unbilled_settlement 
ON public.unbilled_stock(settlement_status, customer_id, status);

-- Add index for audit integration
CREATE INDEX IF NOT EXISTS idx_unbilled_audit_included 
ON public.unbilled_stock(audit_auto_included, status, product_id);

-- ============================================================
-- SETTLEMENT HISTORY TABLE
-- Tracks all settlement transactions (partial/full billing)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.unbilled_settlement_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  unbilled_stock_id UUID REFERENCES public.unbilled_stock(id) ON DELETE CASCADE,
  settlement_type TEXT NOT NULL CHECK (settlement_type IN ('full_billed', 'partial_billed', 'payment_received', 'cancelled')),
  amount_settled DECIMAL(10, 2) NOT NULL DEFAULT 0,
  quantity_settled DECIMAL(10, 2) DEFAULT 0,
  payment_mode TEXT CHECK (payment_mode IN ('cash', 'upi', 'card', 'cheque', 'bank_transfer', 'other')),
  payment_reference TEXT,
  billing_reference TEXT,
  notes TEXT,
  settled_by UUID REFERENCES auth.users(id),
  settlement_date TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_settlement_history_unbilled 
ON public.unbilled_settlement_history(unbilled_stock_id, settlement_date DESC);

-- ============================================================
-- CUSTOMER DUE SUMMARY VIEW
-- Real-time summary of all customer outstanding amounts
-- ============================================================
CREATE OR REPLACE VIEW customer_due_summary AS
SELECT 
  c.id as customer_id,
  c.name as customer_name,
  c.mobile_number,
  c.credit_limit,
  COUNT(DISTINCT u.id) as total_due_entries,
  SUM(CASE WHEN u.status = 'pending' THEN u.quantity ELSE 0 END) as total_pending_quantity,
  SUM(CASE WHEN u.status = 'pending' THEN u.total_value ELSE 0 END) as total_pending_value,
  SUM(CASE WHEN u.status = 'pending' THEN u.pv_value ELSE 0 END) as total_pending_pv,
  SUM(CASE WHEN u.status = 'pending' THEN u.due_amount ELSE 0 END) as total_due_amount,
  SUM(CASE WHEN u.status = 'pending' THEN u.amount_paid ELSE 0 END) as total_advance_paid,
  MAX(u.received_date) as last_due_date,
  c.credit_limit - SUM(CASE WHEN u.status = 'pending' THEN u.due_amount ELSE 0 END) as available_credit
FROM public.customers c
LEFT JOIN public.unbilled_stock u ON c.id = u.customer_id
GROUP BY c.id, c.name, c.mobile_number, c.credit_limit;

-- ============================================================
-- FUNCTION: Record Settlement Transaction
-- Handles partial/full billing with history tracking
-- ============================================================
CREATE OR REPLACE FUNCTION record_unbilled_settlement(
  p_unbilled_id UUID,
  p_settlement_type TEXT,
  p_amount_settled DECIMAL,
  p_quantity_settled DECIMAL DEFAULT NULL,
  p_payment_mode TEXT DEFAULT NULL,
  p_payment_reference TEXT DEFAULT NULL,
  p_billing_reference TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_user_id UUID DEFAULT NULL
)
RETURNS JSON AS $$
DECLARE
  v_unbilled RECORD;
  v_new_due_amount DECIMAL;
  v_new_settlement_status TEXT;
  v_result JSON;
BEGIN
  -- Get current unbilled stock record
  SELECT * INTO v_unbilled
  FROM public.unbilled_stock
  WHERE id = p_unbilled_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Unbilled stock record not found';
  END IF;

  -- Validate settlement amount
  IF p_amount_settled < 0 THEN
    RAISE EXCEPTION 'Settlement amount cannot be negative';
  END IF;

  IF p_amount_settled > v_unbilled.due_amount THEN
    RAISE EXCEPTION 'Settlement amount cannot exceed due amount';
  END IF;

  -- Calculate new due amount
  v_new_due_amount := v_unbilled.due_amount - p_amount_settled;

  -- Determine new settlement status
  IF p_settlement_type = 'full_billed' OR v_new_due_amount = 0 THEN
    v_new_settlement_status := 'fully_settled';
  ELSIF p_settlement_type = 'partial_billed' THEN
    v_new_settlement_status := 'partial_settled';
  ELSE
    v_new_settlement_status := v_unbilled.settlement_status;
  END IF;

  -- Update unbilled stock record
  UPDATE public.unbilled_stock
  SET 
    due_amount = v_new_due_amount,
    amount_paid = amount_paid + p_amount_settled,
    settlement_status = v_new_settlement_status,
    settlement_date = CASE WHEN v_new_settlement_status = 'fully_settled' THEN NOW() ELSE settlement_date END,
    settlement_notes = COALESCE(p_notes, settlement_notes),
    billing_reference = COALESCE(p_billing_reference, billing_reference),
    is_editable = CASE WHEN v_new_settlement_status = 'fully_settled' THEN false ELSE is_editable END,
    settled_by = CASE WHEN v_new_settlement_status = 'fully_settled' THEN p_user_id ELSE settled_by END,
    status = CASE WHEN v_new_settlement_status = 'fully_settled' THEN 'billed' ELSE status END,
    updated_at = NOW()
  WHERE id = p_unbilled_id;

  -- Insert settlement history record
  INSERT INTO public.unbilled_settlement_history (
    unbilled_stock_id,
    settlement_type,
    amount_settled,
    quantity_settled,
    payment_mode,
    payment_reference,
    billing_reference,
    notes,
    settled_by
  ) VALUES (
    p_unbilled_id,
    p_settlement_type,
    p_amount_settled,
    p_quantity_settled,
    p_payment_mode,
    p_payment_reference,
    p_billing_reference,
    p_notes,
    p_user_id
  );

  -- Build result JSON
  v_result := json_build_object(
    'success', true,
    'unbilled_id', p_unbilled_id,
    'previous_due', v_unbilled.due_amount,
    'amount_settled', p_amount_settled,
    'new_due', v_new_due_amount,
    'settlement_status', v_new_settlement_status,
    'is_closed', v_new_settlement_status = 'fully_settled'
  );

  RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- FUNCTION: Validate Unbilled Stock Entry
-- Prevents negative values, ensures data integrity
-- ============================================================
CREATE OR REPLACE FUNCTION validate_unbilled_stock()
RETURNS TRIGGER AS $$
BEGIN
  -- Prevent negative quantities
  IF NEW.quantity < 0 THEN
    RAISE EXCEPTION 'Quantity cannot be negative';
  END IF;

  -- Prevent negative cost price
  IF NEW.cost_price < 0 THEN
    RAISE EXCEPTION 'Cost price cannot be negative';
  END IF;

  -- Prevent negative payment amounts
  IF NEW.amount_paid < 0 THEN
    RAISE EXCEPTION 'Amount paid cannot be negative';
  END IF;

  -- Prevent editing after settlement
  IF TG_OP = 'UPDATE' AND OLD.settlement_status = 'fully_settled' AND OLD.is_editable = false THEN
    IF NEW.quantity != OLD.quantity OR NEW.total_value != OLD.total_value THEN
      RAISE EXCEPTION 'Cannot edit fully settled unbilled stock entries';
    END IF;
  END IF;

  -- Auto-calculate PV value if not provided
  IF NEW.pv_value IS NULL OR NEW.pv_value = 0 THEN
    SELECT NEW.quantity * COALESCE(p.pv, 0) INTO NEW.pv_value
    FROM public.products p
    WHERE p.id = NEW.product_id;
  END IF;

  -- Ensure due amount is not negative
  IF NEW.due_amount < 0 THEN
    NEW.due_amount := 0;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for validation
DROP TRIGGER IF EXISTS unbilled_stock_validation ON public.unbilled_stock;
CREATE TRIGGER unbilled_stock_validation
  BEFORE INSERT OR UPDATE ON public.unbilled_stock
  FOR EACH ROW
  EXECUTE FUNCTION validate_unbilled_stock();

-- ============================================================
-- ENHANCED AGGREGATED VIEW WITH SETTLEMENT STATUS
-- ============================================================
CREATE OR REPLACE VIEW unbilled_stock_aggregated_enhanced AS
SELECT 
  COALESCE(u.store_name, 'Default Store') as store_name,
  u.customer_id,
  u.customer_name,
  u.customer_mobile,
  u.received_date,
  u.status,
  u.settlement_status,
  COUNT(*) as item_count,
  COUNT(DISTINCT u.product_id) as unique_products,
  SUM(u.quantity) as total_quantity,
  SUM(u.total_value) as total_value,
  SUM(u.pv_value) as total_pv,
  SUM(COALESCE(u.amount_paid, 0)) as total_amount_paid,
  SUM(COALESCE(u.due_amount, 0)) as total_due_amount,
  MIN(u.created_at) as created_date,
  MAX(u.settlement_date) as settlement_date,
  ARRAY_AGG(DISTINCT u.id ORDER BY u.id) as record_ids,
  ARRAY_AGG(DISTINCT u.payment_mode) FILTER (WHERE u.payment_mode IS NOT NULL) as payment_modes
FROM public.unbilled_stock u
GROUP BY u.store_name, u.customer_id, u.customer_name, u.customer_mobile, u.received_date, u.status, u.settlement_status;

-- ============================================================
-- ADD COMMENTS FOR DOCUMENTATION
-- ============================================================
COMMENT ON COLUMN public.unbilled_stock.pv_value IS 
'Total PV (Point Value) for this unbilled stock entry';

COMMENT ON COLUMN public.unbilled_stock.payment_mode IS 
'Mode of payment: cash, upi, card, cheque, bank_transfer, other';

COMMENT ON COLUMN public.unbilled_stock.settlement_status IS 
'Current settlement status: pending, partial_settled, fully_settled, closed';

COMMENT ON COLUMN public.unbilled_stock.settlement_date IS 
'Date when the unbilled stock was fully settled';

COMMENT ON COLUMN public.unbilled_stock.billing_reference IS 
'Reference to the billing system invoice number';

COMMENT ON COLUMN public.unbilled_stock.entry_type IS 
'Type of entry: event_time (real-time) or retrospective';

COMMENT ON COLUMN public.unbilled_stock.is_editable IS 
'Whether this entry can be edited (false after full settlement)';

COMMENT ON COLUMN public.unbilled_stock.audit_auto_included IS 
'Whether this entry is automatically included in audit calculations';

COMMENT ON TABLE public.unbilled_settlement_history IS 
'Tracks all settlement transactions for unbilled stock (partial/full billing)';

COMMENT ON VIEW customer_due_summary IS 
'Real-time summary of customer outstanding amounts and credit availability';

-- ============================================================
-- GRANT PERMISSIONS
-- ============================================================
GRANT SELECT, INSERT, UPDATE ON public.unbilled_stock TO authenticated;
GRANT SELECT, INSERT ON public.unbilled_settlement_history TO authenticated;
GRANT SELECT ON customer_due_summary TO authenticated;
GRANT SELECT ON unbilled_stock_aggregated_enhanced TO authenticated;

-- Migration complete
SELECT 'Unbilled Stock / Customer Due module enhanced successfully' as status;
