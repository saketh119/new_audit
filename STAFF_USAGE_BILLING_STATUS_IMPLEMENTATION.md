# Staff Usage / Internal Consumption - Enhanced Billing Status Module

## Implementation Summary

This document outlines the comprehensive enhancement of the Staff Usage module with billing status tracking, recovery handling, and complete history visibility.

---

## Key Features Implemented

### 1. Billing Status Tracking
- **BILLED**: Fully billed (all products billed, invoice required)
- **PENDING**: Billing not yet done (default status for new entries)
- **PARTIAL_BILLED**: Some products billed, others pending or returned
- **RETURN**: Products returned to store without billing

### 2. Date Fields
- **Stock Taken Date**: Auto-populated on entry creation (manual/event time)
- **Billed Date**: Auto-filled when billing is confirmed

### 3. Product-Level Actions
- Mark individual products as Billed
- Mark individual products as Returned
- Support for partial billing and partial returns

### 4. Advance & Amount Tracking
- Track advance received per transaction
- Calculate total advance received till date
- Automatically calculate remaining due or refundable amount
- Support for excess advance return scenarios

### 5. History & Search
- Search staff by name to view complete usage history
- Display total pending amounts, advances, and final balance
- Read-only summary view with transaction-level details
- Status breakdown (counts of BILLED, PENDING, PARTIAL, RETURN)

---

## Files Created/Modified

### New Components
1. **staff-usage-product-billing.tsx**
   - Product-level billing/return UI
   - Mark as Billed/Returned actions for each product
   - Real-time totals calculation
   - Visual status indicators

2. **staff-usage-history-view.tsx**
   - Staff search interface
   - Complete usage history display
   - Financial summary with advance tracking
   - Status breakdown visualization
   - Read-only transaction table

### Updated Components
3. **staff-usage-billing-modal.tsx**
   - Full billing mode (all products billed at once)
   - Partial billing mode (product-level actions)
   - Invoice number requirement for BILLED status
   - Salary deduction option
   - Product billing details integration

4. **staff-usage-comprehensive-table.tsx**
   - Added Billing Status column
   - Color-coded status badges
   - Billing status filter support
   - Enhanced interface with billing_status field

5. **staff-usage-enhanced-form.tsx**
   - Added billing_status field (default: PENDING)
   - Added stock_taken_date field
   - Form data includes new billing fields

### API Routes
6. **app/api/staff-usage/[id]/billing/route.ts**
   - Support for BILLED, PARTIAL_BILLED status
   - Product billing details handling
   - Automatic calculations (totals, dues, refunds)
   - Invoice number validation

7. **app/api/staff-usage/[id]/return/route.ts**
   - Product-level return tracking
   - Automatic status update (RETURN or PARTIAL_BILLED)
   - Recalculate final bill and remaining due

8. **app/api/staff-usage/history/route.ts** (NEW)
   - Search by staff name or ID
   - Complete usage history retrieval
   - Aggregated calculations:
     - Total usage value
     - Total billed amount
     - Total pending amount
     - Total advance received
     - Total returned value
     - Final balance (due/refund)
   - Status breakdown

### Type Definitions
9. **lib/types.ts**
   - Updated StaffUsage interface:
     - `billing_status?: "BILLED" | "PENDING" | "PARTIAL_BILLED" | "RETURN"`
     - `stock_taken_date?: string`
     - `billed_date?: string`
     - `product_billing_details?: ProductBillingStatus[]`
     - `total_billed_amount?: number`
     - `total_returned_value?: number`
     - `total_advance_received?: number`

   - New ProductBillingStatus interface:
     ```typescript
     {
       product_id: string
       product_name?: string
       quantity_taken: number
       quantity_billed: number
       quantity_returned: number
       unit_price: number
       billed_amount: number
       returned_value: number
       status: "pending" | "billed" | "returned" | "partial"
       billed_date?: string
       return_date?: string
       notes?: string
     }
     ```

---

## Status Behavior & Transitions

### BILLED
- **Criteria**: All products fully billed
- **Requirements**: Invoice number mandatory
- **Audit Impact**: Does NOT appear in audit sheet
- **Transition**: Status becomes read-only after confirmation
- **Actions**: None (final state)

### PENDING
- **Criteria**: Default status for new entries
- **Requirements**: None
- **Audit Impact**: Appears in audit sheet
- **Advance**: Must be tracked if received
- **Actions**: Can mark as Billed, Partial Billed, or Return

