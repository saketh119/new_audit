# Unbilled Stock Billing & Payment - Visual Architecture

## System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                    UNBILLED STOCK SYSTEM                        │
└─────────────────────────────────────────────────────────────────┘

                          ┌──────────────────────┐
                          │  Unbilled Stock Page │
                          │  /unbilled-stock     │
                          └──────────┬───────────┘
                                     │
                ┌────────────────────┼────────────────────┐
                │                    │                    │
        ┌───────▼──────────┐  ┌──────▼──────────┐  ┌─────▼─────────┐
        │ UnbilledStock    │  │  EditBilling    │  │ InvoiceNumber │
        │ Table Component  │  │ Dialog (exists) │  │ Dialog (new)  │
        └───────┬──────────┘  └──────┬──────────┘  └─────┬─────────┘
                │                    │                    │
                │                    └────────────────────┤
                │                                         │
        ┌───────▼──────────────────────────────────────────┴────┐
        │           Database: unbilled_stock                    │
        │  ┌─────────────────────────────────────────────────┐  │
        │  │ id                                              │  │
        │  │ status: pending|billed|closed|cancelled         │  │
        │  │ customer_name, customer_id, customer_mobile     │  │
        │  │ amount_paid, due_amount, total_value            │  │
        │  │ billing_reference (invoice number)              │  │
        │  │ settlement_status: pending|partial|fully_settled│  │
        │  │ settlement_date, payment_mode, notes            │  │
        │  └─────────────────────────────────────────────────┘  │
        └─────────────────────────────────────────────────────────┘
                │                    │                    │
                │                    │                    │
        ┌───────▼──────────┐  ┌──────▼──────────┐  ┌─────▼──────────────┐
        │ View "pending"   │  │View "billed"   │  │ View "closed"      │
        │ records with     │  │records with    │  │ records (read-only)│
        │ actions          │  │Payment Update  │  │                    │
        └────────┬─────────┘  └──────┬─────────┘  └────────────────────┘
                 │                   │
                 │        ┌──────────▼──────────┐
                 │        │  Billed Record      │
                 │        │  View Dialog (new)  │
                 │        └──────────┬──────────┘
                 │                   │
                 │        ┌──────────▼──────────┐
                 │        │  Payment Update     │
                 │        │  Dialog (new)       │
                 │        └──────────┬──────────┘
                 │                   │
                 └───────────────────┴──────────────┐
                                                    │
                                    ┌───────────────▼─────────────┐
                                    │ Advance & Partial Payments  │
                                    │ Dashboard (filtered)        │
                                    │ /api/partial-payments       │
                                    └─────────────────────────────┘
```

---

## Data Flow Diagram

### Flow 1: Mark as Billed (Full Payment)

```
User Action           Component                  Database              Dashboard
    │                    │                          │                      │
    ├─ Click "Bill"──────> InvoiceNumberDialog     │                      │
    │  (on PENDING)       │                        │                      │
    │                     │ (user enters           │                      │
    │                     │  invoice number)       │                      │
    │                     │                        │                      │
    ├─ "Confirm Billing"──> Update unbilled_stock  │                      │
    │                     │ status='closed'        │                      │
    │                     │ billing_reference=INV  │                      │
    │                     │ settlement='fully'     │                      │
    │                     │                        ├─ Refresh API         │
    │                     │                        │  query                │
    │                     │                        │                      │
    │                     │                        │  (due_amount=0)       │
    │                     │                        │  → NOT SHOWN          │
    │                     │                        │                      │
    └─ Page Refreshes ────────────────────────────────────────────> ✓ Removed
