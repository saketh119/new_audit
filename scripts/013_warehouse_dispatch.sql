-- Warehouse Dispatch with multi-product and returns tracking

CREATE TABLE IF NOT EXISTS public.warehouse_dispatch (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  warehouse_name TEXT,
  dispatch_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','partial_return','all_returned','cancelled')),
  all_returned BOOLEAN NOT NULL DEFAULT false,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.warehouse_dispatch_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  dispatch_id UUID NOT NULL REFERENCES public.warehouse_dispatch(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  qty_given DECIMAL(10,2) NOT NULL,
  qty_returned DECIMAL(10,2) NOT NULL DEFAULT 0,
  unit_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT qty_given_nonneg CHECK (qty_given >= 0),
  CONSTRAINT qty_returned_nonneg CHECK (qty_returned >= 0)
);

CREATE INDEX IF NOT EXISTS idx_wdi_dispatch ON public.warehouse_dispatch_items(dispatch_id);
CREATE INDEX IF NOT EXISTS idx_wdi_product ON public.warehouse_dispatch_items(product_id);

-- Helper view to compute sold qty and amount
CREATE OR REPLACE VIEW public.vw_warehouse_dispatch_summary AS
SELECT
  d.id,
  d.warehouse_name,
  d.dispatch_date,
  d.status,
  d.all_returned,
  d.notes,
  d.created_by,
  d.created_at,
  d.updated_at,
  SUM(i.qty_given) AS total_qty_given,
  SUM(i.qty_returned) AS total_qty_returned,
  SUM(i.qty_given - i.qty_returned) AS total_qty_sold,
  SUM((i.qty_given - i.qty_returned) * i.unit_price) AS total_amount_sold
FROM public.warehouse_dispatch d
LEFT JOIN public.warehouse_dispatch_items i ON i.dispatch_id = d.id
GROUP BY d.id;
