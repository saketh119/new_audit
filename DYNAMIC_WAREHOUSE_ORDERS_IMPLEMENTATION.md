# DYNAMIC WAREHOUSE ORDERS - IMPLEMENTATION COMPLETE

## Overview
Complete module for tracking warehouse orders from placement to stock receipt with validation and audit integration.

## Database Schema

### Tables Created
1. **warehouses** - Warehouse master data
2. **dynamic_warehouse_orders** - Order headers with status tracking
3. **dynamic_order_products** - Order line items with receipt tracking
4. **dynamic_order_receipt_logs** - Audit trail for receipts

### Key Features
- Auto-generated order numbers (DYN-YYYYMMDD-XXXX)
- Upload date tracking for validation reference
- Automatic status calculation (Ordered/Partially Received/Fully Received)
- Mismatch flagging for warehouse due handling
- Audit integration via warehouse_due table sync

## Installation

### 1. Run Migration
```bash
# Navigate to scripts directory
cd scripts

# Run the migration (use Supabase SQL Editor or psql)
psql -h <your-host> -U <user> -d <database> -f 035_dynamic_warehouse_orders.sql
```

### 2. Create Sample Warehouses
```sql
INSERT INTO warehouses (warehouse_name, contact_person, contact_number, is_active)
VALUES 
  ('Hyderabad Warehouse', 'Ramesh Kumar', '9876543210', true),
  ('Bangalore Warehouse', 'Suresh Reddy', '9876543211', true),
  ('Chennai Warehouse', 'Venkat Rao', '9876543212', true);
```

## UI Components

### Page Structure
- **/app/dashboard/dynamic-orders/page.tsx** - Main page with 3 tabs
- **Create Order Tab** - Order creation with manual/Excel entry
- **Track Orders Tab** - View all orders with expandable details
- **Record Receipt Tab** - Stock receipt entry with validation

### Component Files
1. **dynamic-order-form.tsx** - Order creation
2. **dynamic-orders-tracking-table.tsx** - Order tracking table
3. **dynamic-order-receipt-form.tsx** - Receipt entry

## Usage Guide

### Creating an Order

#### Manual Entry
1. Select warehouse from dropdown
2. Set order date
3. Search and add products
4. Adjust quantities and prices
5. Click "Create Order"

#### Excel Upload
1. Prepare Excel with columns:
   - `product_code` or `product_name`
   - `quantity` or `qty`
2. Click "Choose File" and select Excel
3. System auto-fetches DP from products table
4. Review and adjust if needed
5. Click "Create Order"

### Tracking Orders

#### Status Types
- **Ordered** - No stock received yet
- **Partially Received** - Some products received
- **Fully Received** - All products received
- **Cancelled** - Order cancelled

#### Features
- Search by order number or warehouse
- Filter by status
- Expandable rows showing product details
- Progress bar for receipt percentage
- Pending value tracking

### Recording Receipt

1. Select pending order from dropdown
2. Enter receipt details:
   - Received Type (Courier/Transport/Other)
   - Courier Name (if applicable)
   - Received Date
3. For each product:
   - Enter quantity received (up to pending qty)
   - Or click "Fill Max" for full receipt
4. Click "Save Receipt"

#### Validation
- Cannot receive more than ordered
- Negative quantities blocked
- Missing products handled automatically
- Audit trail logged for each receipt

## Audit Integration

### How It Works
1. When order is created, pending quantities sync to `warehouse_due` table
2. Audit engine reads `warehouse_due` for Physical Stock calculation
3. When stock is received:
   - `dynamic_order_products.quantity_received` updated
   - `dynamic_order_products.quantity_pending` recalculated
   - `warehouse_due` auto-updated via trigger
4. Audit formula remains unchanged

### Formula Impact
```
Physical Stock = Normal Shelf + Unbilled + Staff Usage + Warehouse Due

Warehouse Due = SUM(warehouse_due.quantity WHERE status='pending')
```

