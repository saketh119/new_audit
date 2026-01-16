# Customer & Store Expense Migrations

## Required Migrations

You need to run 2 SQL migrations to enable the new features:

### 1. Store Expense Advances
**File:** [scripts/031_store_expense_advances.sql](scripts/031_store_expense_advances.sql)  
**Purpose:** Creates `store_expense_advances` table for advance payment tracking

### 2. Customer PV Type
**File:** [scripts/032_customers_pv_type.sql](scripts/032_customers_pv_type.sql)  
**Purpose:** Adds `pv_type` column to `customers` table for customer classification

## How to Run Migrations

### Option 1: Using Supabase Dashboard (Recommended)

1. Go to https://supabase.com/dashboard/project/mbhapyuppcgsvhfmdhjw
2. Click **SQL Editor** in left sidebar
3. Click **New Query**
4. **For First Migration (Advance Payments):**
   - Open [scripts/031_store_expense_advances.sql](scripts/031_store_expense_advances.sql)
   - Copy all contents
   - Paste into SQL editor
   - Click **Run**
   - Wait for success confirmation

5. **For Second Migration (Customer PV Type):**
   - Click **New Query** again
   - Open [scripts/032_customers_pv_type.sql](scripts/032_customers_pv_type.sql)
   - Copy all contents
   - Paste into SQL editor
   - Click **Run**
   - Wait for success confirmation

### Option 2: Using psql Command

```powershell
# Run both migrations in sequence
psql "YOUR_DATABASE_CONNECTION_STRING" -f scripts/031_store_expense_advances.sql
psql "YOUR_DATABASE_CONNECTION_STRING" -f scripts/032_customers_pv_type.sql
```

## What Was Implemented

### ✅ Store Expense Form
- Replaced Alert with Card for advance payment display
- Shows advance payment info when category and expense month match
- Better visual presentation with icon and formatted date

### ✅ Customer Form
- Added mobile number field with 10-digit validation
- Strips non-numeric characters automatically
- Added PV Type dropdown with options:
  - 100 PV
  - 60 PV
  - General Distributor
- Both fields integrated with create/update APIs

### ✅ Customers Table
- Added status filter (All/Active/Inactive/Blocked)
- Added PV type filter (All/100 PV/60 PV/General Distributor/No Type)
- Shows customer type badges with color coding:
  - 100 PV: Blue badge
  - 60 PV: Purple badge
  - General Distributor: Amber badge
- Added "Type" column in table

### ✅ API Updates
- Customer POST route handles `pv_type`
- Customer PUT route handles `pv_type`
- TypeScript types updated with `pv_type` field

## After Running Migrations

1. Restart your development server:
   ```powershell
   npm run dev
   ```

2. Test the features:
   - Create/edit customers with mobile number and PV type
   - Filter customers by status and type
   - Add store expense and see advance payment card when applicable
   - Create advance payments for future expenses

## Notes

- Mobile number field accepts only 10 digits
- PV type is optional - customers can be created without it
- Advance payment detection is automatic based on category and month
- All filters work with real-time search
