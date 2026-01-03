-- Store Expenses Management Schema
-- Track daily operational expenses for the store

-- Create store_expenses table
CREATE TABLE IF NOT EXISTS store_expenses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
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
    amount DECIMAL(10, 2) NOT NULL CHECK (amount >= 0),
    description TEXT,
    payment_method TEXT CHECK (payment_method IN ('cash', 'card', 'upi', 'bank_transfer', 'cheque')),
    vendor_name TEXT,
    invoice_number TEXT,
    notes TEXT,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_store_expenses_date ON store_expenses(expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_store_expenses_category ON store_expenses(category);
CREATE INDEX IF NOT EXISTS idx_store_expenses_created_by ON store_expenses(created_by);

-- Enable Row Level Security
ALTER TABLE store_expenses ENABLE ROW LEVEL SECURITY;

-- RLS Policies for store_expenses
CREATE POLICY "Users can view all store expenses"
    ON store_expenses FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Users can insert store expenses"
    ON store_expenses FOR INSERT
    TO authenticated
    WITH CHECK (true);

CREATE POLICY "Users can update their own expenses"
    ON store_expenses FOR UPDATE
    TO authenticated
    USING (created_by = auth.uid());

CREATE POLICY "Users can delete their own expenses"
    ON store_expenses FOR DELETE
    TO authenticated
    USING (created_by = auth.uid());

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_store_expenses_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update updated_at
DROP TRIGGER IF EXISTS trigger_update_store_expenses_timestamp ON store_expenses;
CREATE TRIGGER trigger_update_store_expenses_timestamp
    BEFORE UPDATE ON store_expenses
    FOR EACH ROW
    EXECUTE FUNCTION update_store_expenses_updated_at();

-- Function to get expense summary by category for a date range
CREATE OR REPLACE FUNCTION get_expense_summary(
    start_date DATE DEFAULT CURRENT_DATE - INTERVAL '30 days',
    end_date DATE DEFAULT CURRENT_DATE
)
RETURNS TABLE (
    category TEXT,
    total_amount DECIMAL,
    transaction_count BIGINT,
    avg_amount DECIMAL
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        se.category,
        COALESCE(SUM(se.amount), 0) as total_amount,
        COUNT(*)::BIGINT as transaction_count,
        COALESCE(AVG(se.amount), 0) as avg_amount
    FROM store_expenses se
    WHERE se.expense_date BETWEEN start_date AND end_date
    GROUP BY se.category
    ORDER BY total_amount DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get monthly expense trend
CREATE OR REPLACE FUNCTION get_monthly_expense_trend(
    months_back INTEGER DEFAULT 6
)
RETURNS TABLE (
    month_year TEXT,
    total_expenses DECIMAL,
    expense_count BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        TO_CHAR(se.expense_date, 'Mon YYYY') as month_year,
        COALESCE(SUM(se.amount), 0) as total_expenses,
        COUNT(*)::BIGINT as expense_count
    FROM store_expenses se
    WHERE se.expense_date >= CURRENT_DATE - (months_back || ' months')::INTERVAL
    GROUP BY TO_CHAR(se.expense_date, 'YYYY-MM'), TO_CHAR(se.expense_date, 'Mon YYYY')
    ORDER BY TO_CHAR(se.expense_date, 'YYYY-MM') DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON TABLE store_expenses IS 'Tracks all operational expenses for the store';
COMMENT ON COLUMN store_expenses.category IS 'Type of expense - rent, electricity, salaries, etc.';
COMMENT ON COLUMN store_expenses.amount IS 'Expense amount in Indian Rupees (₹)';
