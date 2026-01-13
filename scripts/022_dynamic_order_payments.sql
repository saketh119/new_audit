-- Add payment tracking columns to warehouse_dispatch table for dynamic orders
-- Enable tracking of partial payments and completion status

ALTER TABLE IF EXISTS public.warehouse_dispatch
ADD COLUMN IF NOT EXISTS customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS amount_paid DECIMAL(10,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS is_completed BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP NULL;

-- Create indices for payment and completion queries
CREATE INDEX IF NOT EXISTS idx_warehouse_dispatch_customer ON public.warehouse_dispatch(customer_id);
CREATE INDEX IF NOT EXISTS idx_warehouse_dispatch_payment_status ON public.warehouse_dispatch(is_completed, amount_paid);

-- Update comments to reflect dynamic order payment tracking
COMMENT ON TABLE public.warehouse_dispatch IS 'Dynamic orders - products given to customers with return tracking and payment management';
COMMENT ON COLUMN public.warehouse_dispatch.customer_id IS 'Customer associated with this dynamic order';
COMMENT ON COLUMN public.warehouse_dispatch.amount_paid IS 'Total amount paid by customer for this order';
COMMENT ON COLUMN public.warehouse_dispatch.is_completed IS 'Whether order is fully completed and paid';
COMMENT ON COLUMN public.warehouse_dispatch.completed_at IS 'Timestamp when order was marked as completed';
