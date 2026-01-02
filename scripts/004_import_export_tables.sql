-- Create table for tracking imports
CREATE TABLE IF NOT EXISTS imports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  file_name TEXT NOT NULL,
  import_type TEXT NOT NULL CHECK (import_type IN ('inventory', 'sales', 'products')),
  records_imported INTEGER DEFAULT 0,
  status TEXT DEFAULT 'processing' CHECK (status IN ('processing', 'completed', 'failed')),
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create table for sales data
CREATE TABLE IF NOT EXISTS sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES products(id),
  product_name TEXT NOT NULL,
  quantity DECIMAL(10, 2) NOT NULL,
  unit_price DECIMAL(10, 2) NOT NULL,
  total_amount DECIMAL(10, 2) NOT NULL,
  sale_date DATE NOT NULL,
  customer_name TEXT,
  payment_method TEXT,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales ENABLE ROW LEVEL SECURITY;

-- RLS Policies for imports
CREATE POLICY "Users can view their own imports" ON imports
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own imports" ON imports
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- RLS Policies for sales
CREATE POLICY "Users can view all sales" ON sales
  FOR SELECT USING (true);

CREATE POLICY "Users can insert sales" ON sales
  FOR INSERT WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can update sales" ON sales
  FOR UPDATE USING (auth.uid() = created_by);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(sale_date);
CREATE INDEX IF NOT EXISTS idx_sales_product ON sales(product_id);
CREATE INDEX IF NOT EXISTS idx_imports_user ON imports(user_id);
CREATE INDEX IF NOT EXISTS idx_imports_created ON imports(created_at);
