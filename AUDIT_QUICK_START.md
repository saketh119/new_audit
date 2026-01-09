# Quick Start - Enhanced Audit System

## 🚀 Installation Steps

### 1. Run Database Migration
```bash
# Connect to your Supabase database and run:
psql YOUR_DATABASE_URL -f scripts/014_enhanced_audit_system.sql
```

Or in Supabase Dashboard SQL Editor, copy and paste the contents of `scripts/014_enhanced_audit_system.sql`

### 2. Verify Installation
The following functions should now be available:
- `get_audit_history()`
- `get_audit_details()`
- `get_product_audit_history()`
- `get_audit_statistics()`
- `start_new_audit()`
- `get_financial_years()`

### 3. Access the Audit Dashboard
Navigate to: `http://localhost:3000/dashboard/audit`

## 📖 User Guide

### Conducting an Audit

1. **Start Audit**
   - Click "Start New Audit" button
   - Audit date is pre-filled with today
   - Financial year/period calculated automatically

2. **Enter Physical Quantities**
   - Search for products (by name, code, or category)
   - Enter physical quantity counted for each product
   - System shows current system stock for reference
   - Green checkmark appears when quantity entered

3. **Complete Audit**
   - Add optional notes
   - Click "Complete Audit"
   - System automatically:
     - Fetches unbilled stock quantities
     - Fetches staff usage
     - Fetches warehouse due
     - Calculates variances
     - Saves audit history

4. **View Results**
   - Audit appears in history table
   - Click eye icon to view detailed breakdown

### Viewing Audit Details

**Summary Graphs:**
- **Audited Items**: Total products in this audit
- **Zero Loss Items**: Products with perfect match (no variance)
- **Mischievous Items**: Products with discrepancies (click to expand list)

**Product Table:**
- System Qty: Current stock in system
- Physical Qty: What was actually counted
- Unbilled: Stock given without billing
- Staff Used: Consumed by staff
- Warehouse Due: Pending deliveries
- Variance: Difference (shortage/excess)
- Value: Financial impact

**Filters:**
- Search products by name/code
- Filter by variance type (All/Shortage/Excess/Match)

### Filtering Historical Audits

**Date Range:**
- From Date → To Date filter
- Shows audits within date range

**Financial Year:**
- Select specific financial year
- Shows audit count for each year

**Clear All:**
- Click "Clear Filters" to reset

### Understanding the Data

**Color Coding:**
- 🟢 Green: Zero loss / Match / Excess
- 🔴 Red: Shortage / Loss
- 🔵 Blue: Excess
- 🟠 Orange: Warning / Mischievous items

**Financial Year:**
- Calculated as Apr-Mar cycle
- Example: Apr 2025 - Mar 2026 = "2025-2026"

**Audit Status:**
- `completed`: Audit finished and saved
- `in_progress`: Audit being conducted (future use)
- `locked`: Historical audit, no changes allowed (future use)

## 🎯 Best Practices

1. **Regular Audits**
   - Conduct monthly or quarterly audits
   - More frequent audits = better tracking

2. **Complete Data Entry**
   - Enter physical quantities for ALL products
   - Skip = 0 quantity assumed

3. **Notes**
   - Add notes about unusual findings
   - Document reasons for large variances

4. **Review Mischievous Items**
   - Always check products with variance
   - Investigate recurring issues

5. **Track Trends**
   - Use historical data to identify patterns
   - Compare audits across periods

## 🔧 Troubleshooting

**Issue: No products showing**
- Ensure products exist in products table
- Check current_stock values are set

**Issue: Functions not found**
- Run migration script again
- Verify Supabase connection

**Issue: Audit not saving**
- Check console for errors
- Verify all required fields filled
- Ensure at least one product quantity entered

**Issue: Incorrect variance**
- Verify current_stock is updated
- Check if unbilled/staff usage recorded correctly
- Review warehouse due entries

## 📊 Example Workflow

```
Month End Audit Process:
1. Update all bills and invoices
2. Record all staff usage
3. Update warehouse due items
4. Start audit in system
5. Physically count all products
6. Enter counts in system
7. Review mischievous items
8. Investigate large variances
9. Take corrective action
10. Complete audit
```

## 🎓 Training Tips

**For Store Owner:**
- Focus on accurate physical counting
- Review mischievous items regularly
- Use historical data for decision making

**For Staff:**
- Update unbilled stock promptly
- Record staff usage accurately
- Keep warehouse due list current

**For Managers:**
- Review audit reports
- Investigate recurring discrepancies
- Implement controls for high-loss items

---

**Need Help?** Check the [ENHANCED_AUDIT_COMPLETE.md](./ENHANCED_AUDIT_COMPLETE.md) for technical details.
