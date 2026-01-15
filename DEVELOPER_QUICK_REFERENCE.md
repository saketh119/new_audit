# Developer Quick Reference - Unbilled Billing System

## File Locations

### New Components (3 files)
```
components/
├── invoice-number-dialog.tsx          # Invoice capture on billing
├── payment-update-dialog.tsx           # Payment recording dialog
└── billed-record-view-dialog.tsx       # Record detail view
```

### Modified Files (3 files)
```
components/
├── unbilled-stock-table.tsx            # Main table component

app/
└── api/
    └── partial-payments/
        └── route.ts                    # Filtering for incomplete payments

lib/
└── types.ts                            # Updated UnbilledStock type
```

### Database Migration (1 file)
```
scripts/
└── 027_unbilled_stock_status_enhancement.sql    # Schema updates
```

### Documentation (5 files)
```
Root/
├── UNBILLED_BILLING_PAYMENT_ENHANCEMENT.md      # Feature details
├── IMPLEMENTATION_UNBILLED_BILLING_SUMMARY.md   # Technical summary
├── IMPLEMENTATION_CHECKLIST.md                  # Deployment checklist
├── UNBILLED_BILLING_USER_GUIDE.md              # User documentation
└── ARCHITECTURE_DIAGRAMS.md                     # System diagrams
```

---

## Key Type Definitions

### UnbilledStock Type
```typescript
interface UnbilledStock {
  id: string
  status: "pending" | "billed" | "closed" | "cancelled"
  amount_paid?: number
  due_amount?: number
  billing_reference?: string
  settlement_status?: "pending" | "partial_settled" | "fully_settled"
  // ... other fields
}
```

### Component Props

#### InvoiceNumberDialog
```typescript
interface InvoiceNumberDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (invoiceNumber: string) => Promise<void>
  recordId: string
  customerName: string
}
```

#### PaymentUpdateDialog
```typescript
interface PaymentUpdateDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (previousPaid: number, currentPayment: number) => Promise<void>
  totalValue: number
  amountPaid: number
  dueAmount: number
}
```

#### BilledRecordViewDialog
```typescript
interface BilledRecordViewDialogProps {
  isOpen: boolean
  onClose: () => void
  record: UnbilledStock | null
  onUpdate?: () => void
}
```

---

## Common Code Patterns

### Pattern 1: Mark as Billed
```typescript
const { error } = await supabase
  .from("unbilled_stock")
  .update({
    status: "closed",
    billing_reference: invoiceNumber,
    settlement_status: "fully_settled",
    settlement_date: new Date().toISOString(),
  })
  .eq("id", recordId)
```

### Pattern 2: Update Payment
```typescript
const newAmountPaid = previousPaid + currentPayment
const newDueAmount = Math.max(0, totalValue - newAmountPaid)
const isFullyPaid = newDueAmount === 0

const { error } = await supabase
  .from("unbilled_stock")
  .update({
    amount_paid: newAmountPaid,
    due_amount: newDueAmount,
    settlement_status: isFullyPaid ? "fully_settled" : "partial_settled",
    settlement_date: isFullyPaid ? new Date().toISOString() : null,
    status: isFullyPaid ? "closed" : "billed",
    updated_at: new Date().toISOString(),
  })
  .eq("id", recordId)
```

### Pattern 3: Filter Incomplete Payments (API)
```typescript
const { data: payments } = await supabase
  .from("unbilled_stock")
  .select("id, customer_name, amount_paid, due_amount, ...")
  .gt("due_amount", 0)  // Only where balance is due
  .order("created_at", { ascending: false })
```

---

## State Management in UnbilledStockTable

### State Variables
```typescript
const [invoiceDialogOpen, setInvoiceDialogOpen] = useState(false)
const [recordToBill, setRecordToBill] = useState<UnbilledStock | null>(null)
const [billedRecordView, setBilledRecordView] = useState<UnbilledStock | null>(null)
```

### Key Functions
```typescript
// Open invoice dialog on bill click
const handleBillClick = (record) => {
  setRecordToBill(record)
  setInvoiceDialogOpen(true)
}

// Process billing with invoice number
const handleMarkBilled = async (invoiceNumber) => {
  // ... update database
  router.refresh()
}

// Show detailed view for billed record
const setBilledRecordView = (record) => {
  // Opens BilledRecordViewDialog
}
```

---

## Dialog Flow

### Invoice Number Dialog
```
User clicks "Bill" button (PENDING record)
    ↓
handleBillClick() sets recordToBill + opens dialog
    ↓
User enters invoice number & clicks "Confirm"
    ↓
handleMarkBilled() updates database
    ↓
router.refresh() reloads page
    ↓
Dialog closes, recordToBill reset
```

### Billed Record View Dialog
```
User clicks "View" button (BILLED/CLOSED record)
    ↓
setBilledRecordView() opens dialog
    ↓
Shows two tabs: Products | Payment
    ↓
If due_amount > 0, show "Update Payment" button
    ↓
Clicking button opens PaymentUpdateDialog
    ↓
On confirm, updates database
    ↓
localRecord state updates
    ↓
onUpdate callback refreshes parent
```

---

## Debugging Tips

### Check Invoice Dialog
```typescript
// Verify dialog opens
console.log("invoiceDialogOpen:", invoiceDialogOpen)
console.log("recordToBill:", recordToBill?.customer_name)

// Check invoice number validation
if (!invoiceNumber.trim()) {
  setError("Please enter an invoice number")
  return
}
```