### No Formula Changes Required
- Existing audit formula continues to work
- Dynamic orders feed into `warehouse_due` automatically
- Trigger `sync_dynamic_orders_to_warehouse_due()` handles sync

## Excel Template Format

```
product_code | quantity
-------------|----------
P001         | 100
P002         | 50
P003         | 75
```

OR

```
product_name        | qty
--------------------|-----
Parle-G Biscuit     | 100
Britannia Marie    | 50
Good Day Cookies   | 75
```

## Status Flow

```
Ordered (qty_received = 0)
   ↓ (partial receipt)
Partially Received (0 < qty_received < qty_ordered)
   ↓ (complete receipt)
Fully Received (qty_received >= qty_ordered)
```

## Mismatch Handling

### When Mismatch Occurs
- Received quantity ≠ Ordered quantity
- System flags `has_mismatch = true`
- Pending quantity remains in `warehouse_due`
- Manual reconciliation required

### Resolution Options
1. **Accept Difference** - Close order, handle via warehouse due
2. **Partial Receipt** - Continue tracking pending
3. **Cancel Order** - Mark as cancelled

## Key Functions

### Order Number Generation
```sql
generate_dynamic_order_number()
-- Returns: DYN-20260122-0001
```

### Totals Update (Automatic)
```sql
update_dynamic_order_totals()
-- Triggered on product insert/update/delete
-- Recalculates all order totals
```

### Warehouse Due Sync (Automatic)
```sql
sync_dynamic_orders_to_warehouse_due()
-- Triggered on product receipt
-- Updates warehouse_due for audit
```

## Views

### vw_dynamic_orders_detail
Comprehensive order view with:
- Warehouse details
- Receipt information
- Calculated totals
- Progress percentages
- Pending values

## Security (RLS)

All tables have Row Level Security enabled:
- Users can view all orders
- Users can create/update/delete orders
- Receipt logs are insert-only for audit trail

## Troubleshooting

### Order Not Showing in Track Orders
- Check status filter (default: All)
- Refresh the page
- Verify order was saved (check order_number)

### Excel Upload Not Working
- Ensure columns are: `product_code` or `product_name`, `quantity`
- Check product codes exist in products table
- Verify file is .xlsx or .xls format

### Audit Not Reflecting Orders
- Verify `warehouse_due` has entries
- Check `sync_dynamic_orders_to_warehouse_due` trigger
- Run audit sync manually if needed

### Receipt Not Saving
- Ensure received type is selected
- Check at least one product has quantity > 0
- Verify database permissions

## Advanced Features

### Bulk Receipt
Click "Fill Max for All" to receive all pending quantities at once

### Partial Receipts
System allows multiple partial receipts until order is fully received

### Receipt History
View all receipts in `dynamic_order_receipt_logs` table

### Product-Level Mismatch Tracking
Flag individual products for discrepancies

## Integration Points

### With Audit System
- Pending quantities feed `warehouse_due`
- Auto-sync on receipt via trigger
- No manual audit updates needed

### With Products Table
- DP auto-fetched on product selection
- Stock validation available
- Product master data maintained

### With Warehouses
- Warehouse master data managed
- Contact information stored
- Active/inactive tracking

## Performance

### Indexes Created
- Order date, status, warehouse
- Product lookups optimized
- Receipt date queries fast

### Triggers Optimized
- Minimal database calls
- Batch updates where possible
- Efficient recalculation logic

## Next Steps

1. Run migration script
2. Create sample warehouses
3. Test order creation (manual + Excel)
4. Create test order
5. Record partial receipt
6. Verify audit integration
7. Complete full receipt cycle

## Support

For issues:
1. Check browser console for errors
2. Verify database migration ran successfully
3. Check RLS policies if access issues
4. Review trigger logs for sync problems

## Summary

✅ Complete order-to-receipt workflow
✅ Manual and Excel entry
✅ Upload date tracking
✅ Receipt validation
✅ Mismatch flagging
✅ Audit integration (no formula changes)
✅ Enterprise-grade UI
✅ Status tracking
✅ Full audit trail
