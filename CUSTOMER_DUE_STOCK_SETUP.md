# Customer Due Stock - Quick Setup Guide

## 🚀 Installation Steps

### Step 1: Run Database Migrations

Open your Supabase SQL Editor and run these scripts in order:

**Script 1:** [009_customer_due_stock.sql](scripts/009_customer_due_stock.sql)
- Creates `customer_due_stock` table
- Creates database views and functions
- Sets up indexes and RLS policies

**Script 2:** [010_notification_logs.sql](scripts/010_notification_logs.sql) *(Optional)*
- Creates `notification_logs` table for notification tracking

### Step 2: Deploy Updated Code

The following files have been created/updated:

```
app/
├── api/
│   └── customers/
│       └── due-stock/
│           ├── route.ts              (GET, POST endpoints)
│           ├── [id]/
│           │   └── route.ts          (PUT, DELETE endpoints)
│           ├── summary/
│           │   └── route.ts          (GET summary stats)
│           └── notify/
│               └── route.ts          (POST notifications)
└── dashboard/
    └── due-stock/
        └── page.tsx                  (Dashboard page)

components/
├── due-stock-form.tsx               (Form to record new due stock)
└── due-stock-table.tsx              (Table view with filters)

scripts/
├── 009_customer_due_stock.sql       (Main schema)
└── 010_notification_logs.sql        (Optional notifications)
```

### Step 3: Verify Installation

1. **Go to Dashboard:**
   ```
   http://localhost:3000/dashboard
   ```

2. **Click "Customer Due Stock" in menu**
   - Should see `/dashboard/due-stock` page
   - Should see 4 summary cards
   - Should see "Record Customer Due Stock" form
   - Should see empty table (no records yet)

3. **Test Creating a Record:**
   - Select a customer
   - Select a product
   - Enter quantity and price
   - Set a due date
   - Click "Record Due Stock"
   - Should see success message

4. **Verify in Table:**
   - New record should appear in table
   - Should show customer name and product
   - Should have status badge
   - Should have "Mark Delivered" button

---

## 📊 Features Overview

### Create Due Stock
![Feature Flow]
```
Customer pays for out-of-stock item
         ↓
Record in "Customer Due Stock" section
         ↓
Set expected delivery date
         ↓
Track payment status and amount
```

### View & Manage
```
Dashboard shows:
- How many customers are waiting
- Which items are overdue
- Total amount owed to customers
- Complete history of all transactions
```

### Mark Delivered
```
When product arrives:
1. Find record in table
2. Click "Mark Delivered"
3. Automatically records delivery date
4. Can optionally send SMS/WhatsApp to customer
```

---

## 🔧 Configuration

### Basic Configuration
No configuration needed! The feature is ready to use out of the box.

### Optional: Enable Notifications

To send SMS/WhatsApp/Email notifications:

1. **Choose a provider:**
   - Twilio (SMS/WhatsApp)
   - AWS SNS
   - Firebase Cloud Messaging
   - Mailgun (Email)
   - Resend (Email)

2. **Install provider SDK:**
   ```bash
   npm install twilio  # for Twilio
   # or
   npm install aws-sdk  # for AWS
   ```

3. **Update environment variables:**
   ```env
   TWILIO_ACCOUNT_SID=your-sid
   TWILIO_AUTH_TOKEN=your-token
   TWILIO_PHONE_NUMBER=+1234567890
   ```

4. **Edit notify route:**
   - Open `app/api/customers/due-stock/notify/route.ts`
   - Implement provider in `sendSMSNotification()` function
   - Test with a due stock record

---

## 📱 User Interface

### Dashboard Page: `/dashboard/due-stock`

**Summary Section (4 Cards):**
- Affected Customers: Count of unique customers with pending items
- Pending Items: Total items awaiting delivery
- Overdue: Items past due date with total amount
- Total Due Amount: Sum of all pending deliveries

**Alert Banner:**
- Shows if there are overdue items
- Highlights number and amount of overdue items
- Displayed in red for urgency

**Form Section: "Record Customer Due Stock"**
- Customer selector
- Product selector
- Quantity input (with unit display)
- Unit price input
- Payment status (Paid/Pending)
- Paid amount (optional)
- Payment date
- Expected delivery date *
- Reason dropdown:
  - Out of Stock
  - Pre-Order
  - Special Order
  - Damaged Replacement
  - Other
- Delivery notes (optional)
- Total amount summary
- Record button

**Table Section: "All Due Stock Records"**

Filters:
- Search (customer name, mobile, product)
- Status filter (All, Pending, Delivered)
- Reason filter
- Sort by (Due Date, Customer, Amount)

