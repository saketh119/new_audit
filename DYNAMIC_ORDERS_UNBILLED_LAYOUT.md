# Dynamic Warehouse Orders - Unbilled Stock Style Layout

## Overview
The Dynamic Warehouse Orders module has been redesigned to match the clean, comprehensive table pattern used in Unbilled Stock, providing a unified user experience.

## Page Structure

### Track Orders Page
**Route:** `/dashboard/dynamic-orders-track`

**Layout Pattern:**
```
├── Page Header
│   ├── Back Link → Due Stock
│   └── Create Order Button → /dynamic-orders-track/new
├── Single Card Component
│   └── DynamicOrdersComprehensiveTable
│       ├── Stats Cards (5 cards: Total, Ordered, Partial, Completed, Pending Value)
│       ├── Search & Filter Bar
│       ├── Orders Table (with View & Receive actions)
│       ├── View Order Sheet (expandable details)
│       └── Record Receipt Dialog (stock receipt entry)
```

### Create Order Page
**Route:** `/dashboard/dynamic-orders-track/new`

**Layout Pattern:**
```
├── Page Header
│   └── Back Link → Track Orders
├── Single Card Component
│   └── DynamicOrderForm
│       ├── Warehouse Selection
│       ├── Order Date
│       ├── Product Search (Manual Entry)
│       ├── Excel Upload
│       ├── Order Items Table
│       └── Save Button (redirects to Track page)
```

## Components

### DynamicOrdersComprehensiveTable
**File:** `components/dynamic-orders-comprehensive-table.tsx`

**Features:**
- **Stats Dashboard:** Real-time metrics (Total Orders, Ordered, Partial, Completed, Pending Value)
- **Search:** Filter by order number or warehouse name
- **Status Filter:** All / Ordered / Partial / Completed
- **View Order:** Side sheet with complete order details, products, and progress tracking
- **Receive Stock:** Dialog for recording receipts with validation
- **Auto-refresh:** After receipt entry

**State Management:**
- `searchTerm` - Search query
- `statusFilter` - Status filter value
- `selectedOrder` - Currently viewing/editing order
- `isViewSheetOpen` - View sheet visibility
- `isReceiptDialogOpen` - Receipt dialog visibility
- `receiptValues` - Received quantities per product
- `orderProducts` - Products for selected order

### DynamicOrderForm
**File:** `components/dynamic-order-form.tsx`

**Updates:**
- Added `useRouter` for navigation
- After successful order creation: `router.push("/dashboard/dynamic-orders-track")`
- Removed form reset (not needed as user navigates away)

**Workflow:**
1. Select warehouse
2. Choose order date
3. Add products (manual search or Excel upload)
4. Review totals
5. Save → Auto-redirects to Track Orders page

## User Workflow

### Creating an Order
1. Navigate to Track Orders page
2. Click "Create Order" button
3. Fill in order details
4. Add products via search or Excel
5. Click Save
6. **Automatically redirected to Track Orders page** ✅

### Viewing Order Details
1. From Track Orders page
2. Click "View" button on any order
3. Side sheet opens with:
   - Order information
   - Warehouse details
   - Progress bar (received/total)
   - Product-wise breakdown
   - Status badges per product

### Recording Stock Receipts
1. From Track Orders page
2. Click "Receive" button on pending/partial orders
3. Dialog opens with:
   - Order summary
   - Receipt type (Courier/Transport/Other)
   - Courier name (if applicable)
   - Received date
   - Products with Fill Max buttons
   - Notes field
4. Enter received quantities
5. Save receipt
6. **Table auto-refreshes** with updated status

## Matching Unbilled Stock Pattern

### Similarities
✅ Standalone route (`/dashboard/unbilled-stock` ↔ `/dashboard/dynamic-orders-track`)  
✅ Page header with back button and action button  
✅ Single Card wrapper for main component  
✅ Comprehensive table handling all functionality  
✅ Search and filter bar above table  
✅ Stats cards at the top  
✅ View details in side Sheet  
✅ Update/Edit actions in Dialog  
✅ Auto-refresh after mutations  
✅ Clean, focused layout

### Key Differences
- Unbilled Stock: View → Update → Return flow
- Dynamic Orders: View → Receive flow
- Dynamic Orders has separate Create Order page
- Dynamic Orders tracks warehouse-specific data

## Database Schema

### Tables
- `warehouses` - Warehouse master data
- `dynamic_warehouse_orders` - Order headers
- `dynamic_order_products` - Order line items
- `dynamic_order_receipt_logs` - Receipt tracking

### Views
- `vw_dynamic_orders_detail` - Denormalized order data with calculated fields

