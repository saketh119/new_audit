-- ============================================================
-- Migration: 027 - Unbilled Stock Status Enhancement
-- Purpose: Add support for "closed" status and improve settlement tracking
-- Date: January 15, 2026
-- ============================================================

-- Update the status column constraint to include 'closed'
-- Drop existing constraint if it exists
ALTER TABLE public.unbilled_stock
DROP CONSTRAINT IF EXISTS unbilled_stock_status_check;

-- Add new constraint that allows 'closed' status
ALTER TABLE public.unbilled_stock
ADD CONSTRAINT unbilled_stock_status_check 
  CHECK (status IN ('pending', 'billed', 'closed', 'cancelled'));

-- Ensure billing_reference column exists for invoice number tracking
-- Note: Not enforcing uniqueness to allow batch invoicing
ALTER TABLE public.unbilled_stock
ADD COLUMN IF NOT EXISTS billing_reference TEXT;

-- Create index for quick lookups by billing reference
CREATE INDEX IF NOT EXISTS idx_unbilled_billing_reference 
ON public.unbilled_stock(billing_reference);

-- Create index for settlement status and due amount queries
CREATE INDEX IF NOT EXISTS idx_unbilled_settlement_due 
ON public.unbilled_stock(settlement_status, due_amount DESC)
WHERE due_amount > 0;

-- Create index for quick access to incomplete payments
CREATE INDEX IF NOT EXISTS idx_unbilled_incomplete_payments 
ON public.unbilled_stock(status, due_amount)
WHERE due_amount > 0 AND status IN ('pending', 'billed');

-- Update settlement status function to properly handle closed status
CREATE OR REPLACE FUNCTION update_unbilled_settlement_status()
RETURNS TRIGGER AS $$
BEGIN
  -- Auto-set settlement_status based on due_amount and status
  IF NEW.due_amount <= 0 THEN
    NEW.settlement_status := 'fully_settled';
    NEW.status := 'closed';
    NEW.settlement_date := COALESCE(NEW.settlement_date, NOW());
  ELSIF NEW.amount_paid > 0 AND NEW.due_amount > 0 THEN
    NEW.settlement_status := 'partial_settled';
  ELSIF NEW.amount_paid = 0 THEN
    NEW.settlement_status := 'pending';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop existing trigger if present
DROP TRIGGER IF EXISTS update_settlement_status ON public.unbilled_stock;

-- Create trigger for automatic settlement status updates
CREATE TRIGGER update_settlement_status
  BEFORE INSERT OR UPDATE ON public.unbilled_stock
  FOR EACH ROW
  EXECUTE FUNCTION update_unbilled_settlement_status();

-- Add comments for clarity
COMMENT ON COLUMN public.unbilled_stock.status IS 
'Status of unbilled stock: pending (awaiting billing), billed (billed but partially paid), closed (fully settled/paid), cancelled (returned/rejected)';

COMMENT ON COLUMN public.unbilled_stock.billing_reference IS 
'Unique invoice number/reference when the record is marked as billed';

-- Create view for incomplete advance payments (used in dashboard)
CREATE OR REPLACE VIEW incomplete_advance_payments AS
SELECT 
  u.id,
  u.customer_name,
  u.customer_id,
  u.customer_mobile,
  u.amount_paid,
  u.due_amount,
  u.total_value,
  u.store_name,
  u.status,
  u.settlement_status,
  u.billing_reference,
  u.created_at,
  u.received_date
FROM public.unbilled_stock u
WHERE u.due_amount > 0 
  AND u.status IN ('pending', 'billed')
  AND u.settlement_status IN ('pending', 'partial_settled')
ORDER BY u.created_at DESC;

-- Grant permissions
GRANT SELECT ON incomplete_advance_payments TO authenticated;

-- Migration complete
SELECT 'Unbilled Stock Status Enhancement completed successfully' as status;