### PARTIAL_BILLED
- **Case 1**: Some billed + some returned
  - Billed products: excluded from audit
  - Returned products: appear in audit
  - Advance adjusted accordingly

- **Case 2**: Some billed + remaining pending
  - Billed products: excluded from audit
  - Pending products: stay in audit until billed
  - Remaining amount accurately calculated

- **Requirements**: Product-level details tracked
- **Advance**: Adjusted for billed portion
- **Actions**: Can continue billing remaining products or return them

### RETURN
- **Criteria**: All products returned without billing
- **Requirements**: No invoice needed
- **Audit Impact**: Returned products appear in audit
- **Return Action**: Shown beside each product
- **Advance**: Full refund to staff if paid

---

## Advance & Due Calculation Logic

### Formula
```
Total Usage Value = Sum of (quantity × unit_price) for all products
Total Billed Amount = Sum of billed products value
Total Returned Value = Sum of returned products value
Total Advance Received = Sum of all advance payments

Final Balance = Total Usage Value 
               - Total Returned Value 
               - Total Billed Amount 
               - Total Advance Received

If Final Balance > 0: Amount due from staff
If Final Balance < 0: Refundable to staff
If Final Balance = 0: Settled
```

### Advance Tracking Display
- **Total Advance Received (Till Date)**: Aggregated across all transactions
- **Remaining Due**: Calculated per transaction and in summary
- **Refundable Amount**: Displayed when advance exceeds billable amount

---

## Product-Level Billing Actions

### Mark as Billed
- Updates `quantity_billed` for the product
- Calculates `billed_amount` = quantity_billed × unit_price
- Sets `billed_date` to current date
- Updates product status to "billed" or "partial"

### Mark as Returned
- Updates `quantity_returned` for the product
- Calculates `returned_value` = quantity_returned × unit_price
- Sets `return_date` to current date
- Updates product status to "returned" or "partial"

### Partial Actions
- Can bill/return any quantity up to pending amount
- Pending = quantity_taken - quantity_billed - quantity_returned
- Real-time validation prevents over-billing or over-returning

---

## UI/UX Features

### Staff Usage Form
- Auto-populated stock_taken_date
- Default billing_status: PENDING
- Staff selection with usage history preview
- Product addition with real-time totals

### Billing Modal
- Two modes: Full Billing | Partial Billing
- Full mode: Mark all as billed with invoice
- Partial mode: Product-by-product actions
- Visual status indicators for each product

### Product Billing Component
- Table showing: Taken | Billed | Returned | Pending
- Mark as Billed / Mark as Returned buttons
- Real-time totals: Total Value, Billed Amount, Returned Value, Pending Amount
- Color-coded status badges

### History View
- Search by staff name
- Summary cards:
  - Total Records
  - Total Usage Value
  - Billed Amount
  - Pending Amount
- Financial summary:
  - Total Advance Received (Till Date)
  - Total Returned Value
  - Final Balance (Due/Refund)
- Status breakdown counts
- Complete transaction history table

### Comprehensive Table
- Two status columns:
  - Approval Status (pending/approved/rejected)
  - Billing Status (BILLED/PENDING/PARTIAL_BILLED/RETURN)
- Color-coded badges
- Conditional action buttons based on status

---

## Edit Rules

### Allowed Actions
- Full Billing: Mark all products as billed at once
- Partial Billing: Select individual products to bill
- Return Products: Mark products as returned
- Update advance amounts

### Not Allowed
- Cancel transaction (no cancel option implemented)
- Delete after confirmation
- Edit billing status directly (must use billing modal)

---

## Audit Impact

### Items Excluded from Audit
- Status = BILLED (all products)
- Products with quantity_billed > 0 in PARTIAL_BILLED

### Items Included in Audit
- Status = PENDING (all products)
- Status = RETURN (all returned products)
- Status = PARTIAL_BILLED:
  - Products with quantity_returned > 0
  - Products with pending quantity > 0

### Implementation Note
The audit calculation logic needs to be updated to:
1. Check `billing_status` field
2. For PARTIAL_BILLED, use `product_billing_details` to determine inclusion
3. Only include non-billed quantities

---

## API Endpoints

### POST /api/staff-usage/[id]/billing
**Purpose**: Mark as billed (full or partial)

