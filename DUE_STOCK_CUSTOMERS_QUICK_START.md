# Quick Start: Due Stock to Customers Records Page

## Installation Steps

### 1. Run Database Migration

**⚠️ BACKUP FIRST**
```bash
# Backup your database before running migration
pg_dump -h your-host -U your-user -d your-db > backup_$(date +%Y%m%d).sql
```

**Execute Migration**

Option A: Via Supabase Dashboard
1. Go to SQL Editor in Supabase Dashboard
2. Create new query
3. Copy contents of `scripts/029_customer_due_stock_enhancements.sql`
4. Click "Run"
5. Verify success message

Option B: Via psql
```bash
psql -h your-host -U your-user -d your-db -f scripts/029_customer_due_stock_enhancements.sql
```

### 2. Verify Migration

```sql
-- Check new columns exist
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'customer_due_stock' AND column_name = 'record_number';

-- Should return: record_number

-- Check views created
SELECT table_name FROM information_schema.views 
WHERE table_name IN ('customer_due_history', 'customer_due_delivery_history');

-- Should return both view names

-- Check function exists
SELECT routine_name FROM information_schema.routines 
WHERE routine_name = 'get_customer_delivery_history';

-- Should return: get_customer_delivery_history
```

### 3. Access the Page

Navigate to:
```
http://localhost:3000/dashboard/due-stock-customers
```

Or add to your sidebar navigation.

---

## First Time Usage

### Create Your First Record

1. **Go to Due Stock Form** (`/dashboard/due-stock`)
2. **Select Entry Mode**: "Invoice-Level"
3. **Fill Details**:
   - Customer name
   - Invoice number
   - Invoice amount: ₹5000
   - Reason: "Dynamic Order"
4. **Submit** - Status will be "Pending Allocation"
5. **Go to Records Page** (`/dashboard/due-stock-customers`)
6. **Find your record** (will have auto-generated number like DUE-20260122-0001)
7. **Click "Add Products"** button (blue button)
8. **Search & Add Products**:
   - Search for products
   - Click to add
   - Adjust quantities
   - Edit prices if needed
   - **Total must equal ₹5000**
9. **Save** - Status changes to "Pending"

### Confirm Delivery

1. **Find the record**
2. **Click "Deliver"** button
3. **Select delivery method**: Manual
4. **For each product**:
   - Enter quantity delivered
   - Enter person's name who collected
   - Select relation (e.g., "Self", "Spouse", "Son")
   - Add notes if needed
5. **Click "Confirm Delivery"**
6. **Verify** status changes to "Partially Fulfilled" or "Fully Fulfilled"

### View Customer History

1. **Click "History"** button on any record
2. **See**:
   - Total pending products for this customer
   - Total delivered products
   - Complete delivery timeline
   - Delivery person details for each delivery

---

## Features Overview

### 1. Record Number
- Auto-generated format: `DUE-YYYYMMDD-XXXX`
- Write this number on customer's physical invoice
- Customer can provide this number when visiting store
- Staff can search by record number instantly

### 2. Entry Modes

**Product-Wise**
- Exact products known at creation
- Add products immediately
- Status: "Pending"

**Invoice-Level**
- Only invoice total known initially
- Products added later via "Add Products" button
- Status: "Pending Allocation" → "Pending" after adding products

### 3. Delivery Methods

**Manual**
- Store staff confirms delivery
- No mobile verification needed
- Captures delivery person details

**OTP (Optional)**
- Send OTP to customer mobile
- Customer provides OTP at pickup
- Extra security layer
- Configure in store_settings table

### 4. Status Flow

```
Pending Allocation  →  [Add Products]  →  Pending
Pending            →  [Deliver Some]   →  Partially Fulfilled
Partially Fulfilled →  [Deliver Rest]  →  Fully Fulfilled
```

---

## Configuration

### Enable OTP (Optional)

```sql
UPDATE store_settings
SET setting_value = '{
  "enabled": true,
  "mandatory": false,
  "otp_length": 6,
  "expiry_minutes": 15
}'::JSONB
WHERE setting_key = 'customer_due_delivery_otp';
```

**Settings**:
- `enabled: true` - Turn on OTP feature
- `mandatory: false` - Make OTP optional (staff can choose)
- `mandatory: true` - Make OTP required for all deliveries
- `otp_length: 6` - Number of digits
- `expiry_minutes: 15` - OTP validity period

### Disable OTP

```sql
UPDATE store_settings
SET setting_value = '{
  "enabled": false,
  "mandatory": false,
  "otp_length": 6,
  "expiry_minutes": 15
}'::JSONB
WHERE setting_key = 'customer_due_delivery_otp';
```

---

## Troubleshooting

### Migration Failed

**Check error message**:
- If "relation already exists" - tables created by previous migration, check column additions
- If permission denied - ensure user has CREATE privileges
- If syntax error - verify PostgreSQL version compatibility (13+)