### Triggers
- Auto-generate order numbers (DYN-YYYYMMDD-XXXX)
- Auto-update order totals on product changes
- Auto-sync pending quantities to warehouse_due for audit

## Testing Checklist

### Before Testing
- [ ] Resume Supabase project (https://supabase.com/dashboard/project/mbhapyuppcgsvhfmdhjw)
- [ ] Run migration: `035_dynamic_warehouse_orders.sql`
- [ ] Verify warehouses table has data

### Create Order Flow
- [ ] Navigate to `/dashboard/dynamic-orders-track`
- [ ] Click "Create Order" button
- [ ] Select warehouse from dropdown
- [ ] Add products via search
- [ ] Upload Excel file (product_code, product_name, quantity)
- [ ] Verify DP auto-fetch from products table
- [ ] Check total quantity and amount calculations
- [ ] Click Save
- [ ] Verify redirect to Track Orders page
- [ ] Verify new order appears in table

### Track Orders Flow
- [ ] Verify stats cards show correct counts
- [ ] Search by order number works
- [ ] Search by warehouse name works
- [ ] Status filter works (All/Ordered/Partial/Completed)
- [ ] Click View - side sheet opens with details
- [ ] Verify product-wise breakdown
- [ ] Verify progress bar accuracy

### Receive Stock Flow
- [ ] Click "Receive" on pending order
- [ ] Select receipt type
- [ ] Enter courier name (if Courier selected)
- [ ] Click "Fill Max" for single product - fills pending quantity
- [ ] Click "Fill Max All" - fills all products
- [ ] Manually adjust quantities
- [ ] Add notes
- [ ] Click Save Receipt
- [ ] Verify order status updates (Ordered → Partial or Completed)
- [ ] Verify table refreshes automatically
- [ ] Verify warehouse_due table synced (for audit)

## Navigation

### Access Points
1. **From Due Stock page:** Click "Track Dynamic Orders" tab (old integration)
2. **Direct route:** `/dashboard/dynamic-orders-track`
3. **From sidebar:** (Add link to main navigation menu)

### Recommended Sidebar Entry
```typescript
{
  icon: Truck,
  label: "Dynamic Orders",
  href: "/dashboard/dynamic-orders-track"
}
```

## Troubleshooting

### Common Issues

**Orders not loading**
- Check Supabase project is resumed
- Verify migration ran successfully
- Check browser console for RLS policy errors

**Create Order button does nothing**
- Check route exists: `/dashboard/dynamic-orders-track/new/page.tsx`
- Verify Next.js dev server restarted after file creation

**Product search not working**
- Verify products table has data
- Check DP column has values
- Check Supabase connection

**Receipt not saving**
- Verify at least one product has received quantity > 0
- If Courier selected, check courier name is entered
- Check browser console for validation errors

## Files Created/Modified

### New Files
1. `app/dashboard/dynamic-orders-track/page.tsx` - Track Orders page
2. `app/dashboard/dynamic-orders-track/new/page.tsx` - Create Order page
3. `components/dynamic-orders-comprehensive-table.tsx` - Main table component

### Modified Files
1. `components/dynamic-order-form.tsx` - Added router navigation

### Unchanged (Still Valid)
1. `scripts/035_dynamic_warehouse_orders.sql` - Database migration
2. `components/dynamic-order-receipt-form.tsx` - (Now integrated in comprehensive table)
3. `components/dynamic-orders-tracking-table.tsx` - (Replaced by comprehensive table)

## Next Steps

1. **Run Migration:** Execute `035_dynamic_warehouse_orders.sql` in Supabase
2. **Add Navigation:** Add link to sidebar menu
3. **Test End-to-End:** Follow testing checklist
4. **Optional:** Remove old integration from Due Stock page if no longer needed
5. **Documentation:** Update user guide with new workflow

## Comparison with Old Layout

### Old Layout (Due Stock Page Integration)
```
Due Stock Page
└── Track Dynamic Orders Tab
    ├── Create Warehouse Order Card
    ├── Track Orders Card
    └── Record Stock Receipt Card
```

### New Layout (Standalone Pages)
```
/dashboard/dynamic-orders-track
└── Track Orders Page
    └── Single Card with Comprehensive Table
        └── All functionality integrated

/dashboard/dynamic-orders-track/new
└── Create Order Page
    └── Single Card with Order Form
```

**Advantages of New Layout:**
- Cleaner, focused interface
- Consistent with Unbilled Stock design
- Better mobile responsiveness
- Easier to maintain and extend
- Dedicated routes for bookmarking
- Reduced cognitive load (one card per view)
