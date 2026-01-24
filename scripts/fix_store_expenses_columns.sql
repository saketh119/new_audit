-- Fix missing columns and tables for store expenses
-- Run this in Supabase SQL Editor

-- Add all missing columns to store_expenses table
ALTER TABLE store_expenses
ADD COLUMN IF NOT EXISTS invoice_number TEXT;

ALTER TABLE store_expenses
ADD COLUMN IF NOT EXISTS vendor_name TEXT;

ALTER TABLE store_expenses
ADD COLUMN IF NOT EXISTS payment_method TEXT;

ALTER TABLE store_expenses
ADD COLUMN IF NOT EXISTS description TEXT;

ALTER TABLE store_expenses
ADD COLUMN IF NOT EXISTS notes TEXT;

-- Create the store_expense_advances table if it doesn't exist
CREATE TABLE IF NOT EXISTS store_expense_advances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category TEXT NOT NULL,
    amount INTEGER NOT NULL,
    for_month TEXT NOT NULL, -- Format: YYYY-MM
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    payment_method TEXT,
    description TEXT,
    notes TEXT,
    used BOOLEAN DEFAULT FALSE,
    used_for_expense_id UUID REFERENCES store_expenses(id),
    used_date TIMESTAMPTZ,
    created_by UUID NOT NULL REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add RLS policies for store_expense_advances
ALTER TABLE store_expense_advances ENABLE ROW LEVEL SECURITY;

-- Drop existing policies first (if any)
DROP POLICY IF EXISTS "Users can view own store expense advances" ON store_expense_advances;
DROP POLICY IF EXISTS "Users can insert own store expense advances" ON store_expense_advances;
DROP POLICY IF EXISTS "Users can update own store expense advances" ON store_expense_advances;
DROP POLICY IF EXISTS "Users can delete own store expense advances" ON store_expense_advances;

-- Create fresh policies
CREATE POLICY "Users can view own store expense advances"
ON store_expense_advances
FOR SELECT
USING (auth.uid() = created_by);

CREATE POLICY "Users can insert own store expense advances"
ON store_expense_advances
FOR INSERT
WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can update own store expense advances"
ON store_expense_advances
FOR UPDATE
USING (auth.uid() = created_by);

CREATE POLICY "Users can delete own store expense advances"
ON store_expense_advances
FOR DELETE
USING (auth.uid() = created_by);

-- Verify the table was created
SELECT 'store_expense_advances table created successfully' AS status;