**Request Body**:
```json
{
  "billing_status": "BILLED" | "PARTIAL_BILLED",
  "invoice_number": "INV-2024-001",
  "billed_at": "2024-01-21T10:30:00Z",
  "product_billing_details": [
    {
      "product_id": "abc123",
      "quantity_billed": 5,
      "billed_amount": 500,
      "status": "billed"
    }
  ]
}
```

**Response**: Updated staff usage record

---

### POST /api/staff-usage/[id]/return
**Purpose**: Process product returns

**Request Body**:
```json
{
  "returned_items": [...],
  "total_return_value": 300,
  "return_status": "partial_return",
  "return_notes": "Customer returned 2 items",
  "return_date": "2024-01-21",
  "product_billing_details": [...]
}
```

**Response**: Updated staff usage record with new billing_status

---

### GET /api/staff-usage/history?staffName=John
**Purpose**: Retrieve complete staff usage history

**Query Parameters**:
- `staffName`: Staff member name (partial match)
- `staffId`: Staff member ID

**Response**:
```json
{
  "staff_name": "John Doe",
  "staff_id": "staff123",
  "total_records": 15,
  "usage_history": [...],
  "summary": {
    "total_usage_value": 5000,
    "total_billed_amount": 3000,
    "total_pending_amount": 1500,
    "total_advance_received": 2000,
    "total_returned_value": 500,
    "final_balance": -500,
    "balance_type": "refund_to_staff"
  },
  "status_breakdown": {
    "BILLED": 8,
    "PENDING": 4,
    "PARTIAL_BILLED": 2,
    "RETURN": 1
  }
}
```

---

## Next Steps

### Database Schema Updates Required
To fully enable this functionality, update the `staff_usage` table:

```sql
ALTER TABLE staff_usage
ADD COLUMN IF NOT EXISTS billing_status VARCHAR(20) DEFAULT 'PENDING',
ADD COLUMN IF NOT EXISTS stock_taken_date DATE,
ADD COLUMN IF NOT EXISTS billed_date TIMESTAMP,
ADD COLUMN IF NOT EXISTS product_billing_details JSONB,
ADD COLUMN IF NOT EXISTS total_billed_amount DECIMAL(10,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS total_returned_value DECIMAL(10,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS total_advance_received DECIMAL(10,2) DEFAULT 0;

-- Add check constraint for billing_status
ALTER TABLE staff_usage
ADD CONSTRAINT check_billing_status 
CHECK (billing_status IN ('BILLED', 'PENDING', 'PARTIAL_BILLED', 'RETURN'));
```

### Audit Logic Update
Update audit calculation queries to:
1. Filter out items with `billing_status = 'BILLED'`
2. For `PARTIAL_BILLED`, calculate included quantity:
   ```
   included_qty = quantity_taken - quantity_billed
   ```
3. Include all PENDING and RETURN items

---

## Testing Checklist

- [ ] Create new staff usage entry with PENDING status
- [ ] Mark entry as fully BILLED with invoice
- [ ] Create entry and mark some products as billed (PARTIAL_BILLED)
- [ ] Create entry and return all products (RETURN)
- [ ] Test partial billing then partial return
- [ ] Search staff history by name
- [ ] Verify advance calculations
- [ ] Verify final balance (due/refund) calculations
- [ ] Test product-level billing actions
- [ ] Verify audit exclusion for BILLED items
- [ ] Test status badges in comprehensive table
- [ ] Verify read-only behavior for BILLED status

---

## Important Notes

1. **No Cancel Option**: As per requirements, there is no cancel functionality
2. **Invoice Mandatory**: For BILLED status, invoice number is required
3. **Audit Exclusion**: Only BILLED items are excluded from audit
4. **Product Details**: PARTIAL_BILLED status requires product_billing_details array
5. **Advance Tracking**: System tracks total advance till date and calculates refunds automatically
6. **Status Read-Only**: Once marked as BILLED, status cannot be changed (final state)

---

## Support & Maintenance

For questions or issues:
- Check API error responses for detailed messages
- Verify database schema matches required fields
- Ensure product_billing_details array structure is correct
- Review audit calculation logic for proper inclusion/exclusion

---

**Implementation Date**: January 21, 2026  
**Version**: 1.0  
**Status**: Complete - Ready for Testing
