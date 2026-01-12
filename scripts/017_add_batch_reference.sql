-- Add batch_reference field to customer_due_stock table
-- This allows grouping multiple products from the same order/submission

ALTER TABLE customer_due_stock 
ADD COLUMN IF NOT EXISTS batch_reference VARCHAR(50);

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_customer_due_stock_batch_reference 
ON customer_due_stock(batch_reference);

-- Add comment
COMMENT ON COLUMN customer_due_stock.batch_reference IS 'Unique reference to group multiple products from the same order/submission';
