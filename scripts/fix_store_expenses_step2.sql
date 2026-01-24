-- STEP 2: Enable RLS and add policies
-- Run this after Step 1 succeeds

ALTER TABLE store_expense_advances ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to do everything (simple policy)
CREATE POLICY "Allow all for authenticated" ON store_expense_advances
FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);
