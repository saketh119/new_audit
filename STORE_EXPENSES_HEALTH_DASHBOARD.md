# Store Expenses & Business Health Dashboard - Setup Guide

## Overview
This update adds two major features:
1. **Store Expenses Module** - Track operational expenses with detailed categorization
2. **Business Health Dashboard** - Read-only dashboard showing stock + finance health with actionable recommendations

## 🚀 Setup Instructions

### Step 1: Run SQL Scripts in Supabase

Navigate to your **Supabase Dashboard → SQL Editor** and execute these scripts **in order**:

#### 1. Store Expenses Schema (011_store_expenses.sql)
```bash
# Location: /scripts/011_store_expenses.sql
```
This creates:
- `store_expenses` table with 15 expense categories
- Indexes for optimized queries
- RLS policies for secure access
- Helper functions: `get_expense_summary()`, `get_monthly_expense_trend()`

#### 2. Business Health Dashboard (012_business_health_dashboard.sql)
```bash
# Location: /scripts/012_business_health_dashboard.sql
```
This creates:
- `get_business_health_dashboard()` - Calculates comprehensive health metrics
- `get_dashboard_summary()` - Returns summary for dashboard cards
- Automated recommendation engine

### Step 2: Verify Installation

After running the SQL scripts, verify:

```sql
-- Check if tables exist
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' AND table_name = 'store_expenses';

-- Test health dashboard function
SELECT get_business_health_dashboard();
```

### Step 3: Access New Features

1. **Store Expenses Module**
   - Navigate to: `/dashboard/store-expenses`
   - Add expenses via the form
   - View expense history with filters

2. **Enhanced Dashboard**
   - Navigate to: `/dashboard`
   - View stock health metrics
   - View finance health metrics
   - Review actionable recommendations

## 📊 Features

### Store Expenses Module

**Categories Available:**
- Rent
- Electricity
- Water
- Salaries
- Maintenance
- Transport
- Packaging
- Marketing
- Office Supplies
- Telephone
- Internet
- Insurance
- Taxes
- Miscellaneous
- Other

**Features:**
- ✅ Add expenses with date, category, amount, vendor details
- ✅ Search by vendor name, invoice number
- ✅ Filter by category and date range
- ✅ Payment method tracking (Cash, Card, UPI, Bank Transfer, Cheque)
- ✅ Delete own expenses
- ✅ Real-time total calculation
- ✅ INR currency formatting

### Business Health Dashboard

**Read-Only Overview** - No manual data manipulation allowed

**Stock Health Metrics:**
- Total products count
- Inventory value (₹)
- Out of stock count
- Low stock count
- Overstocked items
- Health score (Healthy/Warning/Critical)

**Finance Health Metrics (Last 30 Days):**
- Monthly revenue
- Monthly expenses
- Net profit
- Profit margin %
- Pending bills amount
- Unbilled stock value
- Health score (Healthy/Warning/Critical)

**Automated Recommendations:**
The system automatically generates actionable recommendations:

1. **Critical Alerts:**
   - Out of stock products
   - Negative monthly profit
   - Overdue warehouse deliveries

2. **Warnings:**
   - Low stock alerts
   - High pending bills
   - Pending staff approvals

3. **Info/Suggestions:**
   - Overstocked items (promotional opportunities)
   - Unbilled stock available

Each recommendation includes:
- Priority level (Critical/Warning/Info)
- Category (Stock/Finance/Operations)
- Clear action guidance
- Direct link to relevant module

## 🎯 Dashboard Philosophy

**"Guide Actions, Don't Allow Manipulation"**

The main dashboard is now a **read-only health monitoring view** that:
- ❌ Does NOT allow direct data entry
- ✅ Shows comprehensive health metrics
- ✅ Provides data-driven recommendations
- ✅ Links to specific modules for actions

Users must navigate to specific modules to:
- Add/edit products → `/dashboard/products`
- Record expenses → `/dashboard/store-expenses`
- Create bills → `/dashboard/bills`
- Manage stock → `/dashboard/unbilled-stock`

## 📁 Files Created/Modified

### New Files:
1. `/scripts/011_store_expenses.sql` - Database schema
2. `/scripts/012_business_health_dashboard.sql` - Health metrics functions
3. `/app/api/store-expenses/route.ts` - CRUD API
4. `/app/api/business-health/route.ts` - Health data API
5. `/app/dashboard/store-expenses/page.tsx` - Expenses page
6. `/components/store-expense-form.tsx` - Add expense form
7. `/components/store-expenses-table.tsx` - Expense list

### Modified Files:
1. `/app/dashboard/page.tsx` - Completely redesigned health dashboard
2. `/components/dashboard-layout.tsx` - Added Store Expenses link
3. `/lib/types.ts` - Added StoreExpense interface

## 💡 Usage Examples

### Adding an Expense
1. Go to `/dashboard/store-expenses`
2. Fill the form:
   - Date: Today (auto-filled)
   - Category: Select from dropdown
   - Amount: Enter in ₹
   - Payment method: Optional
   - Vendor, invoice, description: Optional
3. Click "Add Expense"

### Viewing Business Health
1. Go to `/dashboard`
2. Review metrics:
   - **Stock Health**: Check inventory status
   - **Finance Health**: Review profit/loss
3. Check **Recommended Actions** section
4. Click "View" on any recommendation to go to relevant module

### Filtering Expenses
1. Select category (or "All Categories")
2. Set date range (start/end date)
3. Search by vendor or invoice number
4. Click search icon

## 🔐 Security

**Row Level Security (RLS):**
- All authenticated users can view all expenses
- Users can only edit/delete their own expenses
- All operations logged with user ID

**Data Validation:**
- Amount must be positive
- Category must be from predefined list
- Date defaults to today

## 🎨 UI/UX Features

**Currency Formatting:**
- All amounts in Indian Rupees (₹)
- Compact format for large numbers (₹1.23 L, ₹1.23 Cr)
- Consistent formatting across all modules

**Color Coding:**
- 🔴 Red: Critical issues (out of stock, negative profit)
- 🟠 Orange: Warnings (low stock, high pending bills)
- 🟢 Green: Healthy status
- 🔵 Blue: Informational

**Badges:**
- Category badges with distinct colors
- Health status badges
- Priority indicators

## 📈 Analytics Functions

### Available SQL Functions:

```sql
-- Get expense summary by category
SELECT * FROM get_expense_summary('2026-01-01', '2026-01-31');

-- Get monthly expense trend (last 6 months)
SELECT * FROM get_monthly_expense_trend(6);

-- Get complete business health
SELECT get_business_health_dashboard();

-- Get dashboard summary metrics
SELECT * FROM get_dashboard_summary();
```

## 🐛 Troubleshooting

### Dashboard shows "undefined" or errors:
- Ensure both SQL scripts are executed
- Check Supabase logs for function errors
- Verify RLS policies are active

### Store Expenses page not loading:
- Check if store_expenses table exists
- Verify API route is accessible
- Check browser console for errors

### Cannot delete expense:
- Only creator can delete their own expenses
- Check if you're logged in
- Verify RLS policies

## 🔄 Data Migration

If you have existing expense data elsewhere:
1. Export to CSV with columns: `expense_date, category, amount, description, vendor_name, invoice_number`
2. Import via SQL or create bulk import endpoint

## 📞 Support

For issues:
1. Check Supabase SQL logs
2. Check browser console for errors
3. Verify all SQL scripts executed successfully
4. Test with sample data first

---

**Last Updated:** January 3, 2026  
**Version:** 2.0 - Business Health Dashboard
