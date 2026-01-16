# Staff Usage Salary Deduction Tracking Implementation

## Overview
This implementation adds a complete system for tracking staff usage deductions and automatically settling them during monthly salary processing.

## Key Features

### 1. **Deduction Tracking**
- When a staff usage is marked as "Deduct from Salary", a deduction record is created
- Deductions are linked to both the staff member and the staff usage record
- Each deduction tracks amount, date, and settlement status

### 2. **Salary Processing Integration**
- Pending deductions automatically appear in the salary processing form
- Deductions are auto-selected by default for convenience
- Staff can toggle individual deductions on/off before processing
- Total deductions are clearly shown in the salary calculation summary

### 3. **Settlement Workflow**
- When salary is processed, selected deductions are marked as "settled"
- Each settlement records which salary transaction it was included in
- Settlement date and processing user are tracked for audit purposes

## Database Changes

### New Table: `staff_usage_deductions`

```sql
CREATE TABLE public.staff_usage_deductions (
  id UUID PRIMARY KEY,
  staff_id UUID REFERENCES staff(id),
  staff_usage_id UUID REFERENCES staff_usage(id),
  deduction_amount DECIMAL(10, 2),
  deduction_date DATE,
  status TEXT CHECK (status IN ('pending', 'settled', 'cancelled')),
  settled_in_salary_transaction_id UUID REFERENCES salary_transactions(id),
  settled_date DATE,
  settled_by UUID REFERENCES auth.users(id),
  settlement_notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
);
```

### Indexes
- `idx_staff_usage_deductions_staff` - For quick staff lookups
- `idx_staff_usage_deductions_status` - For filtering by status
- `idx_staff_usage_deductions_staff_status` - Combined index for efficient queries
- `idx_staff_usage_deductions_date` - For date-based reports

### View: `staff_pending_deductions`
A convenience view showing all pending deductions with staff and product details.

## Code Changes

### 1. **API Route: `/api/staff-usage/[id]/billing`**
**File:** `app/api/staff-usage/[id]/billing/route.ts`

**Enhancement:**
- When billing_status is "deducted", creates a deduction record
- Extracts final_bill_amount or total_value as deduction amount
- Links deduction to staff_id and staff_usage_id

```typescript
if (billing_status === "deducted" && staffUsage.staff_id) {
  const deductionAmount = staffUsage.final_bill_amount || staffUsage.total_value || 0
  
  await supabase.from("staff_usage_deductions").insert({
    staff_id: staffUsage.staff_id,
    staff_usage_id: params.id,
    deduction_amount: deductionAmount,
    deduction_date: new Date().toISOString().split('T')[0],
    status: "pending",
    created_by: user.id,
  })
}
```

### 2. **Salary Processing Form**
**File:** `components/salary-processing-form.tsx`

**New State Variables:**
- `pendingDeductions` - Array of StaffUsageDeduction objects
- `selectedDeductions` - Array of selected deduction IDs

**New Function:**
```typescript
const loadPendingDeductions = async (staffId: string) => {
  const { data } = await supabase
    .from("staff_usage_deductions")
    .select(`
      *,
      staff_usage:staff_usage_id (
        id, staff_name, usage_date, purpose,
        products:product_id (name)
      )
    `)
    .eq("staff_id", staffId)
    .eq("status", "pending")
  
  setPendingDeductions(data || [])
  setSelectedDeductions(data?.map(d => d.id) || []) // Auto-select
}
```

**Updated Calculations:**
```typescript
const staffUsageDeduction = selectedDeductions.reduce((sum, dedId) => {
  const deduction = pendingDeductions.find((d) => d.id === dedId)
  return sum + (deduction?.deduction_amount || 0)
}, 0)

const totalDeductions = advanceDeduction + staffUsageDeduction + otherDeductions
```

**New UI Section:**
```tsx
{/* Previous Deductions (Staff Usage) */}
{pendingDeductions.length > 0 && (
  <Card className="border-l-4 border-l-red-500">
    <CardHeader>
      <CardTitle>Previous Deductions ({pendingDeductions.length})</CardTitle>
      <CardDescription>
        Staff usage deductions to be settled from this salary
      </CardDescription>
    </CardHeader>
    <CardContent>
      {pendingDeductions.map((deduction) => (
        <div key={deduction.id}>
          <input
            type="checkbox"
            checked={selectedDeductions.includes(deduction.id)}
            onChange={...}
          />
          <label>
            {deduction.staff_usage?.products?.name} - {formatINR(deduction.deduction_amount)}
            Date: {deduction.deduction_date} | Purpose: {deduction.staff_usage?.purpose}
          </label>
        </div>
      ))}
    </CardContent>
  </Card>
)}
```