Columns:
- Status icon (Visual indicator)
- Customer (Name + Mobile)
- Product (Name + Category)
- Quantity
- Amount
- Due Date
- Reason badge
- Status badge (color-coded):
  - Green: Delivered
  - Red: Overdue
  - Orange: Upcoming
- Action button: "Mark Delivered"

---

## 💾 Data Storage

### What Gets Stored

For each due stock record:
- Customer details (name, mobile, credit limit)
- Product details (name, category, unit)
- Amount details (quantity, unit price, total)
- Payment info (status, amount paid, payment date)
- Delivery info (due date, actual delivery date)
- Notes and special instructions
- Reason for the due stock
- Creation and update timestamps
- User who created the record

### Views & Reports Available

Query the database for:
```sql
-- All pending deliveries (not yet delivered)
SELECT * FROM pending_due_stock;

-- Complete history with delivered items
SELECT * FROM customer_due_stock_history;

-- Summary statistics
SELECT * FROM get_customer_due_stock_summary();

-- Notification history (optional)
SELECT * FROM notification_logs;
```

---

## 🔑 Key API Endpoints

### Create Due Stock
```
POST /api/customers/due-stock
Content-Type: application/json

{
  "customer_id": "uuid",
  "product_id": "uuid",
  "quantity": 10,
  "unit_price": 50,
  "due_date": "2026-01-15",
  "reason": "out_of_stock"
}
```

### Get All Due Stock
```
GET /api/customers/due-stock
```

### Mark as Delivered
```
PUT /api/customers/due-stock/{id}

{
  "is_delivered": true,
  "delivered_date": "2026-01-15"
}
```

### Get Summary
```
GET /api/customers/due-stock/summary
```

### Send Notification
```
POST /api/customers/due-stock/notify

{
  "due_stock_id": "uuid",
  "customer_id": "uuid",
  "notification_type": "sms"
}
```

---

## ✅ Verification Checklist

After setup, verify:

- [ ] Can see "Customer Due Stock" in dashboard menu
- [ ] Can open `/dashboard/due-stock` page
- [ ] Can see 4 summary cards
- [ ] Can see due stock form
- [ ] Can create a new due stock record
- [ ] New record appears in table
- [ ] Can search/filter in table
- [ ] Can mark item as delivered
- [ ] Delivered item shows correct status
- [ ] Summary cards update correctly

---

## 🆘 Troubleshooting

### Error: "Missing required fields"
- Make sure customer, product, quantity, unit price, and due date are filled
- Verify dropdown selections are made

### Error: "Failed to create due stock record"
- Check database is running
- Verify Supabase connection
- Check browser console for detailed error

### Table shows no records
- Make sure at least one record has been created
- Refresh page with F5
- Check network tab for API errors

### Notifications not working
- Verify provider is configured
- Check environment variables are set
- Review notify route implementation
- Test with console.log in notify function

### Build errors
- Run `npm install` to install all dependencies
- Run `npm run build` to verify compilation
- Clear `.next` folder and rebuild if needed

---

## 📚 Documentation

Full documentation available in:
- [CUSTOMER_DUE_STOCK_FEATURE.md](CUSTOMER_DUE_STOCK_FEATURE.md) - Complete feature guide
- [PRODUCTION_READY.md](PRODUCTION_READY.md) - Deployment guide

---

## 🎯 Common Use Cases

### Use Case 1: Pre-Order Management
Customer wants product not in stock yet.
1. Customer pays upfront
2. Record as due stock (Reason: Pre-Order)
3. When arrives, mark as delivered
4. Send notification to customer

### Use Case 2: Out of Stock Backorder
Store runs out but customer paid
1. Record as due stock (Reason: Out of Stock)
2. Set due date when stock expected
3. Deliver when stock arrives
4. Mark as delivered automatically

### Use Case 3: Special Orders
Customer orders custom/bulk items
1. Record as due stock (Reason: Special Order)
2. Add special delivery notes
3. Track delivery notes for fulfillment
4. Mark complete when delivered

### Use Case 4: Damaged Item Replacement
Item damaged, customer paid, waiting for replacement
1. Record as due stock (Reason: Damaged Replacement)
2. Set due date for replacement delivery
3. Mark delivered when replacement sent

---

## 📞 Support

For issues:
1. Check browser console (F12)
2. Check Supabase logs
3. Verify all migrations were run
4. Test API endpoints directly
5. Review logs in notification_logs table

---

**Setup Date:** January 3, 2026  
**Status:** Ready to Use ✅
