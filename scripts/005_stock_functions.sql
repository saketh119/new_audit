-- Create helper functions for stock management
CREATE OR REPLACE FUNCTION increment_stock(product_id UUID, quantity_change DECIMAL)
RETURNS VOID AS $$
BEGIN
  UPDATE products 
  SET current_stock = current_stock + quantity_change
  WHERE id = product_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION decrement_stock(product_id UUID, quantity_change DECIMAL)
RETURNS VOID AS $$
BEGIN
  UPDATE products 
  SET current_stock = current_stock - quantity_change
  WHERE id = product_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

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