```

### Flow 2: Record Additional Payment After Billing

```
User Action           Component                  Database              Dashboard
    │                    │                          │                      │
    ├─ Click "View"──────> BilledRecordViewDialog  │                      │
    │  (on BILLED)        │ (shows Payment tab)    │                      │
    │                     │                        │                      │
    ├─ "Update Payment"──> PaymentUpdateDialog     │                      │
    │                     │ (shows breakdown of    │                      │
    │                     │  prev_paid, current,   │                      │
    │                     │  projected_due)        │                      │
    │                     │                        │                      │
    │ (enters amount) ────> Validates:             │                      │
    │                     │ - Not negative ✓       │                      │
    │                     │ - Not exceeding due ✓  │                      │
    │                     │                        │                      │
    │ "Update Payment"────> Update unbilled_stock  │                      │
    │                     │ amount_paid += input   │                      │
    │                     │ due_amount -= input    │                      │
    │                     │                        │                      │
    │                     │  IF due_amount = 0:    │                      │
    │                     │    status='closed'     │                      │
    │                     │    settlement='fully'  │                      │
    │                     │                        │                      │
    │                     │  ELSE: Keep status    │                      │
    │                     │    'billed'            │                      │
    │                     │                        │                      │
    │                     │                        ├─ Refresh API         │
    │                     │                        │  IF due_amount=0,     │
    │                     │                        │  → NOT SHOWN          │
    │                     │                        │  ELSE → UPDATED       │
    │                     │                        │                      │
    └─ Page Refreshes ────────────────────────────────────────────> ✓ Updated
                                                                   or Removed
```

---

## Component Interaction Diagram

```
UnbilledStockTable
│
├─ State Management
│  ├─ search (string)
│  ├─ statusFilter (all|pending|billed|closed|cancelled)
│  ├─ loading (string | null)
│  ├─ invoiceDialogOpen (boolean)
│  ├─ recordToBill (record | null)
│  └─ billedRecordView (record | null)
│
├─ Table Display
│  ├─ Filter by status & search
│  ├─ Display status with color coding
│  └─ Show appropriate action buttons
│      ├─ For PENDING: Edit, Bill, Return
│      └─ For BILLED/CLOSED: View
│
├─ Dialog: InvoiceNumberDialog
│  ├─ Props: isOpen, onClose, onConfirm, recordId, customerName
│  ├─ State: invoiceNumber, loading, error
│  ├─ Behavior:
│  │  ├─ Show customer confirmation
│  │  ├─ Validate invoice input
│  │  └─ Call handleMarkBilled on confirm
│  └─ Result: Record status → closed
│
├─ Dialog: BilledRecordViewDialog
│  ├─ Props: isOpen, onClose, record, onUpdate
│  ├─ Tabs: Products | Payment
│  ├─ Behavior:
│  │  ├─ Show record details
│  │  ├─ Display payment summary
│  │  └─ If due_amount > 0: show Update Payment button
│  └─ Opens: PaymentUpdateDialog
│      ├─ Props: isOpen, onClose, onConfirm, totalValue, amountPaid, dueAmount
│      ├─ Behavior:
│      │  ├─ Show payment breakdown
│      │  ├─ Calculate projections in real-time
│      │  ├─ Validate payment amount
│      │  └─ Call handlePaymentUpdate on confirm
│      └─ Result: Record updated, possibly closed
│
└─ API Integration
   ├─ /api/partial-payments
   │  ├─ Filter: due_amount > 0
   │  ├─ Returns: incomplete payments only
   │  └─ Dashboard: Auto-hides paid records
   └─ Supabase Client
      ├─ UPDATE unbilled_stock
      │  ├─ When: Bill button clicked
      │  ├─ Fields: status, billing_reference, settlement_status
      │  └─ When: Payment updated
      │     └─ Fields: amount_paid, due_amount, settlement_status, status
      └─ router.refresh()
         └─ Reloads data after changes
