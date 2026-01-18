# Staff Usage - Single Record Architecture Implementation

## Overview
Staff usage now stores transactions like warehouse_due: **ONE main record + MULTIPLE product records**.

## Architecture

### Before ❌
```
staff_usage table (3 records):
┌────┬────────────┬───────────┬──────────┐
│ ID │ Staff Name │ Product   │ Quantity │
├────┼────────────┼───────────┼──────────┤
│ 1  │ DEMO       │ Product A │    1     │
│ 2  │ DEMO       │ Product B │    1     │
│ 3  │ DEMO       │ Product C │    1     │
└────┴────────────┴───────────┴──────────┘
```

### After ✅
```
staff_usage table (1 record):
┌────┬───────────────────┬────────────┬────────┬─────────┐
│ ID │ Reference Code    │ Staff Name │ Total  │ Status  │
├────┼───────────────────┼────────────┼────────┼─────────┤
│ 1  │ SU-20260118-0001  │ DEMO       │ ₹731   │ Pending │
└────┴───────────────────┴────────────┴────────┴─────────┘
           │
           └─> staff_usage_products table (3 records):
               ┌────┬──────────────────┬───────────┬──────────┬────────┐
               │ ID │ Staff Usage ID   │ Product   │ Quantity │ Value  │
               ├────┼──────────────────┼───────────┼──────────┼────────┤
               │ 1  │ 1                │ Product A │    1     │ ₹85    │
               │ 2  │ 1                │ Product B │    1     │ ₹275   │
               │ 3  │ 1                │ Product C │    1     │ ₹171   │
               └────┴──────────────────┴───────────┴──────────┴────────┘
```

## Database Changes

### New Table: `staff_usage_products`
Stores individual product line items linked to the main transaction.

### Updated Table: `staff_usage`
Now acts as "header" with summary information:
- `reference_code` - Unique transaction identifier
- `total_bill_amount` - Sum of all products
- `total_pv` - Total PV points
- `advance_amount` - Upfront payment
- `amount_paid` - Total paid so far
- `remaining_due` - Balance remaining
- `last_payment_date` - Last payment timestamp

## Migration Required

Run this SQL script:
```bash
psql -U postgres -d your_database -f scripts/027_staff_usage_products_table.sql
```

Or in Supabase SQL Editor:
1. Go to SQL Editor
2. Copy content from `scripts/027_staff_usage_products_table.sql`
3. Execute

## What Changed

### Files Modified:
1. **`components/staff-usage-enhanced-form.tsx`**
   - Creates 1 main record in `staff_usage`
   - Creates N product records in `staff_usage_products`
   - Links products via `staff_usage_id`

2. **`app/dashboard/staff-usage/page.tsx`**
   - Fetches products via join
   - Handles both new and legacy records

3. **`components/staff-usage-table.tsx`**
   - Groups transactions properly
   - Displays products from `staff_usage_products`

### New SQL Script:
- **`scripts/027_staff_usage_products_table.sql`**
  - Creates `staff_usage_products` table
  - Adds financial tracking columns
  - Creates indexes and RLS policies

## Benefits

✅ **Single Transaction View** - All products grouped together
✅ **Better Data Integrity** - Transaction-level tracking
✅ **Easier Financial Management** - Clear totals and dues
✅ **Scalable** - Can add 100 products to one transaction
✅ **Professional** - Matches warehouse_due architecture
✅ **Backward Compatible** - Old records still work

## Testing

After running migration:
1. Create new staff usage with 3 products
2. Check database - should see:
   - 1 record in `staff_usage` 
   - 3 records in `staff_usage_products`
3. View in UI - should show as single grouped transaction
4. Expand row - should show all 3 products

## Backward Compatibility

✅ **Old records** (with `product_id` in `staff_usage`) still display
✅ **New records** (with products in `staff_usage_products`) use new structure
✅ **No data loss** - Everything migrates smoothly
