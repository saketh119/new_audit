-- Store Expense Advances Management Schema
-- Track advance payments for future expenses

-- Create store_expense_advances table
CREATE TABLE IF NOT EXISTS store_expense_advances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    category TEXT NOT NULL CHECK (category IN (
        'rent',
        'electricity',
        'water',
        'salaries',
        'maintenance',
        'transport',
        'packaging',
        'marketing',
        'miscellaneous',
        'office_supplies',
        'telephone',
        'internet',
        'insurance',
        'taxes',
        'other'
    )),
    for_month DATE NOT NULL, -- The month this advance is for (stored as first day of month)
    amount INTEGER NOT NULL CHECK (amount > 0),
    notes TEXT,
    used BOOLEAN DEFAULT FALSE,
    used_for_expense_id UUID REFERENCES store_expenses(id) ON DELETE SET NULL,
    used_date TIMESTAMP WITH TIME ZONE,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_store_expense_advances_payment_date ON store_expense_advances(payment_date DESC);
CREATE INDEX IF NOT EXISTS idx_store_expense_advances_category ON store_expense_advances(category);
CREATE INDEX IF NOT EXISTS idx_store_expense_advances_for_month ON store_expense_advances(for_month);
CREATE INDEX IF NOT EXISTS idx_store_expense_advances_used ON store_expense_advances(used);
CREATE INDEX IF NOT EXISTS idx_store_expense_advances_created_by ON store_expense_advances(created_by);

-- Unique constraint to prevent duplicate advances for same category and month
CREATE UNIQUE INDEX IF NOT EXISTS idx_store_expense_advances_unique_category_month 
ON store_expense_advances(category, for_month) 
WHERE used = false;

-- Enable Row Level Security
ALTER TABLE store_expense_advances ENABLE ROW LEVEL SECURITY;

-- RLS Policies for store_expense_advances
CREATE POLICY "Users can view all advance payments"
    ON store_expense_advances FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Users can insert advance payments"
    ON store_expense_advances FOR INSERT
    TO authenticated
    WITH CHECK (true);

CREATE POLICY "Users can update advance payments"
    ON store_expense_advances FOR UPDATE
    TO authenticated
    USING (true);

CREATE POLICY "Users can delete their own unused advance payments"
    ON store_expense_advances FOR DELETE
    TO authenticated
    USING (created_by = auth.uid() AND used = false);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_store_expense_advances_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update updated_at
DROP TRIGGER IF EXISTS trigger_update_store_expense_advances_timestamp ON store_expense_advances;
CREATE TRIGGER trigger_update_store_expense_advances_timestamp
    BEFORE UPDATE ON store_expense_advances
    FOR EACH ROW
    EXECUTE FUNCTION update_store_expense_advances_updated_at();

-- Function to get unused advance summary by category
CREATE OR REPLACE FUNCTION get_unused_advances_summary()
RETURNS TABLE (
    category TEXT,
    total_amount BIGINT,
    advance_count BIGINT,
    oldest_payment_date DATE,
    most_recent_payment_date DATE
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        sea.category,
        COALESCE(SUM(sea.amount), 0)::BIGINT as total_amount,
        COUNT(*)::BIGINT as advance_count,
        MIN(sea.payment_date)::DATE as oldest_payment_date,
        MAX(sea.payment_date)::DATE as most_recent_payment_date
    FROM store_expense_advances sea
    WHERE sea.used = false
    GROUP BY sea.category
    ORDER BY sea.category;
END;
$$ LANGUAGE plpgsql;

-- Function to get advance payment details for a specific category and month
CREATE OR REPLACE FUNCTION get_advance_for_category_month(
    p_category TEXT,
    p_for_month DATE
)
RETURNS TABLE (
    id UUID,
    payment_date DATE,
    amount INTEGER,
    notes TEXT,
    used BOOLEAN,
    created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        sea.id,
        sea.payment_date,
        sea.amount,
        sea.notes,
        sea.used,
        sea.created_at
    FROM store_expense_advances sea
    WHERE sea.category = p_category
        AND sea.for_month = p_for_month
        AND sea.used = false
    ORDER BY sea.created_at DESC
    LIMIT 1;
END;
$$ LANGUAGE plpgsql;
