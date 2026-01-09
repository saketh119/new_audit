# Setup Instructions - Enhanced Audit System

## ⚠️ IMPORTANT: Database Migration Required

Before using the new audit system, you **MUST** run the database migration to create the necessary functions.

## 🚀 Step-by-Step Setup

### Step 1: Run Database Migration

**Using Supabase Dashboard (Recommended):**

1. **Go to your Supabase project dashboard**
   - Navigate to https://supabase.com
   - Select your project

2. **Open SQL Editor**
   - Click **SQL Editor** in the left sidebar
   - Click **New Query** button

3. **Copy the migration script**
   - Open the file: `scripts/014_enhanced_audit_system.sql`
   - Select all content (Ctrl+A or Cmd+A)
   - Copy (Ctrl+C or Cmd+C)

4. **Run the migration**
   - Paste the content into the SQL Editor in Supabase
   - Click **Run** button (or press Ctrl+Enter)
   - Wait for "Success" message

5. **Verify installation**
   Run this query to confirm functions were created:
   ```sql
   SELECT routine_name 
   FROM information_schema.routines 
   WHERE routine_schema = 'public' 
   AND routine_name IN (
     'get_audit_history',
     'get_audit_details', 
     'get_audit_statistics',
     'get_financial_years',
     'get_product_audit_history',
     'start_new_audit'
   );
   ```
   Should return 6 rows.

### Step 2: Start Development Server

```bash
npm run dev
# or
pnpm dev
# or
yarn dev
```

### Step 3: Access Audit Dashboard

Navigate to: **http://localhost:3000/dashboard/audit**

### Step 4: Test the System

1. **Click "Start New Audit"** button
2. You should see all your products from the products table
3. Enter physical quantities for products
4. Click "Complete Audit"
5. Audit should appear in history table

## 📋 What This Migration Creates

The migration script creates 6 PostgreSQL functions:

| Function | Purpose |
|----------|---------|
| `get_audit_history()` | Fetch audit history with filters (date range, financial year) |
| `get_audit_details()` | Get complete audit breakdown for a specific audit |
| `get_audit_statistics()` | Get analytics (zero loss items, mischievous items) |
| `get_product_audit_history()` | View audit history for specific products |
| `start_new_audit()` | Create new audit with automatic data fetching |
| `get_financial_years()` | List available financial years with audit counts |

## 🔍 Troubleshooting

### "Function does not exist" error
**Solution**: Run the database migration (Step 1 above)

### No products showing in Start Audit dialog
**Cause**: No products in database  
**Solution**: Add products via Products page first (`/dashboard/products`)

### Audit not saving
**Cause**: At least one product quantity must be entered  
**Solution**: Enter physical quantity for at least one product

### Build errors in browser
**Cause**: Code compilation issues  
**Solution**: 
- Check browser console (F12) for specific errors
- Restart dev server: `npm run dev`
- Clear `.next` folder: `rm -rf .next` (or delete manually)

## 📊 Features Available After Setup

### ✅ Start New Audit
- Enter physical quantities for products
- System auto-fetches unbilled, staff usage, warehouse due, etc.
- Auto-calculates variances and financial impact

### ✅ Historical Audits
- Filter by date range (from → to date)
- Filter by financial year
- View summary statistics
- Click any audit to see detailed breakdown

### ✅ Audit Details View
- Visual graphs: Audited items, Zero loss items, Mischievous items
- Click mischievous items to expand list
- Detailed product table with all quantities
- Filter by variance type (shortage/excess/match)
- Search products

## 📚 Additional Documentation

- **[FINAL_DEPLOYMENT_GUIDE.md](./FINAL_DEPLOYMENT_GUIDE.md)** - Complete deployment guide
- **[AUDIT_QUICK_START.md](./AUDIT_QUICK_START.md)** - User guide and usage instructions
- **[ENHANCED_AUDIT_COMPLETE.md](./ENHANCED_AUDIT_COMPLETE.md)** - Technical implementation details
- **[VISUAL_OVERVIEW.md](./VISUAL_OVERVIEW.md)** - Visual diagrams and reference

## ✅ Post-Setup Checklist

- [ ] Database migration completed successfully
- [ ] All 6 functions created (verified with query)
- [ ] Dev server running without errors
- [ ] Audit dashboard loads (`/dashboard/audit`)
- [ ] Start Audit dialog opens and shows products
- [ ] Can complete a test audit
- [ ] Audit appears in history table
- [ ] Can view audit details
- [ ] Filters work correctly

## 🎯 Quick Test Flow

1. Add some products if you don't have any
2. Go to `/dashboard/audit`
3. Click "Start New Audit"
4. Enter physical quantity for 2-3 products
5. Click "Complete Audit"
6. Verify audit appears in history
7. Click eye icon to view details
8. Check graphs and product table

## 🆘 Support

If you encounter issues:
1. Check this setup guide
2. Review error messages in browser console (F12)
3. Check Supabase logs for database errors
4. Verify migration ran successfully
5. Ensure products exist in database

---

**Status**: ⚠️ Migration Required - Follow Step 1 above to complete setup
