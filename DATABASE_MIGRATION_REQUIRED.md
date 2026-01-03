# 🚨 Customer Due Stock - Database Setup Required

## The Problem

The due stock feature requires database tables to be created before it can work. Without running the SQL migrations, the feature cannot:
- Save due stock records
- Display previously saved records

## Solution: Run Database Migrations

### Step 1: Go to Supabase SQL Editor

1. Open your Supabase project: https://app.supabase.com
2. Go to **SQL Editor** (left sidebar)
3. Click **"New query"**

### Step 2: Copy and Paste Migration #1

**Run this script first:**

```sql
-- Create customer_due_stock table for tracking products owed to customers
CREATE TABLE IF NOT EXISTS customer_due_stock (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity DECIMAL(10, 2) NOT NULL,
  unit_price DECIMAL(12, 2) NOT NULL,
  total_amount DECIMAL(12, 2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
  
  -- Payment status
  payment_status VARCHAR(50) NOT NULL DEFAULT 'paid',  -- paid, pending
  paid_amount DECIMAL(12, 2) DEFAULT 0,
  payment_date DATE,
  
  -- Due date and delivery
  due_date DATE NOT NULL,
  delivered_date DATE,
  is_delivered BOOLEAN DEFAULT FALSE,
  delivery_notes TEXT,
  
  -- Additional tracking
  reason VARCHAR(255),  -- out_of_stock, pre_order, special_order, damaged_replacement
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT positive_quantity CHECK (quantity > 0),
  CONSTRAINT valid_payment_status CHECK (payment_status IN ('paid', 'pending')),
  CONSTRAINT valid_reason CHECK (reason IN ('out_of_stock', 'pre_order', 'special_order', 'damaged_replacement', 'other'))
);

-- Create indexes for better query performance
CREATE INDEX idx_customer_due_stock_customer_id ON customer_due_stock(customer_id);
CREATE INDEX idx_customer_due_stock_product_id ON customer_due_stock(product_id);
CREATE INDEX idx_customer_due_stock_is_delivered ON customer_due_stock(is_delivered);
CREATE INDEX idx_customer_due_stock_due_date ON customer_due_stock(due_date);
CREATE INDEX idx_customer_due_stock_created_at ON customer_due_stock(created_at);

-- Create view for due stock summary (not yet delivered)
CREATE OR REPLACE VIEW pending_due_stock AS
SELECT 
  cds.id,
  cds.customer_id,
  c.name as customer_name,
  c.mobile_number,
  cds.product_id,
  p.name as product_name,
  p.category,
  p.unit,
  cds.quantity,
  cds.unit_price,
  cds.total_amount,
  cds.payment_status,
  cds.paid_amount,
  cds.payment_date,
  cds.due_date,
  CURRENT_DATE - cds.due_date as days_overdue,
  cds.reason,
  cds.created_at
FROM customer_due_stock cds
JOIN customers c ON cds.customer_id = c.id
JOIN products p ON cds.product_id = p.id
WHERE cds.is_delivered = FALSE
ORDER BY cds.due_date ASC;

-- Create view for all due stock history
CREATE OR REPLACE VIEW customer_due_stock_history AS
SELECT 
  cds.id,
  cds.customer_id,
  c.name as customer_name,
  c.mobile_number,
  c.credit_limit,
  cds.product_id,
  p.name as product_name,
  p.category,
  p.unit,
  cds.quantity,
  cds.unit_price,
  cds.total_amount,
  cds.payment_status,
  cds.paid_amount,
  cds.payment_date,
  cds.due_date,
  cds.delivered_date,
  cds.is_delivered,
  cds.delivery_notes,
  cds.reason,
  cds.created_at,
  cds.updated_at
FROM customer_due_stock cds
JOIN customers c ON cds.customer_id = c.id
JOIN products p ON cds.product_id = p.id
ORDER BY cds.created_at DESC;

-- Enable RLS
ALTER TABLE customer_due_stock ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users can view customer due stock"
  ON customer_due_stock FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Users can insert customer due stock"
  ON customer_due_stock FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND created_by = auth.uid());

CREATE POLICY "Users can update customer due stock"
  ON customer_due_stock FOR UPDATE
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Only admins can delete customer due stock"
  ON customer_due_stock FOR DELETE
  USING (
    auth.uid() IN (
      SELECT id FROM profiles WHERE role = 'admin'
    )
  );

-- Create stored function to get customer due stock summary
CREATE OR REPLACE FUNCTION get_customer_due_stock_summary()
RETURNS TABLE (
  total_customers INTEGER,
  total_pending_items INTEGER,
  total_pending_amount DECIMAL,
  overdue_items INTEGER,
  overdue_amount DECIMAL
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COUNT(DISTINCT customer_id)::INTEGER,
    COUNT(*)::INTEGER,
    COALESCE(SUM(total_amount), 0),
    COUNT(CASE WHEN (CURRENT_DATE - due_date) > 0 THEN 1 END)::INTEGER,
    COALESCE(SUM(CASE WHEN (CURRENT_DATE - due_date) > 0 THEN total_amount ELSE 0 END), 0)
  FROM customer_due_stock
  WHERE is_delivered = FALSE;
END;
$$ LANGUAGE plpgsql;

-- Function to mark due stock as delivered
CREATE OR REPLACE FUNCTION mark_due_stock_delivered(
  p_due_stock_id UUID,
  p_delivery_notes TEXT DEFAULT NULL
)
RETURNS customer_due_stock AS $$
DECLARE
  v_result customer_due_stock;
BEGIN
  UPDATE customer_due_stock
  SET 
    is_delivered = TRUE,
    delivered_date = CURRENT_DATE,
    delivery_notes = COALESCE(p_delivery_notes, delivery_notes),
    updated_at = CURRENT_TIMESTAMP
  WHERE id = p_due_stock_id
  RETURNING * INTO v_result;
  
  RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_customer_due_stock_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_customer_due_stock_updated_at ON customer_due_stock;
CREATE TRIGGER trigger_update_customer_due_stock_updated_at
  BEFORE UPDATE ON customer_due_stock
  FOR EACH ROW
  EXECUTE FUNCTION update_customer_due_stock_updated_at();
```

Click **"Run"** button at the bottom right.

### Step 3: Verify the Tables Created

After running the script, check if tables were created:

```sql
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name = 'customer_due_stock';
```

You should see one row with `customer_due_stock`.

### Step 4: Refresh Your Application

1. Go back to your application
2. Clear browser cache (Ctrl+Shift+Delete)
3. Refresh the page (F5)
4. Go to `/dashboard/due-stock`

### Step 5: Try Creating a Due Stock Record

1. Fill in the form:
   - Select a customer
   - Select a product
   - Enter quantity: 10
   - Enter unit price: 50
   - Select due date (future date)
2. Click "Record Due Stock"
3. You should see a success message

---

## Troubleshooting

### "Table or column doesn't exist" Error
- Make sure you ran the SQL script completely
- Copy the entire script (lines starting with CREATE TABLE through CREATE TRIGGER)
- Run it all in one query

### "Missing required fields" Error
- Make sure you filled all required fields:
  - Customer (dropdown)
  - Product (dropdown)
  - Quantity (number)
  - Unit price (number)
  - Due date (date picker)

### Still not working?
Check browser console (F12 → Console tab) for detailed error messages and share them.

---

**Once migrations are run, the due stock feature will work perfectly!** ✅