**Rollback** (if needed):
```sql
-- Remove new columns
ALTER TABLE customer_due_stock DROP COLUMN IF EXISTS record_number;
ALTER TABLE customer_due_fulfillments 
  DROP COLUMN IF EXISTS delivery_person_name,
  DROP COLUMN IF EXISTS delivery_person_relation,
  DROP COLUMN IF EXISTS delivery_time,
  DROP COLUMN IF EXISTS otp_required,
  DROP COLUMN IF EXISTS otp_verified,
  DROP COLUMN IF EXISTS otp_value,
  DROP COLUMN IF EXISTS delivery_method,
  DROP COLUMN IF EXISTS verified_at;

-- Drop views
DROP VIEW IF EXISTS customer_due_history;
DROP VIEW IF EXISTS customer_due_delivery_history;

-- Drop functions
DROP FUNCTION IF EXISTS generate_customer_due_record_number();
DROP FUNCTION IF EXISTS set_customer_due_record_number();
DROP FUNCTION IF EXISTS get_customer_delivery_history(UUID);

-- Drop sequence
DROP SEQUENCE IF EXISTS customer_due_record_seq;

-- Drop table
DROP TABLE IF EXISTS store_settings;
```

### Record Number Not Generating

```sql
-- Check trigger exists
SELECT tgname FROM pg_trigger WHERE tgname = 'trigger_set_customer_due_record_number';

-- If missing, recreate:
CREATE TRIGGER trigger_set_customer_due_record_number
  BEFORE INSERT ON public.customer_due_stock
  FOR EACH ROW
  EXECUTE FUNCTION set_customer_due_record_number();
```

### Page Not Loading

1. **Check dev server running**:
```bash
npm run dev
# or
pnpm dev
```

2. **Clear cache**:
```bash
rm -rf .next
npm run dev
```

3. **Check browser console** for JavaScript errors

4. **Verify database connection** in browser network tab

### "Add Products" Button Not Showing

- Only shows when status = "pending_allocation"
- Create invoice-level entry (not product-wise)
- Check record.entry_mode = "invoice_level"

### Delivery Button Disabled

Disabled when:
- Status = "fully_fulfilled" (all delivered)
- Status = "pending_allocation" (no products yet)
- Record locked for audit

---

## Testing Commands

### Check Record Numbers

```sql
SELECT id, record_number, customer_name, created_at 
FROM customer_due_stock 
ORDER BY created_at DESC 
LIMIT 10;
```

### Check Delivery History

```sql
SELECT * FROM customer_due_delivery_history 
ORDER BY fulfillment_date DESC 
LIMIT 10;
```

### Check Customer Summary

```sql
SELECT * FROM customer_due_history 
WHERE pending_quantity > 0;
```

### Test RPC Function

```sql
-- Replace with actual customer_id
SELECT * FROM get_customer_delivery_history(
  'your-customer-id-here'::UUID
);
```

---

## Staff Training Points

### For Store Staff

1. **Creating Due Stock**:
   - If products known → use "Product-Wise"
   - If only invoice total known → use "Invoice-Level"
   - **Write record number on invoice** (e.g., DUE-20260122-0001)

2. **Adding Products Later**:
   - Go to Records page
   - Find record (search by customer or number)
   - Click blue "Add Products" button
   - Total must match invoice amount exactly

3. **Customer Returns to Collect**:
   - Customer provides record number
   - Search by record number in Records page
   - Click "Deliver" button
   - Fill delivery details:
     - Who is collecting (name)
     - Their relation to customer
     - Quantity being delivered
   - Add any notes
   - Confirm delivery

4. **Checking Customer History**:
   - Click "History" button
   - See all pending and past deliveries
   - Useful when customer asks "what's pending?"

### For Managers

1. **Dashboard Metrics**:
   - Total entries and values
   - Fulfilled vs Remaining
   - Pending vs Partial counts

2. **Status Monitoring**:
   - Filter by "Needs Allocation" → products not added yet
   - Filter by "Pending" → awaiting delivery
   - Filter by "Partial" → some products delivered

3. **Audit Integration**:
   - Due stock automatically appears in audit
   - Uses remaining_quantity (not total)
   - Delivered products automatically update audit

---

## Success Criteria

✅ Migration runs without errors
✅ Record numbers auto-generate
✅ Can create invoice-level entry
✅ "Add Products" button appears
✅ Products save and total matches invoice
✅ Can confirm delivery (manual method)
✅ Status updates correctly
✅ Customer history loads
✅ Delivery appears in history
✅ Search works (record number, customer name)
✅ Filters work (all status types)

---

## Next Steps After Installation

1. **Create test records** - Try both entry modes
2. **Test delivery** - Use manual method first
3. **View history** - Verify delivery records appear
4. **Train staff** - Show workflow to team
5. **Configure OTP** - If needed for your store
6. **Monitor audit** - Verify due stock appears correctly

---

## Support & Resources

- **Full Documentation**: `DUE_STOCK_CUSTOMERS_RECORDS_IMPLEMENTATION.md`
- **Migration Script**: `scripts/029_customer_due_stock_enhancements.sql`
- **Components**: 
  - `components/due-stock-customers-records-page.tsx`
  - `components/product-allocation-dialog.tsx`
- **Page**: `app/dashboard/due-stock-customers/page.tsx`

---

## Important Notes

⚠️ **Before Migration**:
- Backup database
- Note current record count
- Test on staging first if available

✅ **After Migration**:
- Verify existing records have record numbers
- Test create, deliver, history flows
- Train staff on new features

🔒 **Security**:
- Only authenticated users can access
- Locked records cannot be modified
- OTP values should be encrypted in production

📊 **Audit**:
- No changes to audit formulas
- Due stock tracking works as before
- Delivered quantities automatically reflected

---

**Ready to use!** The records page is now available at `/dashboard/due-stock-customers`
