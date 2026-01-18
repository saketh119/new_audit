# Unbilled Stock - Multi-Product Single Record Implementation ✅

## Overview
Unbilled stock now works exactly like dynamic orders - select multiple products with quantities and save as **ONE transaction** instead of separate records.

## Architecture

### Before ❌
```
unbilled_stock table (3 separate records):
┌────┬───────────┬───────────────┬──────────┬────────┐
│ ID │ Customer  │ Product       │ Quantity │ Value  │
├────┼───────────┼───────────────┼──────────┼────────┤
│ 1  │ Customer  │ Product A     │    2     │ ₹170   │
│ 2  │ Customer  │ Product B     │    4     │ ₹5580  │
│ 3  │ Customer  │ Product C     │    1     │ ₹85    │
└────┴───────────┴───────────────┴──────────┴────────┘
```

### After ✅
```
unbilled_stock table (1 transaction record):
┌────┬──────────────────┬───────────┬────────┬────────────┐
│ ID │ Reference        │ Customer  │ Total  │ Status     │
├────┼──────────────────┼───────────┼────────┼────────────┤
│ 1  │ UB-20260118-A1B2 │ Customer  │ ₹5835  │ Pending    │
└────┴──────────────────┴───────────┴────────┴────────────┘
           │
           └─> unbilled_stock_products table (3 product records):
               ┌────┬───────────────────┬──────────────┬──────────┬────────┐
               │ ID │ Unbilled Stock ID │ Product      │ Quantity │ Value  │
               ├────┼───────────────────┼──────────────┼──────────┼────────┤
               │ 1  │ 1                 │ Product A    │    2     │ ₹170   │
               │ 2  │ 1                 │ Product B    │    4     │ ₹5580  │
               │ 3  │ 1                 │ Product C    │    1     │ ₹85    │
               └────┴───────────────────┴──────────────┴──────────┴────────┘
```

## How It Works (Like Dynamic Orders)

### 1. Select Customer
- Search and select customer
- View their current unbilled amount
- Check credit limit

### 2. Add Multiple Products
- Search products by name/code/category
- Add products one by one
- Set quantity for each product (with +/- buttons)
- Remove products if needed

### 3. View Summary
- Total quantity across all products
- Total value (at DP)
- Potential MRP value
- Credit limit check

### 4. Save Transaction
- Enter advance amount (optional)
- Add notes
- Click "Save X Product(s)"
- **ALL products saved as ONE transaction**

## Database Structure

### Main Table: `unbilled_stock`
Stores transaction header:
- `reference_number` - Unique identifier (UB-20260118-A1B2)
- `customer_id`, `customer_name`, `customer_mobile`
- `given_date` - When stock was given
- `total_quantity` - Sum of all products
- `total_bill_value` - Total value at DP
- `advance_amount` - Upfront payment
- `amount_paid` - Payments received
- `remaining_due` - Balance
- `billing_status` - pending, partial, billed, returned, cancelled

### Child Table: `unbilled_stock_products`
Stores individual products:
- `unbilled_stock_id` - Links to main transaction
- `product_id`, `product_name`, `product_code`
- `quantity_given` - How many given
- `quantity_sold` - How many billed
- `quantity_returned` - How many returned
- `remaining_quantity` - Auto-calculated
- `unit_price` - DP at time of transaction
- `unit_mrp` - MRP for potential value
- `billed_quantity`, `billed_amount` - Billing tracking

## Features

✅ **Multi-Product Selection** - Add unlimited products in one form
✅ **Quantity Management** - Increment/decrement buttons + manual entry
✅ **Real-time Calculations** - Totals update automatically
✅ **Credit Limit Check** - Prevents exceeding customer limits
✅ **Advance Payment** - Record partial payments upfront
✅ **Single Transaction** - All products grouped together
✅ **Product Management** - Add/remove products easily
✅ **Professional UI** - Clean table view with totals
✅ **Backward Compatible** - Old records still work

## Files Created/Modified

