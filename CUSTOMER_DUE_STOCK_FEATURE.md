# Customer Due Stock Feature Documentation

## Overview

The **Customer Due Stock** feature allows you to track products that customers have paid for but are not yet in stock. This is useful for managing backorders, pre-orders, and special orders where customers make payment upfront.

## Key Features

### 1. **Record Due Stock**
- When a customer pays for out-of-stock items, record them as "Due to Customer"
- Track payment status (paid/pending)
- Set expected delivery dates
- Categorize by reason (out of stock, pre-order, special order, etc.)
- Add delivery notes for special handling

### 2. **View All Customer Due Stock**
- Filter by customer, product, or delivery status
- See how many customers are waiting for deliveries
- View overdue items with alerts
- Sort by date, customer, or amount

### 3. **Mark Deliveries as Complete**
- One-click delivery confirmation
- Automatic timestamp recording
- Add delivery notes if needed
- View complete delivery history

### 4. **Customer Notifications (Optional)**
- Send SMS alerts to customers about their deliveries
- WhatsApp notifications for better reach
- Email confirmations
- Notification tracking and logs

---

## Database Schema

### `customer_due_stock` Table

Stores all customer due stock records with complete tracking information.

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `customer_id` | UUID | Reference to customer |
| `product_id` | UUID | Reference to product |
| `quantity` | DECIMAL | Amount owed |
| `unit_price` | DECIMAL | Price per unit |
| `total_amount` | DECIMAL | Total amount (generated) |
| `payment_status` | VARCHAR | 'paid' or 'pending' |
| `paid_amount` | DECIMAL | Amount already paid |
| `payment_date` | DATE | When payment was made |
| `due_date` | DATE | Expected delivery date |
| `delivered_date` | DATE | Actual delivery date |
| `is_delivered` | BOOLEAN | Delivery status |
| `delivery_notes` | TEXT | Special instructions |
| `reason` | VARCHAR | Type of due (out_of_stock, pre_order, special_order, damaged_replacement, other) |
| `created_by` | UUID | User who created record |
| `created_at` | TIMESTAMP | Creation time |
| `updated_at` | TIMESTAMP | Last update time |

### Indexes
- `customer_id` - Fast customer lookups
- `product_id` - Fast product lookups
- `is_delivered` - Fast pending/delivered filtering
- `due_date` - Fast date-based sorting
- `created_at` - Fast recent records lookup

### RLS Policies
- Users can view all due stock records
- Users can create due stock records
- Users can update due stock records
- Only admins can delete records

### Views

#### `pending_due_stock`
- Shows all non-delivered due stock
- Includes days overdue calculation
- Joins with customer and product details

#### `customer_due_stock_history`
- Complete history of all due stock
- Includes delivered items
- Full audit trail

---

## API Endpoints

### GET `/api/customers/due-stock`
Fetch all customer due stock records with related customer and product details.

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "customer_id": "uuid",
      "product_id": "uuid",
      "quantity": 10,
      "unit_price": 50,
      "total_amount": 500,
      "payment_status": "paid",
      "due_date": "2026-01-15",
      "is_delivered": false,
      "reason": "out_of_stock",
      "customers": {
        "id": "uuid",
        "name": "John Doe",
        "mobile_number": "9876543210"
      },
      "products": {
        "id": "uuid",
        "name": "Product Name",
        "category": "Category",
        "unit": "kg"
      }
    }
  ]
}
```

### POST `/api/customers/due-stock`
Create a new due stock record.

**Request Body:**
```json
{
  "customer_id": "uuid",
  "product_id": "uuid",
  "quantity": 10,
  "unit_price": 50,
  "payment_status": "paid",
  "paid_amount": 500,
  "payment_date": "2026-01-08",
  "due_date": "2026-01-15",
  "reason": "out_of_stock",
  "delivery_notes": "Please deliver before 5 PM"
}
```

**Response:** 201 Created with the created record.

### PUT `/api/customers/due-stock/[id]`
Update a due stock record.

**Updateable Fields:**
- `quantity`, `unit_price` - Adjust amounts
- `payment_status`, `paid_amount`, `payment_date` - Update payment info
- `due_date` - Change delivery date
- `is_delivered`, `delivered_date` - Mark as delivered
- `delivery_notes` - Add/update notes
- `reason` - Update reason

### DELETE `/api/customers/due-stock/[id]`
Delete a due stock record (admins only).

### GET `/api/customers/due-stock/summary`
Get summary statistics of all pending due stock.

**Response:**
```json
{
  "success": true,
  "data": {
    "total_customers": 5,
    "total_pending_items": 12,
    "total_pending_amount": 15000,
    "overdue_items": 2,
    "overdue_amount": 3000
  }
}
```

### POST `/api/customers/due-stock/notify`
Send notification to customer about their due stock.

**Request Body:**
```json
{
  "due_stock_id": "uuid",
  "customer_id": "uuid",
  "notification_type": "sms",
  "send_message": "Optional custom message"
}
```

**Notification Types:**
- `sms` - SMS notification
- `whatsapp` - WhatsApp notification
- `email` - Email notification

---

## Dashboard Page

Located at `/dashboard/due-stock`

### Components

#### Summary Cards (4 widgets)
1. **Affected Customers** - Number of unique customers waiting
2. **Pending Items** - Total items not yet delivered
3. **Overdue** - Items past their due date with total amount
4. **Total Due Amount** - Sum of all pending deliveries

#### Alert Banner
Shows urgent overdue items with count and total amount.

#### DueStockForm Component
- Customer selection dropdown
- Product selection
- Quantity and unit price input
- Payment status and amount tracking
- Expected delivery date picker
- Reason categorization
- Delivery notes
- Live total calculation
- Credit limit display

#### DueStockTable Component
Displays all due stock with:
- **Status indicators** - Visual icons for delivery status
- **Filters**:
  - Search by customer name, mobile, or product
  - Filter by status (all, pending, delivered)
  - Filter by reason
  - Sort by due date, customer, or amount
- **Actions**:
  - Mark as delivered button
  - View complete history
- **Statistics** in header showing pending count, overdue count, and total amount

---

## Database Setup

Run these SQL scripts in order in your Supabase SQL Editor:

```bash
1. 009_customer_due_stock.sql     # Main due stock tables and views
2. 010_notification_logs.sql      # Notification tracking (optional)
```

### Tables Created:
- `customer_due_stock` - Main tracking table
- `notification_logs` - Notification history (optional)

### Stored Functions:
- `get_customer_due_stock_summary()` - Get summary statistics
- `mark_due_stock_delivered()` - Mark item as delivered
- `update_customer_due_stock_updated_at()` - Trigger for timestamp

---

## Workflow Example

### Scenario: Out of Stock Item

1. **Customer arrives and wants to buy a product**
   - Product is out of stock
   - Customer pays ₹500 for 10 units
   
2. **Store staff records the due stock**
   - Open `/dashboard/due-stock`
   - Click on "Record Customer Due Stock" form
   - Select customer: "John Doe"
   - Select product: "Rice"
   - Quantity: 10, Unit Price: 50
   - Payment Status: Paid
   - Paid Amount: 500
   - Due Date: 7 days from now
   - Reason: "Out of Stock"
   - Notes: "Deliver to Karol Bagh store"
   - Click "Record Due Stock"

3. **Monitor pending deliveries**
   - Go to `/dashboard/due-stock`
   - View all pending items in the table
   - See overdue items with red badges
   - Filter by customer or product as needed

4. **When product arrives**
   - Deliver the product to customer
   - In the table, click "Mark Delivered" button
   - System records delivery date automatically
   - Item moves to delivered section

5. **Optional: Send notification**
   - After marking as delivered, click "Notify Customer"
   - Choose SMS, WhatsApp, or Email
   - Customer gets automatic notification about delivery

---

## Notification System Setup (Optional)

The feature includes templates for sending notifications. To enable:

### 1. Set up SMS Provider

Choose one of these services:

**Option A: Twilio**
```bash
npm install twilio
```

**Option B: AWS SNS**
- Already available in AWS SDK

**Option C: Firebase Cloud Messaging**
```bash
npm install firebase-admin
```

**Option D: For India - MSG91**
- Integration example provided

### 2. Update notification route

Edit `/app/api/customers/due-stock/notify/route.ts` and implement the provider:

```typescript
// Example: Twilio SMS
const twilio = require('twilio');
const client = twilio(accountSid, authToken);

