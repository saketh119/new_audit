# Customer Due Stock Feature - Installation Checklist

## ✅ Pre-Installation Requirements

- [ ] Supabase project is active and accessible
- [ ] Database credentials are valid
- [ ] Current user has admin access to Supabase
- [ ] TypeScript build is working (`npm run build` succeeds)
- [ ] Application is running on Node.js 18+

---

## 📋 Installation Steps

### Step 1: Database Schema Setup

**Files to execute in Supabase SQL Editor:**

- [ ] Copy and execute: `scripts/009_customer_due_stock.sql`
  - [ ] Verify `customer_due_stock` table created
  - [ ] Verify views created (`pending_due_stock`, `customer_due_stock_history`)
  - [ ] Verify functions created
  - [ ] Verify RLS policies enabled

- [ ] Copy and execute: `scripts/010_notification_logs.sql` (Optional)
  - [ ] Verify `notification_logs` table created
  - [ ] Verify notification views created
  - [ ] Verify notification functions created

**Verification SQL:**
```sql
-- Check tables exist
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('customer_due_stock', 'notification_logs');

-- Check views exist
SELECT viewname FROM pg_views 
WHERE schemaname = 'public' 
AND viewname IN ('pending_due_stock', 'customer_due_stock_history', 'notification_summary');
```

### Step 2: Code Deployment

- [ ] Pull latest code
- [ ] Verify all files are in place:
  - [ ] `app/api/customers/due-stock/route.ts`
  - [ ] `app/api/customers/due-stock/[id]/route.ts`
  - [ ] `app/api/customers/due-stock/summary/route.ts`
  - [ ] `app/api/customers/due-stock/notify/route.ts`
  - [ ] `app/dashboard/due-stock/page.tsx`
  - [ ] `components/due-stock-form.tsx`
  - [ ] `components/due-stock-table.tsx`

### Step 3: Build Verification

- [ ] Run `npm install` (if any dependencies added)
- [ ] Run `npm run build` (should complete successfully)
- [ ] No TypeScript errors
- [ ] No console warnings about missing dependencies

### Step 4: Navigation Update

- [ ] Verify dashboard menu shows "Customer Due Stock" link
- [ ] Menu item uses Truck icon
- [ ] Menu item links to `/dashboard/due-stock`

### Step 5: Feature Verification

Navigate to `http://localhost:3000/dashboard/due-stock`:

#### Dashboard Page
- [ ] Page loads without errors
- [ ] Title: "Customer Due Stock"
- [ ] Subtitle is visible

#### Summary Cards (4 cards)
- [ ] "Affected Customers" card visible (value: 0 initially)
- [ ] "Pending Items" card visible (value: 0 initially)
- [ ] "Overdue" card visible (value: 0 initially)
- [ ] "Total Due Amount" card visible (₹ symbol shown)

#### Form Section
- [ ] Form title: "Record Customer Due Stock"
- [ ] Customer dropdown loads and shows customers
- [ ] Product dropdown loads and shows products
- [ ] Quantity input accepts numbers
- [ ] Unit price input accepts decimals
- [ ] Payment status dropdown shows "Paid" and "Pending"
- [ ] Paid amount input is optional
- [ ] Payment date picker works
- [ ] Due date picker works (default is 7 days from now)
- [ ] Reason dropdown shows all 5 options:
  - [ ] Out of Stock
  - [ ] Pre-Order
  - [ ] Special Order
  - [ ] Damaged Replacement
  - [ ] Other
- [ ] Delivery notes textarea is present
- [ ] Summary shows total calculation
- [ ] "Record Due Stock" button is enabled

#### Table Section
- [ ] Table is displayed (empty initially)
- [ ] Search input is functional
- [ ] Status filter dropdown works (All, Pending, Delivered)
- [ ] Reason filter dropdown works
- [ ] Sort dropdown works
- [ ] No records message shown: "No due stock records found"

### Step 6: Functionality Testing

#### Create a Test Record
1. [ ] Select a customer from dropdown
2. [ ] Select a product from dropdown
3. [ ] Enter quantity: 10
4. [ ] Enter unit price: 100
5. [ ] Select payment status: "Paid"
6. [ ] Set paid amount: 1000
7. [ ] Select a due date in future
8. [ ] Select reason: "Out of Stock"
9. [ ] Add notes: "Test delivery"
10. [ ] Click "Record Due Stock" button
11. [ ] Success message appears: "Due stock record created successfully!"
12. [ ] Form clears after submission

#### Verify Record in Table
1. [ ] New record appears in table
2. [ ] Customer name is displayed
3. [ ] Product name is displayed
4. [ ] Quantity shows: "10 [unit]"
5. [ ] Amount shows: "₹1000.00"
6. [ ] Due date is correct
7. [ ] Reason badge shows: "Out of Stock"
8. [ ] Status badge shows orange color (upcoming delivery)
9. [ ] "Mark Delivered" button is visible

#### Test Filtering
1. [ ] Search for customer name - record appears
2. [ ] Search for product name - record appears
3. [ ] Search for mobile number - record appears
4. [ ] Filter by status "Pending" - record appears
5. [ ] Filter by status "Delivered" - record disappears
6. [ ] Filter by reason - record appears
7. [ ] Sort by "Due Date" - works
8. [ ] Sort by "Customer" - works
9. [ ] Sort by "Amount" - works

#### Test Mark as Delivered
1. [ ] Click "Mark Delivered" button
2. [ ] Success message: "Delivery marked for [customer]"
3. [ ] Record shows green background
4. [ ] Status badge changes to "Delivered"
5. [ ] "Mark Delivered" button disappears
6. [ ] Record moves to delivered section (if filtered)

