# Unbilled Stock Billing & Payment - User Guide

## Quick Overview

This guide explains how to manage unbilled stock records through the complete billing and payment lifecycle.

---

## 📊 Status States Explained

### 🟡 PENDING
- **What it means**: Unbilled stock received but not yet formally billed
- **What you can do**: 
  - Add advance payment (click Edit button)
  - Bill the entire record (click Bill button)
  - Mark as returned if item was rejected
- **Shows in Dashboard?** Yes, if amount_paid > 0

### 🟢 BILLED
- **What it means**: Formal invoice created, but customer still owes balance
- **When it appears**: After you click "Bill" and enter invoice number
- **What you can do**:
  - View detailed record
  - Update payment when customer pays more
- **Shows in Dashboard?** Yes, always (until fully paid)

### 🔵 CLOSED
- **What it means**: Fully settled - customer has paid everything OR record was marked as billed with no balance due
- **When it appears**: When due_amount becomes 0 (fully paid)
- **What you can do**:
  - View historical information
  - Cannot edit or take further action
- **Shows in Dashboard?** No (only incomplete payments shown)

### 🔴 CANCELLED
- **What it means**: Item was returned or transaction rejected
- **When it appears**: When you click "Returned" button
- **Shows in Dashboard?** No (not tracked as advance payment)

---

## 🎯 Common Tasks

### Task 1: Mark a Record as Billed (Full Payment)

**Scenario:** Customer received item and paid full amount. You need to create formal invoice.

**Steps:**
1. Find the unbilled record in **Pending** status
2. Click the **✓ Bill** button (green checkmark button)
3. **Invoice Number Dialog** appears
4. Enter the invoice number (e.g., `INV-2026-001234`)
5. Click **Confirm Billing**
6. ✅ Record status changes to **CLOSED**
7. ✅ Record disappears from "Advance Payments" dashboard

**Time Taken:** ~30 seconds

---

### Task 2: Record Advance Payment During Creation

**Scenario:** Customer gives ₹1000 advance for ₹5000 item. You need to track the balance.

**Steps:**
1. Create new unbilled stock record
2. Enter amount received: **₹1000**
3. System automatically calculates due: **₹4000**
4. Save record
5. ✅ Record appears in **PENDING** status with partial payment shown
6. ✅ Record shows in "Advance Payments" dashboard

**Dashboard Shows:**
- Amount Paid: ₹1000 ✓
- Due Amount: ₹4000 ⚠️

---

### Task 3: Bill a Record with Advance Payment

**Scenario:** Advance was recorded earlier. Now you need to add invoice number but balance is still due.

**Steps:**
1. Find the **PENDING** record with amount_paid > 0
2. Click **✓ Bill** button
3. Enter invoice number
4. Click **Confirm Billing**
5. ✅ Record status changes to **BILLED**
6. ✅ Invoice number is saved
7. ✅ Record still shows in dashboard (because due_amount > 0)

**Dashboard Shows:**
- Invoice Reference: INV-xxxxx ✓
- Amount Paid: ₹1000 ✓
- Due Amount: ₹4000 ⚠️

---

### Task 4: Customer Makes Additional Payment After Billing

**Scenario:** Customer pays remaining balance after invoice was created.

