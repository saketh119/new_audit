-- Insert sample products
INSERT INTO public.products (name, category, unit, current_stock, min_stock_level, cost_price, selling_price) VALUES
  ('Rice - Basmati', 'Grains', 'kg', 150.00, 50.00, 45.00, 55.00),
  ('Cooking Oil', 'Oil & Ghee', 'liter', 80.00, 30.00, 120.00, 145.00),
  ('Sugar', 'Groceries', 'kg', 200.00, 75.00, 38.00, 45.00),
  ('Wheat Flour', 'Grains', 'kg', 120.00, 40.00, 28.00, 35.00),
  ('Milk - Full Cream', 'Dairy', 'liter', 60.00, 20.00, 48.00, 60.00),
  ('Tea Powder', 'Beverages', 'kg', 25.00, 10.00, 280.00, 350.00),
  ('Salt', 'Groceries', 'kg', 100.00, 30.00, 8.00, 12.00),
  ('Tomatoes', 'Vegetables', 'kg', 40.00, 15.00, 25.00, 35.00),
  ('Onions', 'Vegetables', 'kg', 50.00, 20.00, 20.00, 30.00),
  ('Potatoes', 'Vegetables', 'kg', 70.00, 25.00, 18.00, 25.00)
ON CONFLICT DO NOTHING;
