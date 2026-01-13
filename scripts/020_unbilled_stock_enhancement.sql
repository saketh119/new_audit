-- Migration: 020 - Unbilled Stock Enhancement for Billing Management
-- Purpose: Add amount tracking and store name to unbilled_stock table
-- Safety: Uses IF NOT EXISTS to prevent errors on re-runs, preserves all existing data

-- Add new columns for billing and store tracking
ALTER TABLE public.unbilled_stock 
ADD COLUMN IF NOT EXISTS store_name TEXT,
ADD COLUMN IF NOT EXISTS amount_paid DECIMAL(10, 2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS due_amount DECIMAL(10, 2) DEFAULT 0;

-- Add index for faster querying by store and customer
CREATE INDEX IF NOT EXISTS idx_unbilled_stock_store_customer 
ON public.unbilled_stock(store_name, customer_id, status);

-- Create a view for aggregated unbilled stock by store/customer
CREATE OR REPLACE VIEW unbilled_stock_aggregated AS
SELECT 
  COALESCE(store_name, 'Default Store') as store_name,
  customer_id,
  customer_name,
  customer_mobile,
  received_date,
  status,
  COUNT(*) as item_count,
  SUM(quantity) as total_quantity,
  SUM(total_value) as total_value,
  SUM(COALESCE(amount_paid, 0)) as total_amount_paid,
  SUM(COALESCE(due_amount, 0)) as total_due_amount,
  MIN(created_at) as created_date,
  ARRAY_AGG(DISTINCT id) as record_ids
FROM public.unbilled_stock
GROUP BY store_name, customer_id, customer_name, customer_mobile, received_date, status;

-- Add comment for documentation
COMMENT ON TABLE public.unbilled_stock IS 
'Tracks unbilled stock with store, customer, and payment tracking information';

COMMENT ON COLUMN public.unbilled_stock.store_name IS 
'Name of the store where stock was added';

COMMENT ON COLUMN public.unbilled_stock.amount_paid IS 
'Amount paid for this unbilled stock entry';

COMMENT ON COLUMN public.unbilled_stock.due_amount IS 
'Remaining amount due for this unbilled stock entry';