### Check Payment Updates
```typescript
// Verify calculations
console.log("previousPaid:", amountPaid)
console.log("currentPayment:", currentPayment)
console.log("newTotal:", amountPaid + currentPayment)
console.log("newDue:", totalValue - (amountPaid + currentPayment))
console.log("isFullyPaid:", newDueAmount === 0)
```

### Check API Filtering
```typescript
// Verify filter is working
// Open DevTools → Network → partial-payments
// Check response only includes records with due_amount > 0

// In browser console:
fetch('/api/partial-payments')
  .then(r => r.json())
  .then(d => console.log(d.data.unbilled_payments))
  // All records should have due_amount > 0
```

### Check Database
```sql
-- Verify record updates
SELECT id, status, billing_reference, amount_paid, due_amount, settlement_status
FROM unbilled_stock
WHERE id = 'record-id';

-- Check incomplete payments for dashboard
SELECT * FROM unbilled_stock
WHERE due_amount > 0
AND status IN ('pending', 'billed');

-- Find by invoice number
SELECT * FROM unbilled_stock
WHERE billing_reference = 'INV-2026-001234';
```

---

## Testing Scenarios

### Test 1: Invoice Number Validation
```typescript
// Click Bill on PENDING record
// Try to confirm without entering invoice number
// Should show: "Please enter an invoice number"
// Try entering "INV-001"
// Should work and mark as closed
```

### Test 2: Payment Calculation
```typescript
// Create record with amount_paid=1000, due_amount=4000
// Click View → Update Payment
// Enter 2000
// Should show: Remaining = 2000 (not fully paid)
// Click Update → Status stays BILLED, record stays in dashboard

// Click Update Payment again
// Enter 2000
// Should show: Remaining = 0 (fully paid)
// Click Update → Status changes to CLOSED, record removed from dashboard
```

### Test 3: Dashboard Filtering
```typescript
// Create multiple records:
// - Record A: PENDING, amount_paid=0, due=1000 → NOT in dashboard
// - Record B: PENDING, amount_paid=500, due=500 → IN dashboard
// - Record C: BILLED, amount_paid=2000, due=3000 → IN dashboard
// - Record D: CLOSED, amount_paid=5000, due=0 → NOT in dashboard

// Dashboard should only show B and C
```

---

## Common Issues & Solutions

### Issue: Dialog doesn't open
**Solution:**
```typescript
// Check state is being set
console.log("recordToBill:", recordToBill)
console.log("invoiceDialogOpen:", invoiceDialogOpen)

// Verify component is rendered
// <InvoiceNumberDialog
//   isOpen={invoiceDialogOpen}
//   ...
// />
```

### Issue: Record doesn't update
**Solution:**
```typescript
// Check Supabase error
const { error } = await supabase.from("unbilled_stock").update(...)
if (error) {
  console.error("Supabase error:", error)
  throw error
}

// Verify row-level security (RLS) policies
// Check user has authenticated permission
```

### Issue: Dashboard still shows record after payment
**Solution:**
```typescript
// Verify due_amount is 0
SELECT due_amount FROM unbilled_stock WHERE id = 'record-id'

// May need to refresh API response
// Check API filter: .gt("due_amount", 0)

// Try clearing browser cache and reloading
```

### Issue: Wrong calculation on payment update
**Solution:**
```typescript
// Verify calculation logic
const newDue = totalValue - (amountPaid + currentPayment)

// Check for floating point errors
// Use proper number conversion
const newDue = Math.max(0, totalValue - (amountPaid + currentPayment))

// Round to 2 decimal places for currency
Math.round(newDue * 100) / 100
```

---

## Performance Considerations

### Database Indexes
```sql
-- These indexes are created by migration:
idx_unbilled_billing_reference
idx_unbilled_settlement_due
idx_unbilled_incomplete_payments

-- Use for queries filtering by:
-- - billing_reference (invoice lookup)
-- - settlement_status + due_amount (dashboard)
-- - status + due_amount (incomplete payments)
```

### Component Optimization
```typescript
// UnbilledStockTable uses useMemo for filtering
const filtered = useMemo(() => {
  // This only recalculates when data, search, or statusFilter changes
}, [data, search, statusFilter])

// Dialogs are only rendered when needed
{invoiceDialogOpen && <InvoiceNumberDialog ... />}
```

### API Optimization
```typescript
// Partial payments endpoint filters before returning
// - Single query for incomplete payments
// - Uses index for fast lookup
// - Only returns needed fields

// Result: Dashboard loads quickly even with many records
```

---

## Future Enhancement Points

1. **Batch Operations**
   - Location: UnbilledStockTable
   - Checkbox selection for multiple records
   - Batch bill action

2. **Payment History**
   - New table: unbilled_settlement_history
   - Show timeline of all payments
   - Component: PaymentHistoryDialog

3. **PDF Invoices**
   - Use billing_reference to generate PDF
   - Download from record view

4. **Return Management**
   - Track returned quantity separately
   - Adjust value for partial returns
   - New field: returned_quantity

5. **Refunds**
   - Negative payment entries
   - Track in settlement_history
   - Auto-recalculate due amount

---

## Useful References

- Supabase Docs: https://supabase.com/docs
- React Hooks: https://react.dev/reference/react
- TypeScript Handbook: https://www.typescriptlang.org/docs/
- Next.js: https://nextjs.org/docs

---

**Last Updated:** January 15, 2026
**Version:** 1.0
**Status:** Ready for Production
