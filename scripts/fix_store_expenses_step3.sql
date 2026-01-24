-- STEP 3: Add missing columns to store_expenses
-- Run this after Step 2 succeeds

ALTER TABLE store_expenses ADD COLUMN IF NOT EXISTS invoice_number TEXT;
ALTER TABLE store_expenses ADD COLUMN IF NOT EXISTS vendor_name TEXT;
ALTER TABLE store_expenses ADD COLUMN IF NOT EXISTS payment_method TEXT;
ALTER TABLE store_expenses ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE store_expenses ADD COLUMN IF NOT EXISTS notes TEXT;