### New Files:
1. **`scripts/028_unbilled_stock_products_table.sql`** - Database migration
2. **`components/unbilled-stock-multi-product-form.tsx`** - Multi-product form
3. **`UNBILLED_STOCK_MULTI_PRODUCT.md`** - This documentation

### Modified Files:
1. **`app/dashboard/unbilled-stock/new/page.tsx`** - Uses new form
2. **`app/dashboard/unbilled-stock/page.tsx`** - Fetches products

## Setup Instructions

### 1. Run Database Migration
```sql
-- In Supabase SQL Editor, run:
scripts/028_unbilled_stock_products_table.sql
```

This creates:
- `unbilled_stock_products` table
- Adds new columns to `unbilled_stock`
- Sets up indexes and RLS policies
- Creates reference number generator function

### 2. Test the Form
1. Go to Unbilled Stock page
2. Click "Add Unbilled Stock"
3. Search and select a customer
4. Add multiple products with quantities
5. Set advance amount (optional)
6. Click "Save X Product(s)"

### 3. Verify Database
Check that:
- 1 record created in `unbilled_stock`
- N records created in `unbilled_stock_products`
- All products linked via `unbilled_stock_id`

## Example Usage

```typescript
// Form submission creates:
// 1 unbilled_stock record
const unbilledEntry = {
  reference_number: "UB-20260118-A1B2",
  customer_id: "...",
  customer_name: "John Doe",
  total_quantity: 7,
  total_bill_value: 5835,
  advance_amount: 1000,
  remaining_due: 4835,
  billing_status: "pending"
}

// 3 unbilled_stock_products records
const products = [
  { unbilled_stock_id: unbilledEntry.id, product_name: "Product A", quantity_given: 2, unit_price: 85 },
  { unbilled_stock_id: unbilledEntry.id, product_name: "Product B", quantity_given: 4, unit_price: 1395 },
  { unbilled_stock_id: unbilledEntry.id, product_name: "Product C", quantity_given: 1, unit_price: 85 }
]
```

## Benefits

### For Users:
- ✅ **Faster Data Entry** - Add multiple products at once
- ✅ **Better Organization** - One transaction instead of scattered records
- ✅ **Clear Totals** - See complete transaction value
- ✅ **Credit Control** - Automatic limit checking
- ✅ **Professional** - Matches billing software workflow

### For System:
- ✅ **Data Integrity** - Parent-child relationship
- ✅ **Better Tracking** - Transaction-level operations
- ✅ **Easier Reporting** - Group by transaction
- ✅ **Scalable** - Can handle 100+ products per transaction
- ✅ **Audit-Ready** - Clear transaction history

## Comparison with Dynamic Orders

Both modules now use **identical architecture**:

| Feature | Dynamic Orders | Unbilled Stock |
|---------|---------------|----------------|
| Main Table | `warehouse_due` | `unbilled_stock` |
| Products Table | `warehouse_due_products` | `unbilled_stock_products` |
| Reference Format | `WD-20260118-XXXX` | `UB-20260118-XXXX` |
| Multi-Product | ✅ Yes | ✅ Yes |
| Single Transaction | ✅ Yes | ✅ Yes |
| Financial Tracking | ✅ Yes | ✅ Yes |

## Next Steps (Optional Enhancements)

1. **Update Table View** - Show grouped transactions with expandable rows
2. **Partial Billing** - Mark specific products as billed
3. **Payment Tracking** - Record payments against transactions
4. **Return Management** - Handle product returns
5. **Reports** - Customer-wise unbilled reports

## Migration Notes

- ✅ **No Breaking Changes** - Old records continue to work
- ✅ **Automatic Fallback** - Uses `product_id` for legacy records
- ✅ **Safe Migration** - Can run multiple times safely
- ✅ **No Data Loss** - All existing data preserved

---

**Status**: ✅ Complete - Ready to Use
**Date**: January 18, 2026
**Migration Required**: Yes - Run `028_unbilled_stock_products_table.sql`
