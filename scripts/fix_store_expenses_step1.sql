-- STEP 1: Create the store_expense_advances table
-- Run this first

CREATE TABLE IF NOT EXISTS store_expense_advances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category TEXT NOT NULL,
    amount INTEGER NOT NULL,
    for_month TEXT NOT NULL,
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    payment_method TEXT,
    description TEXT,
    notes TEXT,
    used BOOLEAN DEFAULT FALSE,
    used_for_expense_id UUID,
    used_date TIMESTAMPTZ,
    created_by UUID NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