**Steps:**
1. Find the **BILLED** record in table (shows Invoice Reference)
2. Click the **👁 View** button (eye icon)
3. **Billed Record Details** dialog opens
4. Scroll to **Payment** tab (or it's already visible)
5. Click **💰 Update Payment** button
6. **Payment Update Dialog** appears showing:
   - Previously Paid: ₹1000
   - Total Due: ₹4000
   - Input Field: Enter additional amount
7. Enter payment amount: **₹4000**
8. System shows: "After This Payment: Remaining Due = ₹0"
9. ✅ Click **Update Payment**
10. Record is automatically **CLOSED**
11. ✅ Disappears from "Advance Payments" dashboard

---

### Task 5: View All Record Details

**Scenario:** You need to check complete information about a billed record.

**Steps:**
1. Click **👁 View** button on any **BILLED** or **CLOSED** record
2. **Billed Record Details** dialog opens
3. See two tabs:
   - **Products**: Shows item, quantity, unit price, total value
   - **Payment**: Shows payment summary and settlement status
4. Information shows:
   - Customer name and phone
   - Date received
   - Invoice reference
   - Product details (category, unit, price)
   - Total value
   - Amount paid
   - Amount due
   - Settlement status

**If Amount Due > 0:**
- ✅ **Update Payment** button is available
- Click to record additional customer payment

**If Amount Due = 0:**
- ✅ Payment badge shows "Paid"
- No update button (fully settled)

---

## 📱 Dashboard Behavior

### "Advance & Partial Payments" Section Shows:

**Only records where due_amount > 0:**
- PENDING records with advance payment
- BILLED records with unpaid balance

**Does NOT show:**
- PENDING records with no advance payment
- CLOSED records (fully settled)
- CANCELLED records

### Why This Matters:
Dashboard shows exactly what's pending collection, helping you track outstanding amounts.

**Example:**
```
If you have:
- Record A: PENDING, ₹1000 paid, ₹4000 due → ✅ SHOWN
- Record B: PENDING, ₹0 paid, ₹5000 due → ❌ NOT SHOWN
- Record C: BILLED, ₹3000 paid, ₹2000 due → ✅ SHOWN
- Record D: CLOSED, ₹5000 paid, ₹0 due → ❌ NOT SHOWN
```

---

## 💰 Payment Calculation Examples

### Example 1: Full Payment at Billing
```
Item Value: ₹10,000
Advance Paid: ₹0
At Billing: Click "Bill" with invoice INV-001
Due After: ₹0 → Status: CLOSED
Dashboard: Hidden
```

### Example 2: Advance Payment + Full Settlement
```
Item Value: ₹10,000
Advance Paid: ₹6,000
Status: PENDING
Due Amount: ₹4,000
Dashboard Shows: Amount ₹6,000 paid, Due ₹4,000

Customer Pays ₹4,000 more:
Click "Bill" → Invoice INV-001 created (Status: BILLED)
Click "View" → "Update Payment"
Enter ₹4,000 → Status: CLOSED
Dashboard: Hidden (fully settled)
```

### Example 3: Partial Advance + Partial Later Payment
```
Item Value: ₹10,000
Advance Paid: ₹3,000
Due Amount: ₹7,000
Dashboard Shows: Advance ₹3,000, Due ₹7,000

Later, Customer Pays ₹5,000 more:
Click "Update Payment"
Enter ₹5,000
New Due: ₹2,000
Status: BILLED (still not fully paid)
Dashboard Shows: Updated amounts

Finally, Customer Pays ₹2,000:
Click "Update Payment"
Enter ₹2,000
New Due: ₹0
Status: CLOSED
Dashboard: Hidden
```

---

## ⚠️ Important Notes

### What Happens to "PENDING" Records with No Payment?
- They do NOT appear in "Advance & Partial Payments" dashboard
- They appear in the main "Unbilled Stock" table only
- Consider these as "awaiting billing" - not payment-related

### Can I Edit Records After Billing?
- ❌ NO - Once marked as CLOSED, records are read-only
- ✅ But you can update payments on BILLED records before they're fully settled
- If you need to modify a closed record, contact administrator

### What's the Invoice Number For?
- It links your unbilled record to the actual invoice in your system
- Helps with reconciliation and audit trail
- Example: "INV-2026-001234" matches invoice in your billing software

### Can Multiple Records Share Same Invoice Number?
- ✅ YES - If you invoice multiple items together, they can share same invoice number
- System does not enforce uniqueness

---

## 🔄 Quick Reference - Decision Tree

```
You have an unbilled record. What's next?

├─ Does customer need to pay full amount?
│  └─ YES → Click "Bill" button → Enter invoice number → Done
│
├─ Does customer have advance payment?
│  ├─ YES → Click "Edit" → Enter advance amount → Save
│  │        Later: Click "Bill" to add invoice
│  │        Later: Click "View" → "Update Payment" for additional payments
│  │
│  └─ NO → Record stays PENDING in unbilled table
│         Does not show in dashboard (no payment yet)
│
└─ Customer returned item?
   └─ YES → Click "Returned" button → Marked as CANCELLED
           Does not show in dashboard
```

---

## 📞 Common Questions

**Q: Why isn't my record showing in Advance Payments?**
A: It only shows if:
- Status is PENDING or BILLED, AND
- due_amount > 0 (amount still owed)

**Q: Can I change the invoice number later?**
A: Not directly, but contact admin for corrections.

**Q: What if I billed wrong amount?**
A: Click "View" → "Update Payment" to correct. System recalculates.

**Q: How do I know if fully paid?**
A: Look at the record:
- Status shows "CLOSED"
- Due Amount shows ₹0
- Payment badge shows "Paid"
- Record disappears from dashboard

**Q: Can I undo a billing?**
A: Contact administrator for corrections. System keeps full audit trail.

---

**For Technical Support:** Contact your system administrator.
**Last Updated:** January 15, 2026
