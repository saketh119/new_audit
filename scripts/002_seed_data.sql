-- Insert sample Vestige products
INSERT INTO public.products (name, category, unit, current_stock, min_stock_level, cost_price, selling_price) VALUES
  ('Vestige Spirulina Capsules', 'Health Supplements', 'bottle', 50.00, 15.00, 450.00, 550.00),
  ('Vestige Noni Capsules', 'Health Supplements', 'bottle', 40.00, 12.00, 520.00, 650.00),
  ('Vestige Flax Oil Capsules', 'Health Supplements', 'bottle', 35.00, 10.00, 430.00, 540.00),
  ('Vestige Ganoderma Coffee', 'Beverages', 'box', 60.00, 20.00, 240.00, 320.00),
  ('Vestige Aloe Vera Juice', 'Health Drinks', 'bottle', 45.00, 15.00, 380.00, 480.00),
  ('Vestige Protein Powder', 'Nutrition', 'jar', 30.00, 10.00, 850.00, 1050.00),
  ('Vestige Body Cream', 'Personal Care', 'tube', 55.00, 18.00, 180.00, 245.00),
  ('Vestige Face Wash', 'Personal Care', 'tube', 70.00, 25.00, 120.00, 165.00),
  ('Vestige Shampoo', 'Hair Care', 'bottle', 65.00, 20.00, 140.00, 195.00),
  ('Vestige Toothpaste', 'Oral Care', 'tube', 80.00, 30.00, 65.00, 95.00),
  ('Vestige Calcium Tablets', 'Health Supplements', 'bottle', 42.00, 15.00, 380.00, 475.00),
  ('Vestige Multivitamin', 'Health Supplements', 'bottle', 38.00, 12.00, 420.00, 520.00),
  ('Vestige Hand Sanitizer', 'Personal Care', 'bottle', 90.00, 30.00, 85.00, 125.00),
  ('Vestige Omega-3 Capsules', 'Health Supplements', 'bottle', 32.00, 10.00, 480.00, 595.00),
  ('Vestige Detergent Powder', 'Home Care', 'kg', 75.00, 25.00, 110.00, 155.00)
ON CONFLICT DO NOTHING;
