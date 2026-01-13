-- Add dynamic order columns to warehouse_due table
-- Treat warehouse_due as dynamic orders with pricing and order management

ALTER TABLE IF EXISTS public.warehouse_due
ADD COLUMN IF NOT EXISTS customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS warehouse_id UUID REFERENCES public.warehouses(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS unit_price DECIMAL(10,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS order_type TEXT DEFAULT 'standard' CHECK (order_type IN ('standard','urgent','special')),
ADD COLUMN IF NOT EXISTS dispatch_id UUID REFERENCES public.warehouse_dispatch(id) ON DELETE SET NULL;

-- Create index for faster dispatch lookups
CREATE INDEX IF NOT EXISTS idx_warehouse_due_dispatch ON public.warehouse_due(dispatch_id);

-- Create index for customer lookups
CREATE INDEX IF NOT EXISTS idx_warehouse_due_customer ON public.warehouse_due(customer_id);

-- Create index for warehouse lookups
CREATE INDEX IF NOT EXISTS idx_warehouse_due_warehouse ON public.warehouse_due(warehouse_id);

-- Create index for status and date queries
CREATE INDEX IF NOT EXISTS idx_warehouse_due_status_date ON public.warehouse_due(status, expected_date);

-- Update comments to reflect dynamic order nature
COMMENT ON TABLE public.warehouse_due IS 'Dynamic warehouse orders - expected deliveries tracked as orders with pricing, dispatch conversion, and customer/warehouse tracking';
COMMENT ON COLUMN public.warehouse_due.customer_id IS 'Customer associated with this order';
COMMENT ON COLUMN public.warehouse_due.warehouse_id IS 'Warehouse destination for this order';
COMMENT ON COLUMN public.warehouse_due.unit_price IS 'Price per unit for order tracking and valuation';
COMMENT ON COLUMN public.warehouse_due.order_type IS 'Order classification: standard, urgent, or special';
COMMENT ON COLUMN public.warehouse_due.dispatch_id IS 'Link to warehouse_dispatch if order converted to dispatch';
