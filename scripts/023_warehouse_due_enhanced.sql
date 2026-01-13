-- Extend warehouse_due for detailed warehouse shortages/damages
-- Adds type, packaging mode, dates, courier info, proof, value, and recovery tracking

ALTER TABLE IF EXISTS public.warehouse_due
ADD COLUMN IF NOT EXISTS customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS warehouse_id UUID REFERENCES public.warehouses(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS unit_price DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS due_type TEXT CHECK (due_type IN ('shortage_after_receive','full_box_shortage','damage_in_transit')),
ADD COLUMN IF NOT EXISTS packaging_type TEXT CHECK (packaging_type IN ('loose_stock','full_box')),
ADD COLUMN IF NOT EXISTS dispatch_date DATE,
ADD COLUMN IF NOT EXISTS stock_received_date DATE,
ADD COLUMN IF NOT EXISTS stock_checked_date DATE,
ADD COLUMN IF NOT EXISTS toi_number TEXT,
ADD COLUMN IF NOT EXISTS courier_name TEXT,
ADD COLUMN IF NOT EXISTS mailed_date DATE,
ADD COLUMN IF NOT EXISTS proof_url TEXT,
ADD COLUMN IF NOT EXISTS stock_value DECIMAL(14,2),
ADD COLUMN IF NOT EXISTS recovery_action TEXT;

-- Helpful indexes
CREATE INDEX IF NOT EXISTS idx_wh_due_type ON public.warehouse_due(due_type);
CREATE INDEX IF NOT EXISTS idx_wh_due_dates ON public.warehouse_due(dispatch_date, stock_received_date, stock_checked_date);

COMMENT ON COLUMN public.warehouse_due.due_type IS 'Warehouse due type: shortage after receive, full box shortage, or damage in transit';
COMMENT ON COLUMN public.warehouse_due.packaging_type IS 'Packaging context for shortages: loose stock or full box';
COMMENT ON COLUMN public.warehouse_due.dispatch_date IS 'Date goods were dispatched';
COMMENT ON COLUMN public.warehouse_due.stock_received_date IS 'Date stock was received';
COMMENT ON COLUMN public.warehouse_due.stock_checked_date IS 'Date stock was checked';
COMMENT ON COLUMN public.warehouse_due.toi_number IS 'TOI number reference';
COMMENT ON COLUMN public.warehouse_due.courier_name IS 'Courier or transport provider name';
COMMENT ON COLUMN public.warehouse_due.mailed_date IS 'Date escalation/email sent';
COMMENT ON COLUMN public.warehouse_due.proof_url IS 'Optional proof (image/PDF) URL';
COMMENT ON COLUMN public.warehouse_due.stock_value IS 'Computed stock value for the due entry';
COMMENT ON COLUMN public.warehouse_due.recovery_action IS 'Recovery option or action taken';