await client.messages.create({
  body: message,
  from: process.env.TWILIO_PHONE_NUMBER,
  to: phoneNumber
});
```

### 3. Add environment variables

```env
# For Twilio
TWILIO_ACCOUNT_SID=your-sid
TWILIO_AUTH_TOKEN=your-token
TWILIO_PHONE_NUMBER=+1234567890

# For AWS SNS
AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret

# For Firebase
FIREBASE_PROJECT_ID=your-project
FIREBASE_PRIVATE_KEY=your-key
FIREBASE_CLIENT_EMAIL=your-email
```

---

## Features

### ✅ Implemented
- Create due stock records with full details
- View all due stock with complete history
- Filter and search capabilities
- Sort by date, customer, or amount
- Mark deliveries as complete
- Overdue item alerts
- Summary statistics
- Notification system template
- Complete audit trail

### 📋 Data Tracked
- Customer information and contact
- Product details
- Quantities and amounts
- Payment status and dates
- Expected vs actual delivery dates
- Delivery notes and special instructions
- Reason for the due stock
- Creator and timestamps
- Delivery history

### 🔒 Security
- Row-level security enabled
- Audit trail for all changes
- User tracking (created_by)
- Admin-only deletion
- Timestamp tracking for changes

---

## Best Practices

### 1. Regular Review
- Check overdue items daily
- Prioritize old overdue items
- Follow up with customers

### 2. Note Taking
- Use delivery notes for special requirements
- Document any issues during delivery
- Track reasons for documentation

### 3. Payment Tracking
- Mark payment status accurately
- Keep payment dates current
- Monitor partial payments

### 4. Customer Communication
- Send notifications 1-2 days before delivery
- Send reminders for overdue items
- Keep customers informed

### 5. Data Accuracy
- Verify quantities and amounts
- Double-check due dates
- Confirm customer details before recording

---

## Troubleshooting

### Issue: Can't see due stock in table
**Solution:** Make sure you have permission to view. Check user role in profiles table.

### Issue: Delivery marked but not showing as delivered
**Solution:** Refresh the page or reload the dashboard.

### Issue: Notifications not sending
**Solution:** Check that provider is configured. Verify phone number/email format.

### Issue: Database function errors
**Solution:** Run SQL scripts in correct order. Check that all tables exist.

---

## Future Enhancements

Potential features to add:

1. **Auto-SMS on Due Date** - Automatic reminders via cron job
2. **Customer Portal** - Customers can check their due stock
3. **Analytics Dashboard** - Reports on due stock trends
4. **Bulk Operations** - Mark multiple as delivered at once
5. **Integration** - Connect with WhatsApp Business API directly
6. **Payment Integration** - Automatic payment reminders
7. **Delivery Routes** - Optimize delivery scheduling
8. **Cost Analysis** - Track financial impact of due stock

---

## Support

For issues or feature requests:
1. Check the troubleshooting section
2. Review API response errors
3. Check database logs in Supabase
4. Verify environment variables
5. Test with a sample record

---

**Feature Created:** January 3, 2026
**Status:** Production Ready ✅