```

---

## Status Transition Diagram

```
                ┌──────────────┐
                │   PENDING    │
                │ (No invoice) │
                └──────┬───────┘
                       │
         ┌─────────────┼─────────────┐
         │             │             │
    "Bill"         "Edit"        "Return"
    Click        Click           Click
         │             │             │
         │             ▼             ▼
         │       Record              ┌────────────┐
         │     Advance               │ CANCELLED  │
         │     Payment               │(returned)  │
         │             │             └────────────┘
         │       ┌─────▼─────┐
         │       │ PENDING   │
         │       │(advance   │
         │       │recorded)  │
         │       └─────┬─────┘
         │             │
         │        "Bill"
         │        Click
         │             │
         ▼             ▼
    ┌────────────┐ ┌──────────────┐
    │  CLOSED    │ │  BILLED      │
    │(no balance)│ │(balance due) │
    │            │ │              │
    │ Settlement:│ │ Settlement:  │
    │ fully_     │ │ partial_     │
    │ settled    │ │ settled      │
    │            │ └──────┬───────┘
    └────────────┘        │
                          │
                     "Update
                     Payment"
                          │
                     ┌────▼─────┐
                     │ Paid all? │
                     └────┬─────┘
                          │
              ┌───────────┴───────────┐
              │                       │
             YES                     NO
              │                       │
              ▼                       │
         ┌────────────┐              │
         │  CLOSED    │              │
         │(fully paid)│              │
         │            │              │
         │ Settlement:│              │
         │ fully_     │              │
         │ settled    │              │
         └────────────┘              │
                                     │
                    ┌────────────────▼─┐
                    │  BILLED          │
                    │(still due)       │
                    │                  │
                    │ Settlement:      │
                    │ partial_settled  │
                    │                  │
                    │(awaiting         │
                    │payment)          │
                    └──────────────────┘

Legend:
─────  Status transition
[Box]  Status state
```

---

## Database Query Patterns

### Pattern 1: Get Incomplete Payments (Dashboard)
```sql
SELECT * FROM unbilled_stock
WHERE due_amount > 0
  AND status IN ('pending', 'billed')
ORDER BY created_at DESC;
```

### Pattern 2: Get Payment History for Record
```sql
SELECT * FROM unbilled_settlement_history
WHERE unbilled_stock_id = 'record-id'
ORDER BY settlement_date DESC;
```

### Pattern 3: Find by Invoice Reference
```sql
SELECT * FROM unbilled_stock
WHERE billing_reference = 'INV-2026-001234';
```

### Pattern 4: Customer Outstanding Summary
```sql
SELECT 
  customer_name,
  SUM(amount_paid) as total_paid,
  SUM(due_amount) as total_due,
  COUNT(*) as record_count
FROM unbilled_stock
WHERE due_amount > 0 
  AND status IN ('pending', 'billed')
GROUP BY customer_name;
```

---

## Event Flow Timeline

### Event Sequence: Complete Billing Workflow

```
Time    Event                              State Changes
────    ─────                              ──────────────
T0      Record Created                     PENDING
        customer pays ₹1000                amount_paid = 1000
        due_amount = 4000                  due_amount = 4000

T1      User clicks "Bill"                 InvoiceNumberDialog opens
        
T2      User enters "INV-001"              
        Clicks "Confirm Billing"           
                                          status: pending → billed
                                          billing_reference: INV-001
                                          settlement: pending → partial_settled

T3      Record shows in BILLED status      
        Shows in Dashboard (due > 0)       

T4      Customer pays ₹3000                
        User clicks "View"                BilledRecordViewDialog opens

T5      Clicks "Update Payment"            PaymentUpdateDialog opens
        Enters ₹3000                      
        Clicks "Update Payment"            amount_paid: 1000 → 4000
                                          due_amount: 4000 → 1000

T6      Still BILLED with due_amount=1000  Still in Dashboard

T7      Customer pays final ₹1000          
        User clicks "Update Payment"      
        Enters ₹1000                      amount_paid: 4000 → 5000
                                          due_amount: 1000 → 0

T8      Auto-closed to CLOSED status       status: billed → closed
                                          settlement: partial → fully_settled

T9      Page refreshes                     REMOVED from Dashboard
        Record appears as read-only in history view
```

---

## Error Handling Flow

```
User Action
    │
    ▼
Input Validation
    │
    ├─ NO VALIDATION ERROR
    │  └─ Process request
    │     │
    │     ├─ Database success → Update UI
    │     └─ Database error → Show error message
    │
    └─ VALIDATION ERROR (e.g., empty invoice, negative amount)
       └─ Show inline error message
          │
          └─ User corrects and retries
             └─ Back to validation
```

**Examples:**
- Invoice number empty: "Please enter an invoice number"
- Payment exceeds due: "Payment exceeds total value"
- Database error: "Error updating payment" + console log
- Network error: "Failed to fetch partial payments"

---

**Diagrams Created:** January 15, 2026
**For Questions:** Review user guide and documentation files
