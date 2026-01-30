
-- 1. Re-apply columns just in case (Safe to run multiple times)
ALTER TABLE public.dynamic_order_receipt_logs 
ADD COLUMN IF NOT EXISTS received_type TEXT,
ADD COLUMN IF NOT EXISTS courier_name TEXT;

-- 2. Validate columns exist (This will error if they don't, stopping the script)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'dynamic_order_receipt_logs' 
    AND column_name = 'courier_name'
  ) THEN
    RAISE EXCEPTION 'Column courier_name was not created successfully!';
  END IF;
END $$;

-- 3. Relax constraints
ALTER TABLE public.dynamic_order_receipt_logs 
ALTER COLUMN product_id DROP NOT NULL;

ALTER TABLE public.dynamic_order_receipt_logs 
ALTER COLUMN quantity_received DROP NOT NULL;

-- 4. FORCE SCHEMA CACHE RELOAD
-- We purposely change the comment to force PostgREST to notice a schema change.
COMMENT ON TABLE public.dynamic_order_receipt_logs IS 'Audit trail for stock receipts (Refreshed manually)';

-- 5. Standard reload notification
NOTIFY pgrst, 'reload config';
