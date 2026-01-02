-- Migration: Add get_low_stock_products function for dashboard optimization
-- Run this in your Supabase SQL Editor or via psql

-- Get low stock products efficiently
CREATE OR REPLACE FUNCTION get_low_stock_products(limit_count INTEGER DEFAULT 5)
RETURNS TABLE (
  id UUID,
  name TEXT,
  category TEXT,
  unit TEXT,
  current_stock DECIMAL,
  min_stock_level DECIMAL,
  selling_price DECIMAL,
  created_at TIMESTAMPTZ,
  created_by UUID
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id,
    p.name,
    p.category,
    p.unit,
    p.current_stock,
    p.min_stock_level,
    p.selling_price,
    p.created_at,
    p.created_by
  FROM products p
  WHERE p.current_stock <= p.min_stock_level
  ORDER BY p.current_stock ASC
  LIMIT limit_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Optional: Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_products_name_lower ON products(LOWER(name));
CREATE INDEX IF NOT EXISTS idx_products_stock_level ON products(current_stock) WHERE current_stock <= min_stock_level;
CREATE INDEX IF NOT EXISTS idx_transactions_date_desc ON transactions(transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_bills_date_desc ON bills(bill_date DESC);

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION get_low_stock_products TO authenticated;
