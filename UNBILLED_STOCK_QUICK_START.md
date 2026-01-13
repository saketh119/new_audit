# Unbilled Stock / Customer Due - Quick Start Guide

## 🚀 Getting Started (5 Minutes)

### Step 1: Run Database Migration
```bash
# Navigate to your project directory
cd /Users/krishnareddy/\ my\ Projects/stock_audit/stock-audit-software

# Run the migration (choose one method):

# Method 1: Via Supabase Dashboard
# 1. Go to https://supabase.com/dashboard
# 2. Select your project
# 3. Go to SQL Editor
# 4. Copy contents of scripts/021_unbilled_stock_complete_enhancement.sql
# 5. Paste and run

# Method 2: Via psql (if you have direct database access)
psql -h <your-supabase-host> -U postgres -d postgres -f scripts/021_unbilled_stock_complete_enhancement.sql
```

### Step 2: Verify Installation
Navigate to: `http://localhost:3000/dashboard/unbilled-stock/new`

You should see the enhanced form with:
- Customer selection/add section
- Product search and multi-add
- Payment options
- Summary cards

---

## 📝 Common Use Cases

### Use Case 1: Customer Takes Products on Credit
**Scenario:** Rajesh takes 10 boxes of Product A (₹1,000/box) without paying

**Steps:**
1. Click "Add New Customer" → Enter "Rajesh", "9876543210" → Add
2. Search "Product A" → Click to add
3. Enter quantity: 10
4. Payment Option: "No Payment Received"
5. Review Summary: Total Value ₹10,000, Due ₹10,000
6. Click "Save Entry"

**Result:**
- Entry saved as PENDING
- Due amount: ₹10,000
- Automatically appears in next audit
- Tracked as RECEIVABLE

---

### Use Case 2: Customer Pays Partial Advance
**Scenario:** Priya takes products worth ₹5,000, pays ₹2,000 advance via UPI

**Steps:**
1. Select customer "Priya" from dropdown
2. Add multiple products (total value ₹5,000)
3. Payment Option: "Advance Received"
4. Amount Received: 2000
5. Payment Mode: UPI
6. Review Summary: Total ₹5,000, Paid ₹2,000, Due ₹3,000
7. Click "Save Entry"

**Result:**
- Amount Paid: ₹2,000
- Due Amount: ₹3,000
- Status: PENDING
- Can settle later when customer pays remaining

---

### Use Case 3: Full Payment Received
**Scenario:** Kumar takes products worth ₹8,000, pays full amount in cash

**Steps:**
1. Select customer "Kumar"
2. Add products (total ₹8,000)
3. Payment Option: "Full Amount Received"
4. Payment Mode: Cash
5. Review Summary: Total ₹8,000, Paid ₹8,000, Due ₹0
6. Click "Save Entry"

**Result:**
- Fully paid, no due
- Entry saved for record
- Can still be billed in external system later

---

### Use Case 4: Customer Pays Full Due Later (Full Billing)
**Scenario:** Rajesh (from Use Case 1) now pays full ₹10,000

**Steps:**
1. Go to Unbilled Stock list
2. Find Rajesh's entry (Due: ₹10,000)
3. Click "Settle / Bill" button
4. Settlement Type: "Full Billed"
5. Payment Mode: Cash
6. Billing Reference: "INV-2024-001"
7. Notes: "Full settlement on 13-Jan-2026"
8. Click "Confirm Settlement"

**Result:**
- Due Amount: ₹0
- Settlement Status: FULLY_SETTLED
- Entry Status: BILLED
- Entry locked (cannot edit)
- Removed from unbilled stock automatically

---

### Use Case 5: Customer Pays Partial Amount (Partial Billing)
**Scenario:** Priya (from Use Case 2) pays ₹1,500 more (₹3,000 due → ₹1,500 remaining)

**Steps:**
1. Find Priya's entry (Due: ₹3,000)
2. Click "Settle / Bill"
3. Settlement Type: "Partial Billed"
4. Select items to settle (or all)
5. Amount to Settle: 1500
6. Payment Mode: UPI
7. Click "Confirm Settlement"

