# Unbilled Stock Billing & Payment Enhancement

## Overview
This document outlines the new features and workflow for managing unbilled stock records with advanced billing and payment tracking capabilities.

## Key Features Implemented

### 1. Invoice Number Capture on Billing
When marking an unbilled stock record as billed, users are prompted to enter an invoice number to confirm the transaction. This creates an audit trail and links the unbilled record to the billing system.

**Workflow:**
- User clicks "Bill" button on a pending unbilled stock record
- Invoice Number Dialog appears
- User enters invoice number (e.g., INV-2026-001234)
- Record is marked as "closed" with invoice reference saved in `billing_reference` field
- Settlement status automatically updates to "fully_settled"

### 2. Detailed Billed Record View
A comprehensive view dialog for billed/closed records displays:
- Customer and transaction details
- Product information with quantity and unit prices
- Payment summary showing:
  - Total Value
  - Amount Previously Paid
  - Remaining Due Amount
  - Payment Mode
  - Settlement Status

### 3. Payment Update Dialog
Allows users to record additional payments after initial billing:
- Shows previously paid advance amount
- Accepts current payment amount
- Automatically calculates:
  - Total amount paid
  - Remaining due amount
- When total paid = total value:
  - Status changes to "closed"
  - Settlement status changes to "fully_settled"
  - Record is removed from advance payments dashboard

### 4. Advanced Payments Dashboard Filtering
The "Advance & Partial Payments" dashboard now shows only records with incomplete payments:
- Displays only records where `due_amount > 0`
- Filters for statuses: `pending` or `billed`
- Excludes fully settled/closed records

## Database Schema Updates

### New Status Values
```typescript
status: "pending" | "billed" | "closed" | "cancelled"
```

- **pending**: Unbilled stock awaiting billing
- **billed**: Record is billed but payment is incomplete (has due_amount > 0)
- **closed**: Fully settled - either fully paid or marked as closed via invoice
- **cancelled**: Item was returned or transaction cancelled

### Key Columns
- `billing_reference`: Invoice number when marked as billed
- `amount_paid`: Total amount paid by customer
- `due_amount`: Outstanding balance
- `settlement_status`: Tracks payment settlement stage
  - `pending`: No payment received
  - `partial_settled`: Some payment received
  - `fully_settled`: Complete payment or status closed
- `settlement_date`: When record was fully settled

## User Workflows

### Workflow 1: Direct Billing (Full Payment)
1. Record arrives as pending unbilled stock
2. User clicks "Bill" button
3. Enters invoice number
4. Status → "closed", Settlement → "fully_settled"
5. Record disappears from advance payments dashboard

### Workflow 2: Partial Payment on Billing
1. Record is pending
2. User clicks "Edit / Partial Billing" (Edit button)
3. Enters advance payment amount received
4. Saves record with:
   - `amount_paid`: Advance amount
   - `due_amount`: Remaining balance
   - `settlement_status`: "partial_settled"
5. User can later "Bill" the record with invoice number
6. Status → "billed", remains in dashboard since due_amount > 0

### Workflow 3: Additional Payment on Billed Record
1. Record already marked as "billed" with outstanding due amount
2. User clicks "View" button (Eye icon)
3. Opens detailed view showing payment info
4. User clicks "Update Payment" button
5. Enters additional payment amount
6. System calculates new due amount
7. If fully paid: Status → "closed", removed from dashboard
8. Otherwise: Stays "billed" with updated due amount

## API Changes

### GET /api/partial-payments

**New Filter:**
- Only returns records where `due_amount > 0`
- Filters for `status IN ('pending', 'billed')`
- Excludes fully settled records

**Response Structure:**
```typescript
{
  data: {
    unbilled_payments: [
      {
        id: string
        customer_name: string
        amount_paid: number
        due_amount: number
        status: "pending" | "billed"
        settlement_status: "pending" | "partial_settled"
        ...
      }
    ]
    totals: {
      unbilled_total: number
      // ... other totals
    }
  }
}
```

## UI Components

### New Components Created

#### 1. `InvoiceNumberDialog`
- Prompts for invoice number input
- Validates non-empty invoice number
- Updates record status to "closed"
- Location: `components/invoice-number-dialog.tsx`

#### 2. `PaymentUpdateDialog`
- Shows payment summary cards
- Accepts payment amount input
- Displays projected totals
- Location: `components/payment-update-dialog.tsx`

#### 3. `BilledRecordViewDialog`
- Tabbed interface (Products & Payment)
- Displays full record details
- Shows payment status and settlement info
- Includes "Update Payment" button for incomplete payments
- Location: `components/billed-record-view-dialog.tsx`

### Modified Components

#### `UnbilledStockTable`
- Updated status filter to show "Billed / Closed" and "Closed" options
- Changed action buttons for pending records:
  - Bill button now opens invoice dialog instead of direct update
  - View button for closed records opens detailed view
- Integrated new dialogs

## Database Migration

**File:** `scripts/027_unbilled_stock_status_enhancement.sql`

Creates:
- Updated constraint for status column to include "closed"
- New indexes for performance:
  - `idx_unbilled_billing_reference`
  - `idx_unbilled_settlement_due`
  - `idx_unbilled_incomplete_payments`
- Trigger function for automatic settlement status updates
- View: `incomplete_advance_payments` for dashboard filtering

## Testing Checklist

- [ ] Mark pending record as billed with invoice number
- [ ] Verify status changes to "closed"
- [ ] View closed record details
- [ ] Update payment on closed record with outstanding balance
- [ ] Verify record disappears from dashboard when fully paid
- [ ] Check advance payments dashboard shows only incomplete records
- [ ] Verify payment calculations are accurate
- [ ] Test with different payment modes (cash, UPI, etc.)
- [ ] Verify invoice number uniqueness (if needed)

## Future Enhancements

1. **Batch Operations**: Mark multiple records as billed at once
2. **Payment Reversal**: Undo payments for corrections
3. **Partial Returns**: Track returned quantities vs. billed quantities
4. **PDF Invoice**: Generate invoices from billing reference
5. **Payment Reminders**: Automated notifications for overdue payments
6. **Refunds**: Handle refunds when items are returned
