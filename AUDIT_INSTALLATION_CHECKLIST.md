# Installation Checklist - Enhanced Audit System

## ✅ Pre-Installation Verification

- [x] Database functions created in `scripts/014_enhanced_audit_system.sql`
- [x] API endpoints created in `app/api/audit/`
- [x] UI components created (`start-audit-dialog.tsx`, `audit-detail-view.tsx`)
- [x] Main audit page rewritten as client component
- [x] All necessary UI components exist (Textarea, Dialog, Select, etc.)

## 📋 Installation Steps

### 1. Database Migration ⚠️ REQUIRED

**Option A: Using psql CLI**
```bash
psql YOUR_SUPABASE_DATABASE_URL -f scripts/014_enhanced_audit_system.sql
```

**Option B: Using Supabase Dashboard**
1. Go to Supabase Dashboard
2. Navigate to SQL Editor
3. Open `scripts/014_enhanced_audit_system.sql`
4. Copy entire contents
5. Paste in SQL Editor
6. Click "Run"

**Verify Installation:**
```sql
-- Run this query to verify functions are created
SELECT routine_name 
FROM information_schema.routines 
WHERE routine_schema = 'public' 
AND routine_name LIKE '%audit%'
ORDER BY routine_name;
```

Expected functions:
- ✅ `get_audit_history`
- ✅ `get_audit_details`
- ✅ `get_audit_statistics`
- ✅ `get_financial_years`
- ✅ `get_product_audit_history`
- ✅ `start_new_audit`

### 2. Verify Tables Exist

Run this query to ensure required tables are present:
```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN (
  'audit_history',
  'audit_details',
  'products',
  'unbilled_stock',
  'staff_usage',
  'warehouse_due',
  'expired_damaged_stock',
  'closing_stock'
)
ORDER BY table_name;
```

All 8 tables should be present. If missing, run earlier migration scripts:
- `scripts/007_clear_audit_pro_schema.sql` (creates audit_history and audit_details)

### 3. Start Development Server

```bash
npm run dev
# or
pnpm dev
```

### 4. Test the System

#### Test 1: Access Audit Dashboard
- Navigate to: `http://localhost:3000/dashboard/audit`
- Should see: "Start New Audit" button and empty history table

#### Test 2: Start New Audit
1. Click "Start New Audit"
2. Dialog should open with all products listed
3. Enter physical quantity for 2-3 products
4. Click "Complete Audit"
5. Should show success message
6. Audit should appear in history table

#### Test 3: View Audit Details
1. Find the audit you just created
2. Click the eye (👁️) icon in Actions column
3. Should open detailed view with:
   - 3 stat cards (Audited Items, Zero Loss, Mischievous)
   - 4 summary cards (System Stock, Physical Stock, Shortage, Excess)
   - Product details table

#### Test 4: Filter Audits
1. Try date range filter
2. Try financial year filter
3. Try "Clear Filters" button

#### Test 5: Search in Detail View
1. Open any audit detail
2. Use search box to filter products
3. Use variance filter buttons (All/Shortage/Excess/Match)

## 🔍 Troubleshooting

### Issue: "Function does not exist"
**Solution**: Run database migration script again

### Issue: "No products showing in Start Audit dialog"
**Solution**: 
1. Check if products exist: `SELECT COUNT(*) FROM products;`
2. Add products via Products page: `/dashboard/products`

### Issue: "Audit not saving"
**Console Error Check**:
1. Open browser DevTools (F12)
2. Check Console tab for errors
3. Check Network tab for failed API calls

**Common causes**:
- At least one product quantity must be entered
- Database connection issue
- RLS policies blocking insert

### Issue: "Historical audits not showing"
**Check**:
1. Verify audits exist: `SELECT COUNT(*) FROM audit_history;`
2. Check if start_new_audit function ran successfully
3. Refresh page

### Issue: "Mischievous items not showing"
**Expected behavior**: Only shows if products have variance (difference between system and physical)
- If all products match perfectly → 0 mischievous items

## 🧪 Sample Test Data

Run this to create a test audit (after migration):

```sql
-- Test creating an audit with 2 products
SELECT start_new_audit(
  CURRENT_DATE,
  '2025-2026',
  'January 2026',
  '[
    {"product_id": "YOUR_PRODUCT_ID_1", "physical_qty": 10},
    {"product_id": "YOUR_PRODUCT_ID_2", "physical_qty": 5}
  ]'::jsonb,
  auth.uid(),
  'Test audit'
);
```

Replace `YOUR_PRODUCT_ID_1` and `YOUR_PRODUCT_ID_2` with actual product IDs from your database.

## 📊 Verification Queries

### Check recent audits
```sql
SELECT 
  audit_period,
  audit_date,
  total_products,
  zero_loss_count,
  mischievous_count,
  net_loss
FROM audit_history
ORDER BY audit_date DESC
LIMIT 5;
```

### Check audit details for specific audit
```sql
SELECT 
  p.name as product_name,
  ad.system_qty,
  ad.physical_qty,
  ad.variance_qty,
  ad.variance_value
FROM audit_details ad
JOIN products p ON ad.product_id = p.id
WHERE ad.audit_id = 'YOUR_AUDIT_ID'
ORDER BY ABS(ad.variance_value) DESC;
```

### Check financial years
```sql
SELECT * FROM get_financial_years();
```

## ✅ Post-Installation Checklist

- [ ] Database migration completed successfully
- [ ] All 6 functions created
- [ ] Audit dashboard loads without errors
- [ ] Start Audit dialog opens and shows products
- [ ] Can complete a test audit
- [ ] Audit appears in history table
- [ ] Can view audit details
- [ ] Filters work correctly
- [ ] Graphs display properly
- [ ] Mischievous items list shows when clicked

## 🎓 Training Resources

1. **User Guide**: [AUDIT_QUICK_START.md](./AUDIT_QUICK_START.md)
2. **Technical Docs**: [ENHANCED_AUDIT_COMPLETE.md](./ENHANCED_AUDIT_COMPLETE.md)
3. **Summary**: [AUDIT_IMPLEMENTATION_SUMMARY.md](./AUDIT_IMPLEMENTATION_SUMMARY.md)

## 📞 Support

If you encounter issues:
1. Check console for JavaScript errors
2. Check Supabase logs for database errors
3. Verify all migration scripts have been run
4. Ensure products exist in database
5. Check RLS policies allow operations

---

**Next**: Once installation is complete, refer to [AUDIT_QUICK_START.md](./AUDIT_QUICK_START.md) for usage instructions.
