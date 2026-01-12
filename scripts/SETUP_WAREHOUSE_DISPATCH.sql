-- Complete setup for Warehouse Dispatch functionality
-- Run this in Supabase SQL Editor

-- 1. Create warehouse_dispatch table
CREATE TABLE IF NOT EXISTS public.warehouse_dispatch (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  warehouse_name TEXT NOT NULL,
  dispatch_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','partial_return','all_returned','cancelled')),
  all_returned BOOLEAN NOT NULL DEFAULT false,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Create warehouse_dispatch_items table
CREATE TABLE IF NOT EXISTS public.warehouse_dispatch_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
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

-- 3. Create indexes
CREATE INDEX IF NOT EXISTS idx_wdi_dispatch ON public.warehouse_dispatch_items(dispatch_id);
CREATE INDEX IF NOT EXISTS idx_wdi_product ON public.warehouse_dispatch_items(product_id);
CREATE INDEX IF NOT EXISTS idx_wd_warehouse_name ON public.warehouse_dispatch(warehouse_name);
CREATE INDEX IF NOT EXISTS idx_wd_dispatch_date ON public.warehouse_dispatch(dispatch_date);

-- 4. Enable RLS
ALTER TABLE public.warehouse_dispatch ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouse_dispatch_items ENABLE ROW LEVEL SECURITY;

-- 5. Create RLS policies for warehouse_dispatch
DROP POLICY IF EXISTS "Users can view warehouse dispatch" ON public.warehouse_dispatch;
CREATE POLICY "Users can view warehouse dispatch"
  ON public.warehouse_dispatch FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can insert warehouse dispatch" ON public.warehouse_dispatch;
CREATE POLICY "Users can insert warehouse dispatch"
  ON public.warehouse_dispatch FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND created_by = auth.uid());

DROP POLICY IF EXISTS "Users can update warehouse dispatch" ON public.warehouse_dispatch;
CREATE POLICY "Users can update warehouse dispatch"
  ON public.warehouse_dispatch FOR UPDATE
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can delete warehouse dispatch" ON public.warehouse_dispatch;
CREATE POLICY "Users can delete warehouse dispatch"
  ON public.warehouse_dispatch FOR DELETE
  USING (auth.uid() IS NOT NULL);

-- 6. Create RLS policies for warehouse_dispatch_items
DROP POLICY IF EXISTS "Users can view warehouse dispatch items" ON public.warehouse_dispatch_items;
CREATE POLICY "Users can view warehouse dispatch items"
  ON public.warehouse_dispatch_items FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can insert warehouse dispatch items" ON public.warehouse_dispatch_items;
CREATE POLICY "Users can insert warehouse dispatch items"
  ON public.warehouse_dispatch_items FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can update warehouse dispatch items" ON public.warehouse_dispatch_items;
CREATE POLICY "Users can update warehouse dispatch items"
  ON public.warehouse_dispatch_items FOR UPDATE
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can delete warehouse dispatch items" ON public.warehouse_dispatch_items;
CREATE POLICY "Users can delete warehouse dispatch items"
  ON public.warehouse_dispatch_items FOR DELETE
  USING (auth.uid() IS NOT NULL);

-- 7. Create stock management functions if they don't exist
CREATE OR REPLACE FUNCTION decrement_stock(product_id UUID, quantity_change DECIMAL)
RETURNS VOID AS $$
BEGIN
  UPDATE products 
  SET current_stock = current_stock - quantity_change
  WHERE id = product_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION increment_stock(product_id UUID, quantity_change DECIMAL)
RETURNS VOID AS $$
BEGIN
  UPDATE products 
  SET current_stock = current_stock + quantity_change
  WHERE id = product_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 8. Create summary view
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
  COALESCE(SUM(i.qty_given), 0) AS total_qty_given,
  COALESCE(SUM(i.qty_returned), 0) AS total_qty_returned,
  COALESCE(SUM(i.qty_given - i.qty_returned), 0) AS total_qty_sold,
  COALESCE(SUM((i.qty_given - i.qty_returned) * i.unit_price), 0) AS total_amount_sold
FROM public.warehouse_dispatch d
LEFT JOIN public.warehouse_dispatch_items i ON i.dispatch_id = d.id
GROUP BY d.id;

-- Verification queries
SELECT 'Warehouse Dispatch Setup Complete!' as message;

SELECT 
  'warehouse_dispatch table exists: ' || 
  EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'warehouse_dispatch'
  )::text as status;

SELECT 
  'warehouse_dispatch_items table exists: ' || 
  EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'warehouse_dispatch_items'
  )::text as status;
