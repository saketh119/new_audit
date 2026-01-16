# Store Expense Advances Migration

## Issue
The `store_expense_advances` table is missing from your Supabase database, which is required for the advance payment functionality.

## Solution
Run the migration script `031_store_expense_advances.sql` in your Supabase database.

## Steps

### Option 1: Using Supabase Dashboard (Recommended)

1. Go to your Supabase Dashboard: https://supabase.com/dashboard
2. Select your project
3. Click on **SQL Editor** in the left sidebar
4. Click **New Query**
5. Copy the contents of `scripts/031_store_expense_advances.sql`
6. Paste into the SQL editor
7. Click **Run** or press `Cmd/Ctrl + Enter`
8. Wait for success confirmation

### Option 2: Using psql Command

```bash
# Run this command in PowerShell (replace with your actual database credentials)
psql "YOUR_DATABASE_CONNECTION_STRING" -f scripts/031_store_expense_advances.sql
```

## What This Migration Creates

- **store_expense_advances table**: Stores advance payments for future expenses
- **Indexes**: For fast queries on payment_date, category, for_month, used status
- **RLS Policies**: Security policies for authenticated users
- **Triggers**: Auto-update timestamp on record changes
- **Functions**: Helper functions to query unused advances

## Verify Installation

After running the migration, try creating an advance payment record again. The form should now work correctly.
