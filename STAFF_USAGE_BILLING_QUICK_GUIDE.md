# Staff Usage Billing Status - Quick Reference Guide

## For Staff/Users

### Creating a New Staff Usage Entry

1. Navigate to **Staff Usage** page
2. Click **"New Usage Request"**
3. Select staff member from dropdown
4. Add products with quantities
5. Enter reason for usage
6. Add advance amount (if any)
7. Submit

**Default Status**: PENDING

---

### Understanding Status Badges

| Status | Color | Meaning |
|--------|-------|---------|
| **PENDING** | Yellow | Billing not yet done |
| **BILLED** | Green | Fully billed with invoice |
| **PARTIAL BILLED** | Orange | Some items billed, some pending/returned |
| **RETURN** | Blue | All items returned without billing |

---

## For Managers/Admins

### Marking as Billed (Full Billing)

1. Open staff usage record
2. Click **"Mark as Billed"** button
3. Select **"Full Billing"** mode
4. Choose billing option:
   - **Paid**: Staff paid the bill (requires invoice number)
   - **Deduct from Salary**: Amount will be deducted from salary
5. Enter invoice number (if paid)
6. Click **"Mark as Billed"**

**Result**: Status changes to BILLED

---

### Partial Billing (Some Products)

1. Open staff usage record
2. Click **"Mark as Billed"** button
3. Select **"Partial Billing"** mode
4. For each product:
   - Click **"Bill"** to mark as billed
   - Click **"Return"** to mark as returned
5. Review totals:
   - Total Value
   - Billed Amount
   - Returned Value
   - Pending Amount
6. Click **"Update Billing"**

**Result**: Status changes to PARTIAL_BILLED

---

### Returning Products

1. Open staff usage record
2. Click **"Return Products"** button
3. Select products to return
4. Enter return quantity for each
5. Add return notes
6. Submit

**Scenarios**:
- **All returned**: Status → RETURN
- **Some returned + some billed**: Status → PARTIAL_BILLED
- **Some returned + rest pending**: Status → PARTIAL_BILLED

---

### Viewing Staff History

1. Navigate to **Staff Usage** page
2. Click **"View History"** or search icon
3. Enter staff name
4. Click **"Search"**

**You'll see**:
- Total usage records
- Total usage value
- Billed amount
- Pending amount
- Total advance received (till date)
- Final balance (due or refund)
- Status breakdown
- Complete transaction history

---

## Financial Calculations

### Understanding Advance & Due

```
Total Value = Sum of all products × quantities × prices
Billed Amount = Value of billed products
Returned Value = Value of returned products
Advance Received = Total advance paid

Final Balance = Total Value 
              - Billed Amount 
              - Returned Value 
              - Advance Received
```

**If Final Balance**:
- **Positive**: Staff owes money
- **Negative**: Staff should receive refund
- **Zero**: Fully settled

---

## Product-Level Tracking

Each product in a transaction can have:
- **Quantity Taken**: Original amount
- **Quantity Billed**: Amount billed
- **Quantity Returned**: Amount returned
- **Pending Quantity**: Not yet billed or returned

**Formula**: Pending = Taken - Billed - Returned

---

## Audit Impact

### Items EXCLUDED from Audit:
- All products with status = **BILLED**
- Billed products in **PARTIAL_BILLED** entries

### Items INCLUDED in Audit:
- All products with status = **PENDING**
- Returned products in **PARTIAL_BILLED** entries
- Pending products in **PARTIAL_BILLED** entries
- All products with status = **RETURN**

---

## Common Workflows

### Scenario 1: Staff Takes Products, Pays Later
1. Create entry → Status: PENDING
2. Products appear in audit
3. When staff pays:
   - Mark as Billed
   - Enter invoice
   - Status: BILLED
   - Products removed from audit

---

### Scenario 2: Staff Takes Products, Returns Some
1. Create entry → Status: PENDING
2. Staff returns 3 out of 5 items:
   - Mark 3 as returned
   - Status: PARTIAL_BILLED
3. Bill remaining 2 items:
   - Mark as billed
   - Enter invoice
   - If all done, Status: BILLED

---

### Scenario 3: Advance Payment Scenario
1. Create entry for ₹1000
2. Staff gives ₹500 advance
3. Mark as billed:
   - Remaining due: ₹500
4. Staff pays ₹300 more:
   - Remaining due: ₹200

---

### Scenario 4: Excess Advance
1. Create entry for ₹800
2. Staff gives ₹1000 advance
3. Some products returned worth ₹200
4. Final calculation:
   - Total: ₹800
   - Returned: ₹200
   - Billable: ₹600
   - Advance: ₹1000
   - **Refund to staff: ₹400**

---

## Edit Rules

### Allowed Actions:
- ✅ Mark as Billed (full or partial)
- ✅ Return products
- ✅ Update advance amounts
- ✅ Add notes

### Not Allowed:
- ❌ Cancel transaction
- ❌ Delete after confirmation
- ❌ Edit quantity after creation
- ❌ Change billing status manually

---

## Status Transitions

```
PENDING
  ├─→ BILLED (all products billed)
  ├─→ PARTIAL_BILLED (some billed/returned)
  └─→ RETURN (all returned)

PARTIAL_BILLED
  ├─→ BILLED (remaining products billed)
  └─→ PARTIAL_BILLED (more products billed/returned)

BILLED
  └─→ [Final State - No changes allowed]

RETURN
  └─→ [Final State - No changes allowed]
```

---

## Tips & Best Practices

1. **Enter at Event Time**: Create entries immediately when products are taken
2. **Track Advances**: Always record advance payments accurately
3. **Invoice Numbers**: Keep invoice numbers consistent and sequential
4. **Return Notes**: Add clear notes when returning products
5. **Regular Billing**: Process billing regularly to avoid accumulation
6. **History Check**: Review staff history before approving new requests
7. **Audit Review**: Verify pending items appear correctly in audit

---

## Troubleshooting

### Issue: Can't mark as billed
**Solution**: Ensure invoice number is entered for paid option

### Issue: Wrong advance amount
**Solution**: Contact admin to update advance_amount field

### Issue: Product not showing in audit
**Solution**: Check billing_status - BILLED items don't appear in audit

### Issue: Refund amount showing
**Solution**: This means advance > billable amount. Process refund to staff.

### Issue: Can't edit billed entry
**Solution**: BILLED status is final. Create new entry if needed.

---

## Quick Actions Reference

| Action | Button/Icon | Location |
|--------|-------------|----------|
| Create Entry | "+ New Usage Request" | Top right of page |
| View Details | Eye icon | Action column |
| Mark as Billed | "Mark as Billed" | Details modal |
| Return Products | "Return Products" | Details modal |
| View History | Search icon | Top of page |
| Filter by Status | Status dropdown | Table header |

---

## Support

For questions or issues:
- Check this guide first
- Review implementation documentation
- Contact system administrator
- Report bugs through proper channels

---

**Version**: 1.0  
**Last Updated**: January 21, 2026  
**Applies To**: Staff Usage Module Enhancement
