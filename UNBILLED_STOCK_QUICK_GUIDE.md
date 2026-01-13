# Unbilled Stock Module - Quick Reference

## What Changed?

### For Store Managers:
- **Better organization**: Stock grouped by store, customer, and date
- **Payment tracking**: See what's paid and what's due at a glance
- **Flexible billing**: Bill everything at once or partially cancel items
- **Contact info**: Customer phone numbers saved with orders

### For Finance Team:
- **Clear view**: Total amounts, paid amounts, and due amounts visible
- **Bulk operations**: Bill multiple items together
- **Cancellation tracking**: Easy record removal with confirmation
- **Amount details**: Automatic calculation of due amounts

## How to Use It

### Adding Stock (Form):
```
1. Enter Store Name (required)
2. Enter Customer Name (required)
3. Add customer phone (optional)
4. Select date received
5. Add products and quantities
6. Enter amount paid (if partial payment)
7. Submit - due amount auto-calculates
```

### Viewing Stock (Table):
```
- Grouped by: Store → Customer → Date
- Shows: Items count, Total qty, Total value, Amount paid, Due amount
- Expand row to see product details
```

### Editing/Billing:
```
Two modes:
1. Full Billing: Mark all items as billed in one click
2. Partial: Select items, cancel some quantities, bill remainder
```

### Deleting Records:
```
1. Click "Delete All" button
2. Confirm deletion (shows record count)
3. All records removed safely
```

## Key Fields

| Field | Purpose | Required? |
|-------|---------|-----------|
| store_name | Store/branch identifier | Yes |
| customer_name | Customer identifier | Yes |
| customer_mobile | Contact number | No |
| amount_paid | Payment received | No (default 0) |
| due_amount | Remaining balance | Auto |
| received_date | Stock receipt date | Yes |

## Status Values

- **pending** - Not yet billed, can edit or cancel
- **billed** - Marked as complete
- **cancelled** - Deleted or removed

## Database Safety

✅ All existing records preserved
✅ New columns have defaults (no loss)
✅ Backwards compatible
✅ Confirmation dialogs prevent accidents
✅ Safe amount calculations

## Migration Step

Before using new features, run:
```sql
-- From: scripts/020_unbilled_stock_enhancement.sql
```

This adds: store_name, amount_paid, due_amount columns to unbilled_stock table

No data loss - all existing records work unchanged!
