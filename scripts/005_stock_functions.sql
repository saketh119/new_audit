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