#### Test Summary Updates
1. [ ] Create another test record
2. [ ] "Affected Customers" count increases
3. [ ] "Pending Items" count increases
4. [ ] "Total Due Amount" increases
5. [ ] Summary cards update in real-time

### Step 7: API Testing (Optional)

Test API endpoints directly:

#### GET All Due Stock
```bash
curl http://localhost:3000/api/customers/due-stock \
  -H "Content-Type: application/json"
```
- [ ] Returns JSON array
- [ ] Records include all fields
- [ ] Proper error handling if unauthorized

#### POST Create Due Stock
```bash
curl -X POST http://localhost:3000/api/customers/due-stock \
  -H "Content-Type: application/json" \
  -d '{
    "customer_id": "...",
    "product_id": "...",
    "quantity": 5,
    "unit_price": 100,
    "due_date": "2026-01-20"
  }'
```
- [ ] Returns 201 Created
- [ ] Response includes id and timestamps
- [ ] Record is saved to database

#### GET Summary
```bash
curl http://localhost:3000/api/customers/due-stock/summary
```
- [ ] Returns summary statistics
- [ ] Shows total_customers count
- [ ] Shows total_pending_items count
- [ ] Shows total_pending_amount
- [ ] Shows overdue_items count

### Step 8: Documentation Review

- [ ] README mentions Customer Due Stock feature
- [ ] CUSTOMER_DUE_STOCK_FEATURE.md is complete
- [ ] CUSTOMER_DUE_STOCK_SETUP.md is accessible
- [ ] IMPLEMENTATION_SUMMARY.md is present

### Step 9: Performance Check

- [ ] Dashboard loads in <2 seconds
- [ ] Table renders with >100 records smoothly
- [ ] Search/filter respond instantly
- [ ] No console errors in browser DevTools

### Step 10: Production Readiness

- [ ] No test data in production database
- [ ] All error messages are user-friendly
- [ ] Proper loading states shown
- [ ] Form validation prevents invalid entries
- [ ] Mobile responsive design works

---

## 🔧 Configuration (Optional)

### Enable Notifications

If you want to enable SMS/WhatsApp/Email notifications:

- [ ] Choose a provider (Twilio, AWS, Firebase, etc.)
- [ ] Install SDK: `npm install [provider-sdk]`
- [ ] Add environment variables to `.env.local`
- [ ] Update `app/api/customers/due-stock/notify/route.ts`
- [ ] Test notification sending

### Provider Setup Examples

**Twilio:**
```env
TWILIO_ACCOUNT_SID=your-sid
TWILIO_AUTH_TOKEN=your-token
TWILIO_PHONE_NUMBER=+1234567890
```

**AWS SNS:**
```env
AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret
AWS_REGION=us-east-1
```

**Firebase:**
```env
FIREBASE_PROJECT_ID=your-project
FIREBASE_PRIVATE_KEY=your-key
FIREBASE_CLIENT_EMAIL=your-email
```

---

## 🧪 Test Data

Create test records with:

**Test Customer 1:**
- Name: "John Doe"
- Mobile: "9876543210"
- Credit Limit: ₹50,000

**Test Product 1:**
- Name: "Rice"
- Category: "Groceries"
- Unit: "kg"

**Sample Due Stock:**
- Quantity: 10
- Price: ₹50/unit
- Total: ₹500
- Due: 7 days from today
- Reason: Out of Stock

---

## 🚨 Troubleshooting During Installation

### Issue: "Table already exists"
**Solution:** SQL is idempotent (uses IF NOT EXISTS), just run again

### Issue: "Permission denied" on migration
**Solution:** Ensure user has `postgres` role or admin permissions

### Issue: Navigation menu doesn't show new item
**Solution:** Clear browser cache (Ctrl+Shift+Delete) and refresh

### Issue: Form doesn't load customer dropdown
**Solution:** Check if customers table has data. Ensure permission to read customers table.

### Issue: "API not found" error
**Solution:** Verify all route.ts files are in correct directories. Run `npm run build` again.

### Issue: Build fails with TypeScript errors
**Solution:** Run `npm install`, delete `.next` folder, try `npm run build` again

---

## ✅ Final Sign-Off

When all checkboxes are complete, the feature is ready for production use!

- [ ] All database tables created
- [ ] All API routes working
- [ ] All UI components functional
- [ ] Testing completed successfully
- [ ] Documentation reviewed
- [ ] No errors in browser console
- [ ] No errors in build output
- [ ] Performance acceptable
- [ ] Security verified (RLS enabled)
- [ ] Production deployment ready

---

## 📞 Post-Installation Support

### Common Issues

**"Missing customer/product in dropdown"**
- Ensure customers/products table has data
- Check RLS policies allow reading those tables

**"Form doesn't submit"**
- Check browser console for errors
- Verify all required fields are filled
- Check network tab for API errors

**"Table shows old data"**
- Click refresh button or press F5
- Check if RLS policy blocks current user

**"Build fails**
- Clear node_modules: `rm -rf node_modules`
- Reinstall: `npm install`
- Rebuild: `npm run build`

---

## 📚 Documentation Resources

1. [CUSTOMER_DUE_STOCK_FEATURE.md](CUSTOMER_DUE_STOCK_FEATURE.md) - Complete feature guide
2. [CUSTOMER_DUE_STOCK_SETUP.md](CUSTOMER_DUE_STOCK_SETUP.md) - Quick setup guide
3. [IMPLEMENTATION_SUMMARY.md](IMPLEMENTATION_SUMMARY.md) - Technical summary
4. [PRODUCTION_READY.md](PRODUCTION_READY.md) - Deployment guide

---

**Installation Checklist Version:** 1.0  
**Last Updated:** January 3, 2026  
**Status:** Ready to Deploy ✅
