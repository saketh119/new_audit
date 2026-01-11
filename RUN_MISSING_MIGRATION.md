# Missing Database Migration

## Issue
The `get_audit_history` function is missing from your Supabase database.

## Solution
Run the migration script `014_enhanced_audit_system.sql` in your Supabase database.

## Steps

### Option 1: Using Supabase Dashboard (Recommended)

1. Go to your Supabase Dashboard: https://supabase.com/dashboard/project/mbhapyuppcgsvhfmdhjw
2. Click on **SQL Editor** in the left sidebar
3. Click **New Query**
4. Copy the contents of `scripts/014_enhanced_audit_system.sql`
5. Paste into the SQL editor
6. Click **Run** or press `Cmd/Ctrl + Enter`
7. Wait for success confirmation

### Option 2: Using Supabase CLI

```bash
# Install Supabase CLI if not already installed
npm install -g supabase

# Login to Supabase
supabase login

# Link your project
supabase link --project-ref mbhapyuppcgsvhfmdhjw

# Run the migration
supabase db push --file scripts/014_enhanced_audit_system.sql
```

### Option 3: Direct SQL Execution

```bash
# Using psql (if you have direct database access)
psql "postgresql://postgres:[YOUR-PASSWORD]@db.mbhapyuppcgsvhfmdhjw.supabase.co:5432/postgres" -f scripts/014_enhanced_audit_system.sql
```

## Verify Installation

After running the migration, restart your dev server:

```bash
npm run dev
```

The audit history feature should now work correctly.

## What This Migration Adds

- ✅ `get_audit_history()` - Fetch audit history with filters
- ✅ `get_audit_details()` - Get detailed audit with products
- ✅ `get_audit_summary_statistics()` - Audit analytics
- ✅ `get_product_audit_trend()` - Product-level audit trends
- ✅ Enhanced audit tracking tables and indexes