**Settlement on Submit:**
```typescript
if (selectedDeductions.length > 0 && transaction) {
  for (const dedId of selectedDeductions) {
    await supabase
      .from("staff_usage_deductions")
      .update({
        status: "settled",
        settled_in_salary_transaction_id: transaction.id,
        settled_date: formData.payment_date,
        settled_by: userId,
      })
      .eq("id", dedId)
  }
}
```

### 3. **Type Definitions**
**File:** `lib/types.ts`

**New Interface:**
```typescript
export interface StaffUsageDeduction {
  id: string
  staff_id: string
  staff_usage_id: string
  deduction_amount: number // Amount in INR (₹)
  deduction_date: string
  status: 'pending' | 'settled' | 'cancelled'
  settled_in_salary_transaction_id: string | null
  settled_date: string | null
  settled_by: string | null
  settlement_notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  staff?: Staff
  staff_usage?: StaffUsage
}
```

## User Journey

### Recording Staff Usage for Salary Deduction
1. User creates staff usage record (existing flow)
2. Record gets approved (existing flow)
3. User clicks "Mark Billed" button
4. Selects "Deduct from Salary" option
5. System creates deduction record in `staff_usage_deductions` table
6. Badge displays "Salary Deduction" in table

### Processing Salary with Deductions
1. Manager goes to "Process Salary" page
2. Selects staff member from dropdown
3. "Previous Deductions" card appears showing pending deductions
4. Each deduction shows:
   - Product name
   - Amount to deduct
   - Date and purpose
   - Checkbox (checked by default)
5. Manager can uncheck deductions if needed
6. Salary calculation shows:
   - Gross Salary
   - + Overtime & Bonus
   - - Advance Deduction
   - **- Staff Usage Deduction** ← NEW
   - - Other Deductions
   - = Net Salary
7. On submit, selected deductions are marked as "settled"

## Database Migration

**File:** `scripts/030_staff_usage_salary_deductions.sql`

**To Apply:**
```bash
# Via Supabase SQL Editor
1. Open Supabase Dashboard
2. Go to SQL Editor
3. Paste contents of 030_staff_usage_salary_deductions.sql
4. Execute
5. Verify table created: SELECT * FROM staff_usage_deductions;
```

## Benefits

1. **Automatic Tracking**: No manual record-keeping needed
2. **Audit Trail**: Complete history of deductions and settlements
3. **Transparency**: Staff can see what will be deducted
4. **Flexibility**: Manager can choose which deductions to apply
5. **Integration**: Seamlessly fits into existing salary workflow
6. **Accuracy**: Calculations automatically include all deductions

## Testing Checklist

- [ ] Run migration script: 030_staff_usage_salary_deductions.sql
- [ ] Mark staff usage as "Deduct from Salary"
- [ ] Verify deduction record created in database
- [ ] Open salary processing for that staff member
- [ ] Confirm "Previous Deductions" section appears
- [ ] Verify deduction amount shown correctly
- [ ] Check/uncheck deduction and see calculation update
- [ ] Process salary with deduction
- [ ] Verify deduction marked as "settled" in database
- [ ] Confirm settled_in_salary_transaction_id populated
- [ ] Check deduction no longer appears for next salary cycle

## Security

- Row Level Security (RLS) enabled on staff_usage_deductions table
- Only authenticated users can view/insert/update
- Settlement tracked with user ID for accountability
- Unique constraint prevents duplicate deductions per staff usage

## Future Enhancements

1. **Partial Deductions**: Split large amounts across multiple months
2. **Deduction Reports**: Show settled vs pending by period
3. **Staff Portal**: Let staff view their upcoming deductions
4. **Notifications**: Alert staff when deductions are added
5. **Bulk Operations**: Process multiple staff simultaneously
6. **Reversal**: Allow undoing settlements if needed

## Support

For issues or questions:
1. Check database logs for errors
2. Verify migration ran successfully
3. Ensure staff_usage has staff_id populated
4. Check that billing_status = "deducted" creates deduction
5. Verify salary form loads pending deductions

---

**Implementation Date:** January 16, 2026  
**Version:** 1.0  
**Status:** Complete and Ready for Testing