**Result:**
- Previous Due: ₹3,000
- Amount Settled: ₹1,500
- New Due: ₹1,500
- Settlement Status: PARTIAL_SETTLED
- Entry remains PENDING and editable
- Settlement recorded in history

---

## 🎯 Key Features Summary

### ✅ What You Can Do:
1. Add customers on-the-fly (no pre-requisite)
2. Add multiple products in one entry
3. Record partial/full payments
4. Auto-calculate all values (DP, PV, totals)
5. View real-time summary
6. Settle entries fully or partially
7. Track complete payment history
8. Automatic audit integration

### ❌ What System Prevents:
1. Duplicate customers (by mobile number)
2. Negative quantities or values
3. Editing after full settlement
4. Settling more than due amount
5. Missing required fields

---

## 📊 Where to Find Data

### In Application:
- **Add Entry:** `/dashboard/unbilled-stock/new`
- **View All:** `/dashboard/unbilled-stock`
- **Customer View:** `/dashboard/customers/[id]` (shows unbilled items)

### In Database:
```sql
-- All unbilled entries
SELECT * FROM unbilled_stock WHERE status = 'pending';

-- Settlement history
SELECT * FROM unbilled_settlement_history 
WHERE unbilled_stock_id = '<entry-id>';

-- Customer summary
SELECT * FROM customer_due_summary 
WHERE customer_id = '<customer-id>';

-- Aggregated view
SELECT * FROM unbilled_stock_aggregated_enhanced;
```

---

## 🔍 Troubleshooting

### Issue: Can't add customer
**Solution:** Check if mobile number already exists. Search for customer first.

### Issue: Product value not calculating
**Solution:** Ensure product has Distributor Price (DP) set in product master.

### Issue: Settlement not processing
**Solution:** 
- Check settlement amount doesn't exceed due
- Verify at least one item selected (for partial)
- Check network connection

### Issue: Entry not appearing in audit
**Solution:** 
- Verify `audit_auto_included = true` (default)
- Run audit session creation
- Use "Auto-Fetch" button in audit screen

---

## 📞 Quick Reference

### Payment Modes:
- Cash
- UPI
- Card
- Cheque
- Bank Transfer
- Other

### Settlement Types:
- **Full Billed:** Closes entry completely
- **Partial Billed:** Records partial payment, keeps entry active

### Entry Statuses:
- **pending:** Active, awaiting billing
- **billed:** Fully settled and billed
- **cancelled:** Cancelled entry

### Settlement Statuses:
- **pending:** No settlement yet
- **partial_settled:** Partially paid
- **fully_settled:** Completely settled
- **closed:** Entry closed

---

## 💡 Pro Tips

1. **Use Auto-Suggest:** Start typing customer name or mobile, select from dropdown
2. **Check Summary:** Always review summary before submitting
3. **Add Notes:** Use notes field for special instructions or terms
4. **Track References:** Add billing reference during settlement for easy tracking
5. **Settlement History:** View settlement history to audit all payments
6. **Batch Products:** Add all products in one entry instead of multiple entries
7. **Payment Flexibility:** You can settle partially multiple times until fully paid

---

## ✅ Quick Validation Checklist

Before using in production:
- [ ] Database migration completed successfully
- [ ] Can add new customer
- [ ] Can search existing customer
- [ ] Can add multiple products
- [ ] Summary calculations correct
- [ ] Can save entry with no payment
- [ ] Can save entry with advance
- [ ] Can save entry with full payment
- [ ] Can perform full settlement
- [ ] Can perform partial settlement
- [ ] Settlement history visible
- [ ] Entry appears in audit auto-fetch

---

## 🎓 Training Points for Staff

1. **Always search for customer first** before creating new
2. **Use multi-product entry** to avoid duplicate customer records
3. **Review summary** before submitting
4. **Record all payments** immediately when received
5. **Add notes** for clarity and future reference
6. **Settle regularly** to keep receivables current
7. **Check audit integration** to ensure stock tracking

---

**Need Help?** 
Refer to complete documentation: `UNBILLED_STOCK_CUSTOMER_DUE_COMPLETE.md`
